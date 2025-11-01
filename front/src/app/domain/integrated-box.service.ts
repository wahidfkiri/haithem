import { Injectable } from '@angular/core';
import { Observable, combineLatest, map, catchError, of, switchMap, forkJoin } from 'rxjs';
import { BoxApiService } from '../core/services/box-api.service';
import { CellApiService } from '../core/services/cell-api.service';
import { CellDetailApiService } from '../core/services/cell-detail-api.service';
import { CellTypeApiService } from '../core/services/cell-type-api.service';
import { DataTransformerService } from '../core/services/data-transformer.service';
import {
  BoxResponse,
  CellResponse,
  CellDetailResponse,
  CellDetailRequest,
  CellRequest,
  CellState,
  ApiError
} from '../core/models/api.models';
import { BoxData, BoxViewModel, CellView, Box, CellStatus } from './models';

@Injectable({
  providedIn: 'root'
})
export class IntegratedBoxService {

  constructor(
    private boxApi: BoxApiService,
    private cellApi: CellApiService,
    private cellDetailApi: CellDetailApiService,
    private cellTypeApi: CellTypeApiService,
    private transformer: DataTransformerService
  ) {}

  // Coerce incoming values that might be FormControlState objects or strings into positive numbers (including decimals)
  private coercePositiveInt(value: any, fallback: number): number {
    try {
      const v = (value && typeof value === 'object' && 'value' in value) ? (value as any).value : value;
      const n = Number(v);
      if (!isFinite(n) || isNaN(n)) return fallback;
      return n > 0 ? n : fallback;
    } catch {
      return fallback;
    }
  }

  // Resolve row/col from a cell position that may be:
  // - Legacy "A1" format
  // - Pure numeric "1..N" (row-major), requires cols
  // - "row-col" format like "3-7"
  private resolveRowCol$(boxIdNum: number, position: string): Observable<{ row: number; col: number; cols: number }> {
    return this.boxApi.getById(boxIdNum).pipe(
      map(box => {
        const cols = box.cols;
        const p = (position || '').toString().trim().toUpperCase();
        if (/^\d+$/.test(p)) {
          const { row, col } = this.transformer.parseNumericLabel(p, cols);
          return { row, col, cols };
        }
        if (/^\d+\-\d+$/.test(p)) {
          const [r, c] = p.split('-').map(n => parseInt(n, 10));
          if (!r || !c) throw new Error(`Invalid row-col label: ${position}`);
          return { row: r, col: c, cols };
        }
        // fallback legacy "A1"
        const { row, col } = this.transformer.parseCellPosition(p);
        return { row, col, cols };
      })
    );
  }

