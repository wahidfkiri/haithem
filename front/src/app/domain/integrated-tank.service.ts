import { Injectable } from '@angular/core';
import { Observable, map, catchError, of, switchMap, forkJoin } from 'rxjs';
import { TankApiService } from '../core/services/tank-api.service';
import { RackApiService } from '../core/services/rack-api.service';
import { BoxApiService } from '../core/services/box-api.service';
import { CellApiService } from '../core/services/cell-api.service';
import { DataTransformerService } from '../core/services/data-transformer.service';
import {
  TankPageResponse,
  TankResponse,
  TankStats,
  RackResponse,
  BoxResponse,
  CellResponse,
  CellState,
  ApiError,
  PageResponse
} from '../core/models/api.models';
import { Tank, Rack, Box, OldCellStatus, Cell } from './models';

@Injectable({
  providedIn: 'root'
})
export class IntegratedTankService {

  constructor(
    private tankApi: TankApiService,
    private rackApi: RackApiService,
    private boxApi: BoxApiService,
    private cellApi: CellApiService,
    private transformer: DataTransformerService
  ) {}

  // Fetch cells for a single box (used for lazy loading visible boxes when summary unsupported)
  getBoxCells(boxId: string): Observable<Cell[]> {
    const boxIdNum = parseInt(boxId, 10);
    if (isNaN(boxIdNum) || boxIdNum <= 0) return of([]);
    return this.cellApi.getByBoxId(boxIdNum).pipe(
      map((cells: CellResponse[]) => cells.map(c => this.transformer.transformCellToFrontend(c))),
      catchError(err => {
        console.warn('Erreur chargement cellules (lazy) box', boxId, err);
        return of([]);
      })
    );
  }

  // Get all tanks with their racks (paginated)
  getTanks(opts?: { lite?: boolean }): Observable<Tank[]> {
    // Strategy: request first page with size=10. If backend still returns size=1 or omits totalPages,
    // continue requesting subsequent pages until collected totalElements.
    const requestedSize = 10;

    return this.tankApi.getPaginated(0, requestedSize).pipe(
      switchMap(firstPage => {
        const totalElements = firstPage.totalElements || firstPage.content.length;
        // Derive totalPages if missing
        const effectivePageSize = firstPage.content.length === 1 && requestedSize > 1 ? 1 : requestedSize;
        const totalPages = firstPage.totalPages ?? Math.ceil(totalElements / effectivePageSize);

        if (totalPages <= 1) {
          return of([firstPage]);
        }

        // If backend returned partial pages (size=1) we iterate page by page.
        const remainingPages = Array.from({ length: totalPages - 1 }, (_, i) => i + 1);
        if (!remainingPages.length) return of([firstPage]);

        return forkJoin(remainingPages.map(p => this.tankApi.getPaginated(p, effectivePageSize))).pipe(
          map(rest => [firstPage, ...rest])
        );
      }),
      map(pages => pages.flatMap(p => p.content)),
      switchMap((tankPages: TankPageResponse[]) => {
        const baseTanks = tankPages.map(tp => this.transformer.transformTankPageToTank(tp));
        if (!baseTanks.length) return of([]);
        // Lite mode: ne pas charger les cellules des boxes maintenant
  if (opts?.lite) {
          // On supprime les cellules pour réduire la taille mémoire (laisser tableaux vides)
          const liteTanks = baseTanks.map(t => ({
            ...t,
            racks: t.racks.map(r => ({
              ...r,
              boxes: r.boxes.map(b => ({ ...b, cells: [] }))
            }))
          }));
          return of(liteTanks);
        }

        // Mode complet (comportement initial)
        const enrichedTanks$ = baseTanks.map(tank => {
          const allBoxes = tank.racks.flatMap(r => r.boxes.map(b => ({ rackId: r.id, box: b })));
          if (!allBoxes.length) return of(tank);

          const boxCellFetches = allBoxes.map(({ rackId, box }) => {
            const boxIdNum = parseInt(box.id, 10);
            if (isNaN(boxIdNum) || boxIdNum <= 0) {
              return of({ rackId, boxId: box.id, cells: [] as any[] });
            }
            return this.cellApi.getByBoxId(boxIdNum).pipe(
              map((cells: CellResponse[]) => ({
                rackId,
                boxId: box.id,
                cells: cells.map(c => this.transformer.transformCellToFrontend(c))
              })),
              catchError(err => {
                console.warn('Erreur chargement cellules box', box.id, err);
                return of({ rackId, boxId: box.id, cells: [] as any[] });
              })
            );
          });

          return forkJoin(boxCellFetches).pipe(
            map(results => {
              const racks = tank.racks.map(r => ({
                ...r,
                boxes: r.boxes.map(b => {
                  const found = results.find(res => res.boxId === b.id);
                  return { ...b, cells: found ? found.cells : b.cells };
                })
              }));
              return { ...tank, racks };
            })
          );
        });

        return forkJoin(enrichedTanks$);
      }),
      catchError((error: ApiError) => {
        console.error('Error loading tanks:', error);
        return of([]);
      })
    );
  }

