import { Injectable } from '@angular/core';
import { Observable, combineLatest, map, catchError, of, switchMap } from 'rxjs';
import { TankApiService } from '../core/services/tank-api.service';
import { RackApiService } from '../core/services/rack-api.service';
import { BoxApiService } from '../core/services/box-api.service';
import { CellApiService } from '../core/services/cell-api.service';
import { DataTransformerService } from '../core/services/data-transformer.service';
import { LoadingService } from '../core/services/loading.service';
import {
  TankPageResponse,
  RackResponse,
  BoxResponse,
  CellResponse,
  ApiError
} from '../core/models/api.models';

export interface IntegratedBox {
  id: string;
  name: string;
  counts: {
    vides: number;
    reserves: number;
    pleins: number;
  };
  lastUpdate?: string;
  keywords?: string[];
  rows: number;
  cols: number;
}

export interface IntegratedRackInfo {
  id: string;
  name: string;
  totalBoxes: number;
  tankId: string;
}

@Injectable({
  providedIn: 'root'
})
export class IntegratedRackService {

  constructor(
    private tankApi: TankApiService,
    private rackApi: RackApiService,
    private boxApi: BoxApiService,
    private cellApi: CellApiService,
    private transformer: DataTransformerService,
    private loadingService: LoadingService
  ) {}

  // Get boxes for a rack with real API data
  getBoxes(rackId: string): Observable<IntegratedBox[]> {
    const rackIdNum = parseInt(rackId, 10);
    
    return this.boxApi.getByRackId(rackIdNum).pipe(
      switchMap((boxes: BoxResponse[]) => {
        if (!boxes.length) return of([]);
        // Pour chaque boîte, récupérer ses cellules pour calculer les stats réelles
        const boxWithStats$ = boxes.map(box => 
          this.cellApi.getByBoxId(box.boxId).pipe(
            map((cells: CellResponse[]) => {
              const stats = this.transformer.calculateBoxStats(cells);
              return this.enrichIntegratedBoxWithStats(box, stats.empty, stats.reserved, stats.full);
            }),
            catchError(err => {
              console.warn('Cells fetch failed for box', box.boxId, err);
              // Revenir au modèle par défaut
              return of(this.transformBoxToIntegratedBox(box));
            })
          )
        );
        return combineLatest(boxWithStats$);
      }),
      catchError((error: ApiError) => {
        console.error('Error loading boxes:', error);
        return of([]); // Return empty array on error
      })
    );
  }

  // Lite: get boxes WITHOUT fetching each box's cells (counts default to all empty)
  getBoxesLite(rackId: string): Observable<IntegratedBox[]> {
    const rackIdNum = parseInt(rackId, 10);
    return this.boxApi.getByRackId(rackIdNum).pipe(
      map((boxes: BoxResponse[]) => boxes.map(b => this.transformBoxToIntegratedBox(b))),
      catchError((error: ApiError) => {
        console.error('Error loading boxes (lite):', error);
        return of([]);
      })
    );
  }

  // Fetch counts only for one box (no need to keep cell list in memory here)
  getBoxCounts(boxId: string): Observable<{ empty: number; reserved: number; full: number }> {
    const boxIdNum = parseInt(boxId, 10);
    if (isNaN(boxIdNum) || boxIdNum <= 0) return of({ empty: 0, reserved: 0, full: 0 });
    return this.cellApi.getByBoxId(boxIdNum).pipe(
      map((cells: CellResponse[]) => this.transformer.calculateBoxStats(cells)),
      map(stats => ({ empty: stats.empty, reserved: stats.reserved, full: stats.full })),
      catchError(err => {
        console.warn('Counts fetch failed for box', boxId, err);
        return of({ empty: 0, reserved: 0, full: 0 });
      })
    );
  }

  // Get rack information
  getRackInfo(rackId: string): Observable<IntegratedRackInfo> {
    const rackIdNum = parseInt(rackId, 10);
    
    return combineLatest([
      this.rackApi.getById(rackIdNum),
      this.boxApi.getByRackId(rackIdNum)
    ]).pipe(
      map(([rack, boxes]) => ({
        id: rackId,
        name: rack.name,
        totalBoxes: boxes.length,
        tankId: rack.tankId.toString()
      })),
      catchError((error: ApiError) => {
        console.error('Error loading rack info:', error);
        return of({
          id: rackId,
          name: `Rack ${rackId}`,
          totalBoxes: 0,
          tankId: '1'
        });
      })
    );
  }

