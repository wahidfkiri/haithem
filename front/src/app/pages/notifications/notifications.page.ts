import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatTableModule } from '@angular/material/table';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { forkJoin } from 'rxjs';
import { NotificationsService, ExpiringCell } from '../../core/services/notifications.service';
import { IntegratedTankService } from '../../domain/integrated-tank.service';

interface ExpiryRow {
  path: string;
  position: string; // numeric sequential index now
  identifiant?: string;
  type?: string;
  proprietaire?: string;
  dateFrozen?: string;
  dateExpiration?: string;
  daysRemaining: number;
  status: 'expired' | 'warning' | 'normal';
}

@Component({
  selector: 'app-notifications-page',
  standalone: true,
  imports: [CommonModule, MatTableModule, MatIconModule, MatButtonModule],
  templateUrl: './notifications.page.html',
  styleUrls: ['./notifications.page.scss']
})
export class NotificationsPageComponent implements OnInit {
  private notif = inject(NotificationsService);
  private tankService = inject(IntegratedTankService);

  loading = signal(false);
  rows = signal<ExpiryRow[]>([]);
  today = new Date();

  displayedColumns = ['status','path','position','identifiant','type','proprietaire','dateFrozen','dateExpiration','daysRemaining'];

  // Map boxId -> { tankName, rackName, boxName }
  private boxPathMap = new Map<number, { tankName: string; rackName: string; boxName: string }>();

  ngOnInit() {
    // Précharger la hiérarchie (lite) pour construire le Path comme dans l'historique
    this.tankService.getTanks({ lite: true }).subscribe({
      next: (tanks) => {
        tanks.forEach(t => t.racks.forEach(r => r.boxes.forEach(b => {
          const boxIdNum = parseInt(b.id, 10);
          if (!isNaN(boxIdNum)) {
            this.boxPathMap.set(boxIdNum, { tankName: t.name, rackName: r.name, boxName: b.name || String(boxIdNum) });
          }
        })));
        this.load();
      },
      error: () => {
        // En cas d'échec, on charge quand même les notifications (le Path utilisera des fallback)
        this.load();
      }
    });
  }

  private load() {
    this.loading.set(true);
    this.notif.refresh();
    // petite attente car refresh est async; on pourrait aussi exposer un observable mais simple ici
    const interval = setInterval(() => {
      if (!this.notif.loading()) {
        const rows: ExpiryRow[] = this.notif.expiring().map(ec => {
          let position = `${ec.row}-${ec.col}`;
          if(ec.row && ec.col){
            const cols = (ec as any).colsPerRow || 0;
            if(cols>0){ position = String((ec.row - 1) * cols + ec.col); }
          }
          const pathInfo = this.boxPathMap.get(ec.boxId);
          const tank = pathInfo?.tankName || 'Tank ?';
          const rack = pathInfo?.rackName || 'RACK ?';
          const boxName = pathInfo?.boxName || ec.boxName || ec.boxId.toString();
          const path = `${tank} / ${rack} / ${boxName}`;
          return {
          path,
          position,
          identifiant: ec.identifiant,
          type: ec.typeName,
          proprietaire: ec.proprietaire,
          dateFrozen: ec.dateFrozen?.substring(0,10),
          dateExpiration: ec.expiryDate?.substring(0,10),
          daysRemaining: ec.daysRemaining,
          status: ec.status
        }});
        this.rows.set(rows);
        this.loading.set(false);
        clearInterval(interval);
      }
    }, 200);
  }
}