  // Get tank by ID with full details
  getTankById(tankId: string): Observable<Tank | null> {
    const tankIdNum = parseInt(tankId, 10);
    // Étapes: Tank -> Racks -> Boxes par rack -> Cells par box
    return this.tankApi.getById(tankIdNum).pipe(
      switchMap(tank => this.rackApi.getByTankId(tankIdNum).pipe(
        switchMap(racks => {
          if (!racks.length) {
            return of({ id: tank.tankId.toString(), name: tank.name, racks: [] });
          }
          // Récupérer les boîtes de chaque rack
          const rackBoxes$ = racks.map(r => this.boxApi.getByRackId(r.rackId).pipe(
            switchMap((boxes: BoxResponse[]) => {
              if (!boxes.length) {
                return of({ rack: r, boxes: [] });
              }
              const boxesWithCells$ = boxes.map((b, i) => this.cellApi.getByBoxId(b.boxId).pipe(
                map((cells: CellResponse[]) => ({
                  id: b.boxId.toString(),
                  index: (() => { const m = b.name.match(/\d+/); return m ? parseInt(m[0],10) : (i + 1); })(),
                  cells: cells.map(c => this.transformer.transformCellToFrontend(c))
                })),
                catchError(err => {
                  console.warn('Erreur chargement cellules box', b.boxId, err);
                  return of({
                    id: b.boxId.toString(),
                    index: (() => { const m = b.name.match(/\d+/); return m ? parseInt(m[0],10) : (i + 1); })(),
                    cells: [] as any[]
                  });
                })
              ));
              return forkJoin(boxesWithCells$).pipe(
                map(bwc => ({ rack: r, boxes: bwc }))
              );
            }),
            catchError(err => {
              console.warn('Erreur chargement boîtes rack', r.rackId, err);
              return of({ rack: r, boxes: [] });
            })
          ));
          return forkJoin(rackBoxes$).pipe(
            map(racksData => ({
              id: tank.tankId.toString(),
              name: tank.name,
              racks: racksData.map(rd => ({
                id: rd.rack.rackId.toString(),
                name: rd.rack.name,
                boxes: rd.boxes.map(b => ({ id: b.id, index: b.index, cells: b.cells }))
              }))
            }))
          );
        })
      )),
      catchError((error: ApiError) => {
        console.error('Error loading tank:', error);
        return of(null);
      })
    );
  }

  // Get tank statistics
  getTankStats(tankId: string): Observable<TankStats | null> {
    const tankIdNum = parseInt(tankId, 10);
    
    return this.tankApi.getStats(tankIdNum).pipe(
      catchError((error: ApiError) => {
        console.error('Error loading tank stats:', error);
        return of(null);
      })
    );
  }

  // Create a new tank
  createTank(name: string, description?: string): Observable<Tank> {
    const tankRequest = { name, description: description || '' };
    
    return this.tankApi.create(tankRequest).pipe(
      map(tank => ({
        id: tank.tankId.toString(),
        name: tank.name,
        racks: []
      })),
      catchError((error: ApiError) => {
        console.error('Error creating tank:', error);
        throw error;
      })
    );
  }

  // Create a new rack in a tank
  createRack(tankId: string, name: string, description?: string): Observable<Rack> {
    const tankIdNum = parseInt(tankId, 10);
    const rackRequest = { name, description: description || '', tankId: tankIdNum };
    
    return this.rackApi.create(rackRequest).pipe(
      map(rack => ({
        id: rack.rackId.toString(),
        name: rack.name,
        boxes: []
      })),
      catchError((error: ApiError) => {
        console.error('Error creating rack:', error);
        throw error;
      })
    );
  }

  // Get aggregated statistics for a tank (compatible with existing frontend)
  getTankAggregatedStats(tankId: string): Observable<{
    totalCells: { vide: number; reserve: number; plein: number };
    totalBoxes: number;
    totalBoxesByStatus: { vide: number; reserve: number; plein: number; mixed: number };
    totalRacks: number;
  }> {
    const tankIdNum = parseInt(tankId, 10);
    
    return this.tankApi.getStats(tankIdNum).pipe(
      map(stats => ({
        totalCells: {
          vide: stats.totalCellsEmpty,
          reserve: stats.totalCellsRESERVED,
          plein: stats.totalCellsFull
        },
        totalBoxes: stats.totalBoxes,
        totalBoxesByStatus: {
          vide: 0, // These would need additional API endpoints or calculation
          reserve: 0,
          plein: 0,
          mixed: 0
        },
        totalRacks: stats.totalRacks
      })),
      catchError((error: ApiError) => {
        console.error('Error loading aggregated stats:', error);
        return of({
          totalCells: { vide: 0, reserve: 0, plein: 0 },
          totalBoxes: 0,
          totalBoxesByStatus: { vide: 0, reserve: 0, plein: 0, mixed: 0 },
          totalRacks: 0
        });
      })
    );
  }

  // Update tank
  updateTank(tankId: string, name: string, description?: string): Observable<Tank> {
    const tankIdNum = parseInt(tankId, 10);
    const tankRequest = { name, description: description || '' };
    
    return this.tankApi.update(tankIdNum, tankRequest).pipe(
      map(tank => ({
        id: tank.tankId.toString(),
        name: tank.name,
        racks: [] // Racks would need to be reloaded
      })),
      catchError((error: ApiError) => {
        console.error('Error updating tank:', error);
        throw error;
      })
    );
  }

  // Delete tank
  deleteTank(tankId: string): Observable<void> {
    const tankIdNum = parseInt(tankId, 10);
    
    return this.tankApi.delete(tankIdNum).pipe(
      catchError((error: ApiError) => {
        console.error('Error deleting tank:', error);
        throw error;
      })
    );
  }

  // Helper method to calculate cell status counts for compatibility
  private calculateCellStatusCounts(cells: CellResponse[]): { vide: number; reserve: number; plein: number } {
    const counts = { vide: 0, reserve: 0, plein: 0 };
    
    cells.forEach(cell => {
      switch (cell.state) {
        case CellState.EMPTY:
          counts.vide++;
          break;
        case CellState.RESERVED:
          counts.reserve++;
          break;
        case CellState.FULL:
          counts.plein++;
          break;
      }
    });
    
    return counts;
  }
}