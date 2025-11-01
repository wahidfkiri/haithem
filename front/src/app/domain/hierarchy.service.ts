import { Injectable } from '@angular/core';
import { Observable, map, combineLatest, catchError, of, switchMap } from 'rxjs';
import { IntegratedTankService } from './integrated-tank.service';
import { IntegratedRackService } from './integrated-rack.service';

export interface CellBox {
  id: string;
  slug: string; // nom de la boîte (ex: 'test', 'hhhh')
  name: string;
}

export interface HierarchyRack {
  id: string | number;
  name: string;
  boxes: CellBox[];
}

export interface HierarchyTank {
  id: string | number;
  name: string;
  racks: HierarchyRack[];
}

export interface Hierarchy {
  tanks: HierarchyTank[];
}

export interface NavigationPosition {
  tankIdx: number;
  rackIdx: number;
  boxIdx: number;
}

export interface NavigationTarget {
  tankId: string | number;
  rackId: string | number;
  boxSlug: string;
}

@Injectable({
  providedIn: 'root'
})
export class HierarchyService {

  constructor(
    private tankService: IntegratedTankService,
    private rackService: IntegratedRackService
  ) {}

  /**
   * Récupère la hiérarchie complète de tous les tanks avec leurs racks et boîtes
   */
  getHierarchy(): Observable<Hierarchy> {
    return this.tankService.getTanks().pipe(
      map(tanks => {
        const hierarchyTanks: HierarchyTank[] = tanks.map(tank => ({
          id: tank.id,
          name: tank.name,
          racks: tank.racks.map(rack => ({
            id: rack.id,
            name: rack.name,
            boxes: [] // On peut charger cela à la demande si nécessaire
          }))
        }));

        return { tanks: hierarchyTanks };
      }),
      catchError(error => {
        console.error('Error loading hierarchy:', error);
        return of({ tanks: [] });
      })
    );
  }

  /**
   * Récupère les boîtes d'un rack spécifique
   */
  getBoxesForRack(rackId: string): Observable<CellBox[]> {
    return this.rackService.getBoxes(rackId).pipe(
      map(boxes => boxes.map(box => ({
        id: box.id,
        slug: box.name || box.id, // Utiliser le nom comme slug, sinon l'ID
        name: box.name || `Box ${box.id}`
      }))),
      catchError(error => {
        console.error('Error loading boxes for rack:', error);
        return of([]);
      })
    );
  }

  /**
   * Trouve la position d'une boîte dans la hiérarchie
   */
  findPosition(tankId: string | number, rackId: string | number, boxSlug: string): Observable<NavigationPosition | null> {
    return this.getHierarchy().pipe(
      switchMap(hierarchy => {
        // Trouver le tank et le rack
        for (let tankIdx = 0; tankIdx < hierarchy.tanks.length; tankIdx++) {
          const tank = hierarchy.tanks[tankIdx];
          if (tank.id.toString() === tankId.toString()) {
            for (let rackIdx = 0; rackIdx < tank.racks.length; rackIdx++) {
              const rack = tank.racks[rackIdx];
              if (rack.id.toString() === rackId.toString()) {
                // Charger les boîtes du rack
                return this.getBoxesForRack(rack.id.toString()).pipe(
                  map(boxes => {
                    for (let boxIdx = 0; boxIdx < boxes.length; boxIdx++) {
                      const box = boxes[boxIdx];
                      if (box.slug === boxSlug || box.id === boxSlug) {
                        return { tankIdx, rackIdx, boxIdx };
                      }
                    }
                    return null;
                  })
                );
              }
            }
          }
        }
        return of(null);
      })
    );
  }

  /**
   * Obtient la boîte suivante dans la hiérarchie
   */
  getNext(tankIdx: number, rackIdx: number, boxIdx: number): Observable<NavigationTarget | null> {
    return this.getHierarchy().pipe(
      switchMap(hierarchy => {
        const tanks = hierarchy.tanks;
        if (tanks.length === 0) return of(null);

        const currentTank = tanks[tankIdx];
        if (!currentTank) return of(null);

        const currentRack = currentTank.racks[rackIdx];
        if (!currentRack) return of(null);

        // Charger les boîtes du rack actuel
        return this.getBoxesForRack(currentRack.id.toString()).pipe(
          switchMap(currentBoxes => {
            // Vérifier si on peut avancer dans le rack actuel
            if (boxIdx + 1 < currentBoxes.length) {
              const nextBox = currentBoxes[boxIdx + 1];
              return of({
                tankId: currentTank.id,
                rackId: currentRack.id,
                boxSlug: nextBox.id // Utiliser l'ID pour la navigation
              });
            }

            // Passer au rack suivant du même tank
            if (rackIdx + 1 < currentTank.racks.length) {
              const nextRack = currentTank.racks[rackIdx + 1];
              return this.getBoxesForRack(nextRack.id.toString()).pipe(
                map(nextRackBoxes => {
                  if (nextRackBoxes.length > 0) {
                    return {
                      tankId: currentTank.id,
                      rackId: nextRack.id,
                      boxSlug: nextRackBoxes[0].id
                    };
                  }
                  return null;
                })
              );
            }

            // Passer au tank suivant
            if (tankIdx + 1 < tanks.length) {
              const nextTank = tanks[tankIdx + 1];
              if (nextTank.racks.length > 0) {
                const firstRack = nextTank.racks[0];
                return this.getBoxesForRack(firstRack.id.toString()).pipe(
                  map(firstRackBoxes => {
                    if (firstRackBoxes.length > 0) {
                      return {
                        tankId: nextTank.id,
                        rackId: firstRack.id,
                        boxSlug: firstRackBoxes[0].id
                      };
                    }
                    return null;
                  })
                );
              }
            }

            return of(null);
          })
        );
      })
    );
  }