  // Get box with all its cells
  getBoxWithCells(boxId: string): Observable<BoxViewModel | null> {
    const numericId = boxId.replace(/[^0-9]/g, '');
    const boxIdNum = parseInt(numericId, 10);
    if (!boxId || !numericId || isNaN(boxIdNum) || boxIdNum <= 0) {
      console.error('Invalid boxId provided to getBoxWithCells:', boxId, 'extracted:', numericId);
      return of(null);
    }
    return combineLatest([
      this.boxApi.getById(boxIdNum),
      this.cellApi.getByBoxIdString(boxId)
    ]).pipe(
      switchMap(([box, cells]) => {
        const detailIds = [...new Set(cells.filter(c => !!c.cellDetailId).map(c => c.cellDetailId!))];
        const typeIds = [...new Set(cells.filter(c => !!c.cellTypeId).map(c => c.cellTypeId!))];
        // Si pas de détails ni types, transformation directe
        if (detailIds.length === 0 && typeIds.length === 0) {
          const boxData = this.transformer.transformBoxToBoxData(box, cells);
          return of(this.transformer.createBoxViewModel(boxData));
        }
        // Construire observables pour détails
        const detailObservables = detailIds.map(id => this.cellDetailApi.getById(id));
        const typeObservables = typeIds.map(id => this.cellTypeApi.getById(id));
        const details$ = detailObservables.length ? combineLatest(detailObservables) : of([null]);
        const types$ = typeObservables.length ? combineLatest(typeObservables) : of([null]);
        return combineLatest([details$, types$]).pipe(
          map(([detailsArray, typesArray]) => {
            const detailMap = new Map<number, any>();
            detailsArray.filter(Boolean).forEach((d: any) => detailMap.set(d.cellDetailId, d));
            const typeMap = new Map<number, string>();
            typesArray.filter(Boolean).forEach((t: any) => typeMap.set(t.cellTypeId, t.name));
            const boxData = this.transformer.transformBoxToBoxData(box, cells);
            const vm = this.transformer.createBoxViewModel(boxData);
            vm.grid = vm.grid.map(cv => {
              const original = cells.find(c => c.row === cv.row && c.col === cv.col);
              if (!original) return cv;
              const det = original.cellDetailId ? detailMap.get(original.cellDetailId) : null;
              const typeName = original.cellTypeId ? typeMap.get(original.cellTypeId) : undefined;
              if (det || typeName) {
                return {
                  ...cv,
                  name: original.name, // Récupérer le nom de la cellule depuis la base
                  identifiant: det?.identifiant,
                  typeCellulaire: typeName,
                  motsCles: det?.motCle ? det.motCle.split(',').map((s: string)=>s.trim()) : undefined,
                  dateConge: det?.dateFrozen,
                  dateExpiration: det?.expiryDate,
                  nbCellules: det?.nombreCell,
                  nbEchantillons: det?.nbEchantillons,
                  proprietaire: det?.proprietaire,
                  commentaire: det?.description || undefined,
                  reservedBy: original.state === CellState.RESERVED ? (original.reservedBy || original.reserverName || det?.proprietaire) : undefined,
                  // conserver aussi le champ d'affichage "Personne ayant effectué la réservation"
                  reserverName: original.state === CellState.RESERVED ? (original.reserverName || undefined) : undefined,
                  createBy: original.createBy  || undefined
                };
              }
              return cv;
            });
            return vm;
          })
        );
      }),
      catchError((error: ApiError) => {
        console.error('Error loading box with cells:', error);
        return of(null);
      })
    );
  }

  // Get box data for the old Box format (compatibility)
  getBoxAsOldFormat(boxId: string): Observable<Box | null> {
    // Extract numeric part from boxId (handle cases like "b123" -> 123)
    const numericId = boxId.replace(/[^0-9]/g, '');
    const boxIdNum = parseInt(numericId, 10);
    
    // Validate boxId to prevent NaN API calls
    if (!boxId || !numericId || isNaN(boxIdNum) || boxIdNum <= 0) {
      console.error('Invalid boxId provided to getBoxAsOldFormat:', boxId, 'extracted:', numericId);
      return of(null);
    }
    
    return combineLatest([
      this.boxApi.getById(boxIdNum),
      this.cellApi.getByBoxIdString(boxId)
    ]).pipe(
      map(([box, cells]) => {
        return this.transformer.transformBoxToFrontend(box, cells);
      }),
      catchError((error: ApiError) => {
        console.error('Error loading box:', error);
        return of(null);
      })
    );
  }

  // Update cell status
  updateCellStatus(boxId: string, cellPosition: string, newStatus: 'empty' | 'reserved' | 'full'): Observable<CellResponse> {
    // Extract numeric part from boxId
    const numericId = boxId.replace(/[^0-9]/g, '');
    const boxIdNum = parseInt(numericId, 10);

    // Convert string to CellStatus enum
    let cellStatusEnum: CellStatus;
    switch (newStatus) {
      case 'empty':
        cellStatusEnum = CellStatus.EMPTY;
        break;
      case 'reserved':
        cellStatusEnum = CellStatus.RESERVED;
        break;
      case 'full':
        cellStatusEnum = CellStatus.FULL;
        break;
    }

    const cellState = this.transformer.transformNewStatusToCellState(cellStatusEnum);

    return this.resolveRowCol$(boxIdNum, cellPosition).pipe(
      switchMap(({ row, col }) => {
        const cellRequest: CellRequest = {
          row,
          col,
          state: cellState,
          boxId: boxIdNum
        };
        return this.cellApi.updateByPosition(row, col, boxIdNum, cellRequest);
      }),
      catchError((error: ApiError) => {
        console.error('Error updating cell status:', error);
        throw error;
      })
    );
  }