  // Get detailed box information with cells
  getBoxWithCells(boxId: string): Observable<IntegratedBox | null> {
    const boxIdNum = parseInt(boxId, 10);
    
    return combineLatest([
      this.boxApi.getById(boxIdNum),
      this.cellApi.getByBoxId(boxIdNum)
    ]).pipe(
      map(([box, cells]) => {
        const stats = this.transformer.calculateBoxStats(cells);
        return {
          id: box.boxId.toString(),
          name: box.name,
          rows: box.rowCount,
          cols: box.cols,
          counts: {
            vides: stats.empty,
            reserves: stats.reserved,
            pleins: stats.full
          },
          lastUpdate: new Date().toISOString(),
          keywords: [box.name.toLowerCase(), 'cellule', `${box.rowCount}x${box.cols}`]
        };
      }),
      catchError((error: ApiError) => {
        console.error('Error loading box with cells:', error);
        return of(null);
      })
    );
  }

  // Create a new box
  createBox(rackId: string, payload: { name: string; rows: number; cols: number }): Observable<IntegratedBox> {
    const rackIdNum = parseInt(rackId, 10);
    
    const boxRequest = {
      name: payload.name,
      rowCount: payload.rows,
      cols: payload.cols,
      description: '',
      rackId: rackIdNum
    };

    return this.boxApi.create(boxRequest).pipe(
      map(box => this.transformBoxToIntegratedBox(box)),
      catchError((error: ApiError) => {
        console.error('Error creating box:', error);
        throw error; // Re-throw to be handled by the component
      })
    );
  }

  // Update box
  updateBox(boxId: string, payload: { name: string; rows: number; cols: number }): Observable<IntegratedBox> {
    const boxIdNum = parseInt(boxId, 10);
    
    // First get the current box to preserve rackId
    return this.boxApi.getById(boxIdNum).pipe(
      switchMap((currentBox: BoxResponse) => {
        const boxRequest = {
          name: payload.name,
          rowCount: payload.rows,
          cols: payload.cols,
          description: currentBox.description || '',
          rackId: currentBox.rackId
        };
        
        return this.boxApi.update(boxIdNum, boxRequest);
      }),
      map((box: BoxResponse) => this.transformBoxToIntegratedBox(box)),
      catchError((error: ApiError) => {
        console.error('Error updating box:', error);
        throw error;
      })
    );
  }

  // Delete box
  deleteBox(boxId: string): Observable<void> {
    const boxIdNum = parseInt(boxId, 10);
    
    return this.boxApi.delete(boxIdNum).pipe(
      catchError((error: ApiError) => {
        console.error('Error deleting box:', error);
        throw error;
      })
    );
  }

  private transformBoxToIntegratedBox(box: BoxResponse): IntegratedBox {
    // Validate boxId to prevent NaN errors
    const boxId = box.boxId;
    if (!boxId || isNaN(boxId) || boxId <= 0) {
      console.warn('Invalid boxId detected:', boxId, 'for box:', box);
      return {
        id: `invalid-${Date.now()}`, // Generate a temporary ID
        name: box.name || 'Box sans nom',
        rows: box.rowCount || 1,
        cols: box.cols || 1,
        counts: {
          vides: (box.rowCount || 1) * (box.cols || 1),
          reserves: 0,
          pleins: 0
        },
        lastUpdate: new Date().toISOString(),
        keywords: [(box.name || 'box').toLowerCase(), 'cellule', `${box.rowCount || 1}x${box.cols || 1}`]
      };
    }

    return {
      id: boxId.toString(),
      name: box.name || 'Box sans nom',
      rows: box.rowCount || 1,
      cols: box.cols || 1,
      counts: {
        vides: (box.rowCount || 1) * (box.cols || 1), // Default to all empty - will be updated when cells are loaded
        reserves: 0,
        pleins: 0
      },
      lastUpdate: new Date().toISOString(),
      keywords: [(box.name || 'box').toLowerCase(), 'cellule', `${box.rowCount || 1}x${box.cols || 1}`]
    };
  }

  private enrichIntegratedBoxWithStats(box: BoxResponse, empty: number, reserved: number, full: number): IntegratedBox {
    return {
      id: box.boxId.toString(),
      name: box.name || 'Box sans nom',
      rows: box.rowCount || 1,
      cols: box.cols || 1,
      counts: {
        vides: empty,
        reserves: reserved,
        pleins: full
      },
      lastUpdate: new Date().toISOString(),
      keywords: [(box.name || 'box').toLowerCase(), 'cellule', `${box.rowCount || 1}x${box.cols || 1}`]
    };
  }
}