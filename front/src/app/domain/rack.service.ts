import { Injectable, inject } from '@angular/core';
import { Observable, of, map } from 'rxjs';
import { IntegratedTankService } from './integrated-tank.service';
import type { Box as OriginalBox, Rack, Tank, CellStatus } from './models';

export interface Box {
  id: string;              // c1, c2…
  name: string;            // "Boite 1"
  counts: {
    vides: number;         // puits vides
    reserves: number;      // puits réservés / semi
    pleins: number;        // puits pleins
  };
  lastUpdate?: string;     // ISO date
  keywords?: string[];     // pour la recherche texte
}

@Injectable({
  providedIn: 'root'
})
export class RackService {
  private tankService = inject(IntegratedTankService);
  
  private convertBoxToDetailBox(originalBox: OriginalBox, rackName: string): Box {
    const vides = originalBox.cells.filter(c => c.status === 'vide').length;
    const reserves = originalBox.cells.filter(c => c.status === 'reserve').length;
    const pleins = originalBox.cells.filter(c => c.status === 'plein').length;
    
    return {
      id: originalBox.id,
      name: `Boite ${originalBox.index}`,
      counts: {
        vides,
        reserves,
        pleins
      },
      lastUpdate: new Date().toISOString(), // TODO: Récupérer la vraie date de mise à jour depuis l'API
      keywords: [`boite${originalBox.index}`, `cellule`, rackName.toLowerCase()]
    };
  }

  private findRackById(rackId: string): Observable<Rack | null> {
    return this.tankService.getTanks().pipe(
      map(tanks => {
        for (const tank of tanks) {
          const rack = tank.racks.find((r: Rack) => r.id === rackId);
          if (rack) {
            return rack;
          }
        }
        return null;
      })
    );
  }

  getBoxes(rackId: string): Observable<Box[]> {
    return this.findRackById(rackId).pipe(
      map(rack => {
        if (!rack) {
          return [];
        }

        const boxes = rack.boxes.map(box => 
          this.convertBoxToDetailBox(box, rack.name)
        );
        
        return boxes;
  })
    );
  }

  getRackById(tankId: string, rackId: string): Observable<Rack | null> {
    return this.tankService.getTankById(tankId).pipe(
      map(tank => {
        if (!tank) return null;
        const rack = tank.racks.find(r => r.id === rackId);
        return rack || null;
      })
    );
  }

  getTankById(tankId: string): Observable<Tank | null> {
    return this.tankService.getTankById(tankId);
  }
}