  // Create cell detail (when adding content to a cell)
  createCellDetail(cellDetailData: {
    name?: string;
    cellule?: string;
    motCle?: string;
    dateFrozen?: string;
    expiryDate?: string;
    identifiant?: string;
    nombreCell?: number;
    nbEchantillons?: number;
    proprietaire?: string;
  description?: string;
  }): Observable<CellDetailResponse> {
    const request: CellDetailRequest = {
      motCle: cellDetailData.motCle || '',
      dateFrozen: cellDetailData.dateFrozen || "",
      expiryDate: cellDetailData.expiryDate || "",
      identifiant: cellDetailData.identifiant || '',
      nombreCell: this.coercePositiveInt((cellDetailData as any).nombreCell, NaN),
      nbEchantillons: this.coercePositiveInt((cellDetailData as any).nbEchantillons, NaN),
  proprietaire: cellDetailData.proprietaire || '',
  description: cellDetailData.description || undefined
    };

    return this.cellDetailApi.create(request).pipe(
      catchError((error: ApiError) => {
        console.error('Error creating cell detail:', error);
        throw error;
      })
    );
  }

  // Add content to a cell (create cell detail and update cell status)
  addContentToCell(
    boxId: string,
    cellPosition: string,
    cellDetailData: {
      name?: string;
      cellule?: string;
      motCle?: string;
      dateFrozen?: string;
      expiryDate?: string;
      identifiant?: string;
      nombreCell?: number;
      nbEchantillons?: number;
      proprietaire?: string;
  description?: string;
  },
  typeName?: string, // nouveau nom de type libre saisi par l'utilisateur
  celluleName?: string // nom de la cellule saisi par l'utilisateur
  ): Observable<{ cell: CellResponse; detail: CellDetailResponse }> {
    // IMPORTANT: le backend exige cellTypeId ET cellDetailId pour passer une cellule à FULL.
    // Avant: on n'envoyait que cellDetailId => 400.
    return this.createCellDetail(cellDetailData).pipe(
      switchMap(cellDetail =>
        this.cellTypeApi.getAll().pipe(
          switchMap(list => {
            const desired = (typeName || '').trim();
            if (desired) {
              const found = list.find(t => t.name.toLowerCase() === desired.toLowerCase());
              if (found) return of({ cellDetail, cellTypeId: found.cellTypeId });
              return this.cellTypeApi.create({ name: desired }).pipe(map(created => ({ cellDetail, cellTypeId: created.cellTypeId })));
            }
            // fallback: GENERIC
            const generic = list.find(t => t.name === 'GENERIC');
            if (generic) return of({ cellDetail, cellTypeId: generic.cellTypeId });
            return this.cellTypeApi.create({ name: 'GENERIC' }).pipe(map(created => ({ cellDetail, cellTypeId: created.cellTypeId })));
          })
        )
      ),
      switchMap(({ cellDetail, cellTypeId }) => {
        const numericId = boxId.replace(/[^0-9]/g, '');
        const boxIdNum = parseInt(numericId, 10);
        return this.resolveRowCol$(boxIdNum, cellPosition).pipe(
          switchMap(({ row, col }) => {
            const cellRequest: CellRequest = {
              row,
              col,
              state: CellState.FULL,
              boxId: boxIdNum,
              cellDetailId: cellDetail.cellDetailId,
              cellTypeId,
              // Use the user-provided cellule name only; if empty, do not set a default
              name: celluleName || undefined
            };
            return this.cellApi.updateByPosition(row, col, boxIdNum, cellRequest).pipe(
              map(cell => ({ cell, detail: cellDetail }))
            );
          })
        );
      }),
      catchError((error: ApiError) => {
        console.error('Error adding content to cell:', error);
        throw error;
      })
    );
  }

