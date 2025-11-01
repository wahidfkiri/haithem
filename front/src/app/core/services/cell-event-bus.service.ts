import { Injectable } from '@angular/core';
import { Subject, Observable } from 'rxjs';
import { CellDTO } from '../../domain/models';

export interface CellEvent {
  type: 'CELL_UPDATED' | 'CELL_RESERVED' | 'CELL_DELETED';
  cell: CellDTO;
}

@Injectable({
  providedIn: 'root'
})
export class CellEventBusService {
  
  private cellEvent$ = new Subject<CellEvent>();

  // Émettre un événement de cellule
  emitCellEvent(event: CellEvent): void {
    this.cellEvent$.next(event);
  }

  // S'abonner aux événements de cellule
  getCellEvents(): Observable<CellEvent> {
    return this.cellEvent$.asObservable();
  }

  // Méthodes de convenance
  emitCellUpdated(cell: CellDTO): void {
    this.emitCellEvent({ type: 'CELL_UPDATED', cell });
  }

  emitCellReserved(cell: CellDTO): void {
    this.emitCellEvent({ type: 'CELL_RESERVED', cell });
  }

  emitCellDeleted(cell: CellDTO): void {
    this.emitCellEvent({ type: 'CELL_DELETED', cell });
  }
}
