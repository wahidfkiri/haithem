import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { BaseHttpService } from './base-http.service';
import { API_CONFIG } from '../api/api.config';
import {
  CellRequest,
  CellResponse,
  CellState,
  CellMultipleRequest,
  CellMultipleResponse,
  CellExcelImportResponse
} from '../models/api.models';
import { CellDTO, CellStatus, Stats, toStats } from '../../domain/models';

@Injectable({
  providedIn: 'root'
})
export class CellApiService {

  constructor(private baseHttp: BaseHttpService) {}

  // ==== CACHES SIMPLES ====
  private allCellsCache: { data: CellResponse[]; fetchedAt: number } | null = null;
  private boxCellsCache = new Map<number, { data: CellResponse[]; fetchedAt: number }>();
  private readonly CACHE_TTL_MS = 60_000; // 60s (ajuster si besoin)

  private isFresh(ts: number): boolean {
    return (Date.now() - ts) < this.CACHE_TTL_MS;
  }

  clearCaches(): void {
    this.allCellsCache = null;
    this.boxCellsCache.clear();
  }

  // --- New endpoints for deleted cells support ---
  getAllIncludingDeleted(): Observable<CellResponse[]> {
    return this.baseHttp.get<CellResponse[]>(`${API_CONFIG.endpoints.cells}/all`);
  }

  getAllDeleted(): Observable<CellResponse[]> {
    return this.baseHttp.get<CellResponse[]>(`${API_CONFIG.endpoints.cells}/deleted`);
  }

  // Get cell by ID
  getById(id: number): Observable<CellResponse> {
    return this.baseHttp.get<CellResponse>(`${API_CONFIG.endpoints.cells}/${id}`);
  }

  // Update cell
  update(id: number, request: CellRequest): Observable<CellResponse> {
    return this.baseHttp.put<CellResponse>(`${API_CONFIG.endpoints.cells}/${id}`, request);
  }

  // Delete cell
  delete(id: number): Observable<void> {
    return this.baseHttp.delete<void>(`${API_CONFIG.endpoints.cells}/${id}`);
  }

  // Get all cells
  getAll(): Observable<CellResponse[]> {
    // Retour cache si frais
    if (this.allCellsCache && this.isFresh(this.allCellsCache.fetchedAt)) {
      return new Observable(observer => {
        observer.next(this.allCellsCache!.data);
        observer.complete();
      });
    }
    return this.baseHttp.get<CellResponse[]>(API_CONFIG.endpoints.cells).pipe(
      map(cells => {
        this.allCellsCache = { data: cells, fetchedAt: Date.now() };
        return cells;
      })
    );
  }

  // Get cells by box ID - Note: Backend doesn't have this endpoint, using getAll and filtering
  getByBoxId(boxId: number): Observable<CellResponse[]> {
    // Validate boxId to prevent invalid API calls
    if (!boxId || isNaN(boxId) || boxId <= 0) {
      console.warn('Invalid boxId provided to getByBoxId:', boxId);
      return new Observable(observer => {
        observer.next([]);
        observer.complete();
      });
    }
    // Cache par box
    const existing = this.boxCellsCache.get(boxId);
    if (existing && this.isFresh(existing.fetchedAt)) {
      return new Observable(observer => { observer.next(existing.data); observer.complete(); });
    }
    // Utilise cache global si dispo
    return this.getAll().pipe(
      map((cells: CellResponse[]) => {
        const filtered = cells.filter(cell => cell.boxId === boxId);
        this.boxCellsCache.set(boxId, { data: filtered, fetchedAt: Date.now() });
        return filtered;
      })
    );
  }

  // Helper method to get cells by boxId string (handles prefixed IDs)
  getByBoxIdString(boxIdStr: string): Observable<CellResponse[]> {
    // Extract numeric part from boxId
    const numericId = boxIdStr.replace(/[^0-9]/g, '');
    const boxId = parseInt(numericId, 10);
    
    return this.getByBoxId(boxId);
  }

  // Get cell by position
  getByPosition(row: number, col: number): Observable<CellResponse> {
    return this.baseHttp.get<CellResponse>(`${API_CONFIG.endpoints.cells}/position`, {
      row,
      col
    });
  }

  // Update cell by position - Backend requires row, col, boxId as query params
  updateByPosition(row: number, col: number, boxId: number, request: CellRequest): Observable<CellResponse> {
    // Validate parameters to prevent invalid API calls
    if (!boxId || isNaN(boxId) || boxId <= 0) {
      throw new Error(`Invalid boxId provided to updateByPosition: ${boxId}`);
    }
    if (isNaN(row) || row < 0 || isNaN(col) || col < 0) {
      throw new Error(`Invalid row/col provided to updateByPosition: row=${row}, col=${col}`);
    }
    
    return this.baseHttp.put<CellResponse>(`${API_CONFIG.endpoints.cells}/position?row=${row}&col=${col}&boxId=${boxId}`, request);
  }