  // Remove content from a cell (delete cell detail and update cell status)
  removeContentFromCell(boxId: string, cellPosition: string, cellDetailId?: number): Observable<CellResponse> {
    // Extract numeric part from boxId
    const numericId = boxId.replace(/[^0-9]/g, '');
    const boxIdNum = parseInt(numericId, 10);

    return this.resolveRowCol$(boxIdNum, cellPosition).pipe(
      switchMap(({ row, col }) => {
        const updateCell = () => {
          const cellRequest: CellRequest = {
            row,
            col,
            state: CellState.EMPTY,
            boxId: boxIdNum
          };
          return this.cellApi.updateByPosition(row, col, boxIdNum, cellRequest);
        };

        if (cellDetailId) {
          return this.cellDetailApi.delete(cellDetailId).pipe(
            switchMap(() => updateCell()),
            catchError((error: ApiError) => {
              console.error('Error removing content from cell:', error);
              throw error;
            })
          );
        } else {
          return updateCell().pipe(
            catchError((error: ApiError) => {
              console.error('Error updating cell status:', error);
              throw error;
            })
          );
        }
      })
    );
  }

  // Reserve a cell
  reserveCell(boxId: string, cellPosition: string): Observable<CellResponse> {
    return this.updateCellStatus(boxId, cellPosition, 'reserved');
  }

  // Unreserve a cell
  unreserveCell(boxId: string, cellPosition: string): Observable<CellResponse> {
    return this.updateCellStatus(boxId, cellPosition, 'empty');
  }

  // Get cell detail by ID
  getCellDetail(cellDetailId: number): Observable<CellDetailResponse | null> {
    return this.cellDetailApi.getById(cellDetailId).pipe(
      catchError((error: ApiError) => {
        console.error('Error loading cell detail:', error);
        return of(null);
      })
    );
  }

  // Update cell detail
  updateCellDetail(cellDetailId: number, cellDetailData: Partial<CellDetailRequest>): Observable<CellDetailResponse> {
    // Convert partial data to full CellDetailRequest avec defaults
    const fullRequest: CellDetailRequest = {
      motCle: (cellDetailData as any).motCle || '',
      dateFrozen: (cellDetailData as any).dateFrozen || "",
      expiryDate: (cellDetailData as any).expiryDate || "",
      identifiant: (cellDetailData as any).identifiant || '',
      nombreCell: this.coercePositiveInt((cellDetailData as any).nombreCell, NaN),
      nbEchantillons: this.coercePositiveInt((cellDetailData as any).nbEchantillons, NaN),
      proprietaire: (cellDetailData as any).proprietaire || '',
      description: (cellDetailData as any).description || undefined
    };

    return this.cellDetailApi.update(cellDetailId, fullRequest).pipe(
      catchError((error: ApiError) => {
        console.error('Error updating cell detail:', error);
        throw error;
      })
    );
  }

  // Get cells by status for a box
  getCellsByStatus(boxId: string, status: 'empty' | 'reserved' | 'full'): Observable<CellResponse[]> {
    // Extract numeric part from boxId
    const numericId = boxId.replace(/[^0-9]/g, '');
    const boxIdNum = parseInt(numericId, 10);
    
    // Convert string to CellStatus enum
    let cellStatusEnum: CellStatus;
    switch (status) {
      case 'empty':
        cellStatusEnum = CellStatus.EMPTY;
        break;
      case 'reserved':
        cellStatusEnum = CellStatus.RESERVED;
        break;
      case 'full':
        cellStatusEnum = CellStatus.FULL;
        break;
    }
    
    const cellState = this.transformer.transformNewStatusToCellState(cellStatusEnum);
    
    return this.cellApi.getByBoxIdString(boxId).pipe(
      map(cells => cells.filter(cell => cell.state === cellState)),
      catchError((error: ApiError) => {
        console.error('Error loading cells by status:', error);
        return of([]);
      })
    );
  }

