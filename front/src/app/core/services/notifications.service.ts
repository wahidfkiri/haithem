import { Injectable, signal } from '@angular/core';
import { CellApiService } from './cell-api.service';
import { BoxApiService } from './box-api.service';
import { CellDetailApiService } from './cell-detail-api.service';
import { CellTypeApiService } from './cell-type-api.service';
import { CellState, CellDetailResponse } from '../models/api.models';
import { forkJoin } from 'rxjs';

export interface ExpiringCell {
  cellId: number;
  boxId: number;
  boxName?: string;
  colsPerRow?: number; // nombre de colonnes de la boîte pour calcul index séquentiel
  row: number;
  col: number;
  identifiant?: string;
  proprietaire?: string;
  dateFrozen?: string;
  expiryDate?: string;
  daysRemaining: number; // negative = expired
  status: 'expired' | 'warning' | 'normal';
  typeName?: string;
}

@Injectable({providedIn:'root'})
export class NotificationsService {
  loading = signal(false);
  expiring = signal<ExpiringCell[]>([]);

  constructor(
    private cellApi: CellApiService,
    private cellDetailApi: CellDetailApiService,
    private cellTypeApi: CellTypeApiService,
    private boxApi: BoxApiService
  ) {}

  /** Charge et calcule TOUTES les cellules avec leurs informations */
  refresh() {
    if (this.loading()) return; // éviter spam
    this.loading.set(true);
    forkJoin({
      cells: this.cellApi.getAll(),
      details: this.cellDetailApi.getAll(),
      types: this.cellTypeApi.getAll(),
      boxes: this.boxApi.getAll()
    }).subscribe({
      next: ({cells, details, types, boxes}) => {
        const detailMap = new Map<number, CellDetailResponse>();
        details.forEach(d => detailMap.set(d.cellDetailId, d));
        const typeMap = new Map<number,string>();
        types.forEach(t => typeMap.set(t.cellTypeId, t.name));
        const boxNameMap = new Map<number,string>();
        const boxColsMap = new Map<number,number>();
        boxes.forEach(b => { 
          boxNameMap.set(b.boxId, b.name); 
          if((b as any).cols) boxColsMap.set(b.boxId, (b as any).cols); 
        });
        
        const today = new Date();
        const list: ExpiringCell[] = [];
        
        // Récupérer seulement les cellules PLEINES et RÉSERVÉES
        cells.filter(c => c.state === CellState.FULL || c.state === CellState.RESERVED).forEach(c => {
          const det = c.cellDetailId ? detailMap.get(c.cellDetailId) : undefined;
          const exp = det?.expiryDate ? new Date(det.expiryDate) : null;
          
          let days = 0;
          let status: 'expired' | 'warning' | 'normal' = 'normal';
          
          if (exp && !isNaN(exp.getTime())) {
            days = Math.floor((exp.getTime() - today.getTime())/86400000);
            if (days < 0) status = 'expired';
            else if (days <= 30) status = 'warning';
          }
          
          list.push({
            cellId: c.cellId,
            boxId: c.boxId,
            boxName: boxNameMap.get(c.boxId),
            colsPerRow: boxColsMap.get(c.boxId),
            row: c.row,
            col: c.col,
            identifiant: det?.identifiant || '—',
            proprietaire: det?.proprietaire || '—',
            dateFrozen: det?.dateFrozen || '—',
            expiryDate: det?.expiryDate || '—',
            daysRemaining: days,
            status,
            typeName: c.cellTypeId ? typeMap.get(c.cellTypeId) : '—'
          });
        });
        
        // Trier par ordre : expirées d'abord, puis warning, puis normales
        // Dans chaque catégorie, trier par nombre de jours restants
        list.sort((a, b) => {
          const statusOrder = { 'expired': 0, 'warning': 1, 'normal': 2 };
          const statusDiff = statusOrder[a.status] - statusOrder[b.status];
          if (statusDiff !== 0) return statusDiff;
          return a.daysRemaining - b.daysRemaining;
        });
        
        this.expiring.set(list);
        this.loading.set(false);
      },
      error: err => {
        console.error('Erreur refresh notifications', err);
        this.expiring.set([]);
        this.loading.set(false);
      }
    });
  }

  top(n=3){
    return this.expiring().slice(0,n);
  }
  
  /** Compte seulement les cellules qui expirent dans un mois (30 jours) */
  getImportantCount(): number {
    return this.expiring().filter(cell => 
      cell.status === 'expired' || 
      (cell.status === 'warning' && cell.daysRemaining <= 30)
    ).length;
  }
  
  /** Récupère seulement les cellules qui expirent dans un mois pour le header */
  getImportantNotifications(n=3): ExpiringCell[] {
    return this.expiring()
      .filter(cell => 
        cell.status === 'expired' || 
        (cell.status === 'warning' && cell.daysRemaining <= 30)
      )
      .slice(0, n);
  }
}