  /**
   * Obtient la boîte précédente dans la hiérarchie
   */
  getPrev(tankIdx: number, rackIdx: number, boxIdx: number): Observable<NavigationTarget | null> {
    return this.getHierarchy().pipe(
      switchMap(hierarchy => {
        const tanks = hierarchy.tanks;
        if (tanks.length === 0) return of(null);

        const currentTank = tanks[tankIdx];
        if (!currentTank) return of(null);

        const currentRack = currentTank.racks[rackIdx];
        if (!currentRack) return of(null);

        // Charger les boîtes du rack actuel
        return this.getBoxesForRack(currentRack.id.toString()).pipe(
          switchMap(currentBoxes => {
            // Vérifier si on peut reculer dans le rack actuel
            if (boxIdx - 1 >= 0) {
              const prevBox = currentBoxes[boxIdx - 1];
              return of({
                tankId: currentTank.id,
                rackId: currentRack.id,
                boxSlug: prevBox.id
              });
            }

            // Passer au rack précédent du même tank
            if (rackIdx - 1 >= 0) {
              const prevRack = currentTank.racks[rackIdx - 1];
              return this.getBoxesForRack(prevRack.id.toString()).pipe(
                map(prevRackBoxes => {
                  if (prevRackBoxes.length > 0) {
                    const lastBox = prevRackBoxes[prevRackBoxes.length - 1];
                    return {
                      tankId: currentTank.id,
                      rackId: prevRack.id,
                      boxSlug: lastBox.id
                    };
                  }
                  return null;
                })
              );
            }

            // Passer au tank précédent
            if (tankIdx - 1 >= 0) {
              const prevTank = tanks[tankIdx - 1];
              if (prevTank.racks.length > 0) {
                const lastRack = prevTank.racks[prevTank.racks.length - 1];
                return this.getBoxesForRack(lastRack.id.toString()).pipe(
                  map(lastRackBoxes => {
                    if (lastRackBoxes.length > 0) {
                      const lastBox = lastRackBoxes[lastRackBoxes.length - 1];
                      return {
                        tankId: prevTank.id,
                        rackId: lastRack.id,
                        boxSlug: lastBox.id
                      };
                    }
                    return null;
                  })
                );
              }
            }

            return of(null);
          })
        );
      })
    );
  }

  /**
   * Obtient les informations de navigation pour une boîte donnée
   */
  getNavigationInfo(tankId: string | number, rackId: string | number, boxSlug: string): Observable<{
    hasPrev: boolean;
    hasNext: boolean;
    prevTarget: NavigationTarget | null;
    nextTarget: NavigationTarget | null;
  }> {
    return this.findPosition(tankId, rackId, boxSlug).pipe(
      switchMap(position => {
        if (!position) {
          return of({
            hasPrev: false,
            hasNext: false,
            prevTarget: null,
            nextTarget: null
          });
        }

        return combineLatest([
          this.getPrev(position.tankIdx, position.rackIdx, position.boxIdx),
          this.getNext(position.tankIdx, position.rackIdx, position.boxIdx)
        ]).pipe(
          map(([prevTarget, nextTarget]) => ({
            hasPrev: prevTarget !== null,
            hasNext: nextTarget !== null,
            prevTarget,
            nextTarget
          }))
        );
      }),
      catchError(() => of({
        hasPrev: false,
        hasNext: false,
        prevTarget: null,
        nextTarget: null
      }))
    );
  }

  /**
   * Trouve une boîte par son slug dans un rack donné
   */
  findBoxBySlug(tankId: string | number, rackId: string | number, boxSlug: string): Observable<CellBox | null> {
    return this.getBoxesForRack(rackId.toString()).pipe(
      map(boxes => {
        return boxes.find(box => box.slug === boxSlug || box.id === boxSlug) || null;
      })
    );
  }

  /**
   * Convertit un slug en boxId (si nécessaire pour l'API)
   */
  getBoxIdFromSlug(tankId: string | number, rackId: string | number, boxSlug: string): Observable<string | null> {
    return this.findBoxBySlug(tankId, rackId, boxSlug).pipe(
      map(box => box ? box.id : null)
    );
  }
}