  // Get box statistics
  getBoxStatistics(boxId: string): Observable<{
    total: number;
    empty: number;
    reserved: number;
    full: number;
    emptyPercentage: number;
    reservedPercentage: number;
    fullPercentage: number;
  }> {
    // Extract numeric part from boxId
    const numericId = boxId.replace(/[^0-9]/g, '');
    const boxIdNum = parseInt(numericId, 10);
    
    return this.cellApi.getByBoxIdString(boxId).pipe(
      map(cells => {
        const total = cells.length;
        const empty = cells.filter(c => c.state === CellState.EMPTY).length;
        const reserved = cells.filter(c => c.state === CellState.RESERVED).length;
        const full = cells.filter(c => c.state === CellState.FULL).length;
        
        return {
          total,
          empty,
          reserved,
          full,
          emptyPercentage: total > 0 ? Math.round((empty / total) * 100) : 0,
          reservedPercentage: total > 0 ? Math.round((reserved / total) * 100) : 0,
          fullPercentage: total > 0 ? Math.round((full / total) * 100) : 0
        };
      }),
      catchError((error: ApiError) => {
        console.error('Error calculating box statistics:', error);
        return of({
          total: 0,
          empty: 0,
          reserved: 0,
          full: 0,
          emptyPercentage: 0,
          reservedPercentage: 0,
          fullPercentage: 0
        });
      })
    );
  }

  // ==== Bulk fill optimisation via backend /cells/multiple ====
  /**
   * Remplit plusieurs cellules avec UN même détail et UN même type.
   * Prérequis backend: un seul cellDetailId et cellTypeId pour toutes les positions.
   * Utilisation: quand l'utilisateur demande "identifiant unique partagé".
   */
  bulkFullFillCells(params: {
    boxId: string;
    positions: string[]; // labels style A1, B2
    sharedIdentifiant: string; // identifiant unique partagé
    motCle?: string;
    dateFrozen: string;
    expiryDate: string;
    proprietaire: string;
    nombreCell?: number;
    nbEchantillons?: number;
  typeName?: string;
  celluleName?: string; // nom commun pour toutes les cellules
  description?: string;
  }): Observable<number> {
    const numericId = params.boxId.replace(/[^0-9]/g, '');
    const boxIdNum = parseInt(numericId, 10);
    if (!boxIdNum) return of(0);

    // 1. Créer le CellDetail partagé
    return this.createCellDetail({
      motCle: params.motCle || '',
      dateFrozen: params.dateFrozen,
      expiryDate: params.expiryDate,
      identifiant: params.sharedIdentifiant,
      nombreCell: this.coercePositiveInt((params as any).nombreCell, NaN),
      nbEchantillons: this.coercePositiveInt((params as any).nbEchantillons, NaN),
      proprietaire: params.proprietaire,
      description: params.description || undefined
    }).pipe(
      switchMap(cellDetail =>
        // 2. Résoudre / créer le type
        this.cellTypeApi.getAll().pipe(
          switchMap(list => {
            const desired = (params.typeName || '').trim();
            if (desired) {
              const found = list.find(t => t.name.toLowerCase() === desired.toLowerCase());
              if (found) return of({ cellDetail, cellTypeId: found.cellTypeId });
              return this.cellTypeApi.create({ name: desired }).pipe(map(created => ({ cellDetail, cellTypeId: created.cellTypeId })));
            }
            const generic = list.find(t => t.name === 'GENERIC');
            if (generic) return of({ cellDetail, cellTypeId: generic.cellTypeId });
            return this.cellTypeApi.create({ name: 'GENERIC' }).pipe(map(created => ({ cellDetail, cellTypeId: created.cellTypeId })));
          })
        )
      ),
      switchMap(({ cellDetail, cellTypeId }) => {
        // 3. Construire positions (supporte A1, N, et "row-col")
        return forkJoin(params.positions.map(p => this.resolveRowCol$(boxIdNum, p))).pipe(
          switchMap(rcs => {
            const body = {
              state: CellState.FULL,
              boxId: boxIdNum,
              cellTypeId,
              cellDetailId: cellDetail.cellDetailId,
              name: params.celluleName?.trim() || undefined,
              positions: rcs.map(rc => ({ row: rc.row, col: rc.col }))
            } as any;
            return this.cellApi.updateMultiple(body).pipe(map(res => res.positions.length));
          })
        );
      })
    );
  }
}