  // Reserve cell by position (new simplified endpoint)
  reserveByPosition(row: number, col: number, boxId: number): Observable<CellResponse> {
    return this.baseHttp.put<CellResponse>(`${API_CONFIG.endpoints.cells}/position/reserve?row=${row}&col=${col}&boxId=${boxId}`, {} as any);
  }

  // Delete cell content by position (requires viability rate)
  deleteByPosition(row: number, col: number, boxId: number, tauxDeViabilite: number): Observable<void> {
    return this.baseHttp.delete<void>(`${API_CONFIG.endpoints.cells}/position?row=${row}&col=${col}&boxId=${boxId}&tauxDeViabilite=${tauxDeViabilite}`);
  }

  deleteContentByPosition(row: number, col: number, boxId: number, tauxDeViabilite: number): Observable<void> {
    // alias plus explicite
    return this.deleteByPosition(row, col, boxId, tauxDeViabilite);
  }

  // Nouvelles méthodes pour le système de réservation

  // Mettre à jour le statut d'une cellule avec données de réservation
  updateStatus(cellId: number | string, body: { 
    status: CellStatus; 
    reservedBy?: string; 
    plannedThawDate?: string; 
    comment?: string; 
  }): Observable<CellDTO> {
    // Conversion vers le format backend
    const backendRequest: CellRequest = {
      row: 0, // sera ignoré si on utilise l'ID
      col: 0, // sera ignoré si on utilise l'ID
      state: this.convertToBackendState(body.status),
      boxId: 0, // sera récupéré côté backend
      // TODO: Ajouter les champs de réservation si supportés par le backend
    };

    return this.baseHttp.put<CellResponse>(`${API_CONFIG.endpoints.cells}/${cellId}/status`, backendRequest).pipe(
      map(response => this.convertToCellDTO(response, body))
    );
  }

  // Obtenir les cellules occupées d'une boîte
  getOccupiedCellsByBox(boxId: number | string): Observable<CellDTO[]> {
    return this.getByBoxIdString(boxId.toString()).pipe(
      map(cells => cells
        .filter(cell => cell.state !== CellState.EMPTY)
        .map(cell => this.convertToCellDTO(cell))
      )
    );
  }

  // Obtenir les statistiques d'une boîte
  getBoxStats(boxId: number | string): Observable<Stats> {
    return this.getByBoxIdString(boxId.toString()).pipe(
      map(cells => {
        const stats = {
          empty: cells.filter(c => c.state === CellState.EMPTY).length,
          reserved: cells.filter(c => c.state === CellState.RESERVED).length,
          full: cells.filter(c => c.state === CellState.FULL).length,
          total: cells.length
        };
        return toStats(stats);
      })
    );
  }

  // Méthodes utilitaires privées
  private convertToBackendState(status: CellStatus): CellState {
    switch (status) {
      case CellStatus.EMPTY: return CellState.EMPTY;
      case CellStatus.RESERVED: return CellState.RESERVED;
      case CellStatus.FULL: return CellState.FULL;
      default: return CellState.EMPTY;
    }
  }

  private convertToCellDTO(response: CellResponse, reservationData?: any): CellDTO {
    const label = this.generateCellLabel(response.row, response.col);
    
    return {
      id: response.cellId,
      label,
      status: this.convertFromBackendState(response.state),
      row: response.row,
      col: response.col,
      reservedBy: reservationData?.reservedBy || response.reservedBy || undefined,
      reserverName: reservationData?.reserverName || response.reserverName || undefined,
      plannedThawDate: reservationData?.plannedThawDate,
    };
  }

  private convertFromBackendState(state: CellState): CellStatus {
    switch (state) {
      case CellState.EMPTY: return CellStatus.EMPTY;
      case CellState.RESERVED: return CellStatus.RESERVED;
      case CellState.FULL: return CellStatus.FULL;
      default: return CellStatus.EMPTY;
    }
  }

  private generateCellLabel(row: number, col: number): string {
    // Numeric label format (global switch): "row-col"
    // This avoids dependency on box size when we don't have 'cols' in scope.
    return `${row}-${col}`;
  }

  // ==== Multi update (nouvelle API backend) ====
  updateMultiple(body: CellMultipleRequest): Observable<CellMultipleResponse> {
    return this.baseHttp.put<CellMultipleResponse>(`${API_CONFIG.endpoints.cells}/multiple`, body);
  }

  // ==== Excel Import ====
  importFromExcel(file: File, boxId: number): Observable<CellExcelImportResponse> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('boxId', boxId.toString());
    
    return this.baseHttp.post<CellExcelImportResponse>(`${API_CONFIG.endpoints.cells}/import-excel`, formData);
  }
}