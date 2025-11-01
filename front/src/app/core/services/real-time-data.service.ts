import { Injectable } from '@angular/core';
import { Observable, BehaviorSubject, of } from 'rxjs';
import { IntegratedTankService } from '../../domain/integrated-tank.service';
import { IntegratedRackService } from '../../domain/integrated-rack.service';
import { IntegratedBoxService } from '../../domain/integrated-box.service';

export interface SyncStatus {
  isConnected: boolean;
  lastSync: Date | null;
  syncCount: number;
}

@Injectable({
  providedIn: 'root'
})
export class RealTimeDataService {
  
  private syncStatus$ = new BehaviorSubject<SyncStatus>({
    isConnected: true, // Pour le polling, on considère toujours connecté
    lastSync: null,
    syncCount: 0
  });

  constructor(
    private tankService: IntegratedTankService,
    private rackService: IntegratedRackService,
    private boxService: IntegratedBoxService
  ) {}

  // Obtenir le statut de synchronisation
  getSyncStatus(): Observable<SyncStatus> {
    return this.syncStatus$.asObservable();
  }

  // Rafraîchir les racks d'un tank
  refreshRacksByTankId(tankId: string): Observable<any> {
    this.updateSyncStatus();
    return this.tankService.getTankById(tankId);
  }

  // Rafraîchir les stats d'un tank
  refreshTankStats(tankId: string): Observable<any> {
    this.updateSyncStatus();
    return this.tankService.getTankStats(tankId);
  }

  // Rafraîchir les boîtes d'un rack
  refreshBoxesByRackId(rackId: string): Observable<any> {
    this.updateSyncStatus();
    return this.rackService.getBoxes(rackId);
  }

  // Rafraîchir les données d'une boîte
  refreshBoxData(boxId: string): Observable<any> {
    this.updateSyncStatus();
    return this.boxService.getBoxWithCells(boxId);
  }

  // Mettre à jour le statut de sync
  private updateSyncStatus(): void {
    const current = this.syncStatus$.value;
    this.syncStatus$.next({
      ...current,
      lastSync: new Date(),
      syncCount: current.syncCount + 1
    });
  }
}
