import { Component, HostListener, signal, OnInit, OnDestroy, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CommonModule, NgIf, NgFor } from '@angular/common';
import { Subject, takeUntil, timer, combineLatest, forkJoin, of } from 'rxjs';
import { filter, switchMap, map, catchError } from 'rxjs/operators';
import { RackRowComponent } from './rack-row';
import { IntegratedTankService } from '../../domain/integrated-tank.service';
import { LoadingService } from '../../core/services/loading.service';
import { VisibilityService } from '../../core/services/visibility.service';
import { RealTimeDataService } from '../../core/services/real-time-data.service';
import { EnhancedIntegratedDataService } from '../../core/services/enhanced-integrated-data.service';
import { DeviceService } from '../../core/services/device.service';
import { DonutComponent } from './donut/donut.component';
import { API_CONFIG } from '../../core/api/api.config';
import { OldCellStatus, Tank } from '../../domain/models';
import { RackApiService } from '../../core/services/rack-api.service';
import { AutoRefreshService } from '../../core/services/auto-refresh.service';
import { AuthBackendService } from '../../core/services/auth-backend.service';
import { MatIconModule } from '@angular/material/icon';
import { PopupService } from '../../shared/popup';
import { PermissionService } from '../../core/services/permission.service';

@Component({
  selector: 'app-tanks-board',
  standalone: true,
  imports: [CommonModule, NgIf, NgFor, RackRowComponent, DonutComponent, MatIconModule],
  templateUrl: './tanks-board.html',
  styleUrls: ['./tanks-board.scss']
})
export class TanksBoardPageComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();
  private device = inject(DeviceService);
  private popup = inject(PopupService);

  isMobile = false;
  
  today = new Date();
  private allTanks = signal<Tank[]>([]);
  tanks = () => this.allTanks();
  
  // Data signals
  loading = signal(false);
  error = signal<string | null>(null);
  importing = signal(false);
  
  // Dernier événement de rafraîchissement automatique
  lastRefreshEvent = signal<any>(null);

  // Constantes
  private readonly MAX_RACKS = 6;

  tankIndex = signal(0);
  currentTank(): Tank | null {
    const tanks = this.tanks();
    return tanks.length > 0 ? tanks[this.tankIndex()] : null;
  }

  // === Permissions helpers ===
  constructor(
    private tankService: IntegratedTankService,
    private loadingService: LoadingService,
    private visibility: VisibilityService,
    private realTimeService: RealTimeDataService,
    private enhancedDataService: EnhancedIntegratedDataService,
    private rackApi: RackApiService,
    private autoRefresh: AutoRefreshService,
  private authBackend: AuthBackendService,
  private permissionService: PermissionService,
  private route: ActivatedRoute,
  private router: Router
  ) {}

  get canCreateTank(): boolean { return this.permissionService.hasPermission('CREATE_TANK'); }
  get canDeleteTankPermission(): boolean { return this.permissionService.hasPermission('DELETE_TANK'); }
  get canViewRacks(): boolean { return this.permissionService.hasPermission('VIEW_RACK'); }
  get canCreateRack(): boolean { return this.permissionService.hasPermission('CREATE_RACK'); }
  get canDeleteRackPermission(): boolean { return this.permissionService.hasPermission('DELETE_RACK'); }
  get canViewBoxes(): boolean { return this.permissionService.hasPermission('VIEW_BOX'); }

  // Méthode pour déterminer la salutation selon l'heure
  getGreeting(): string {
    const hour = new Date().getHours();
    return hour < 12 ? 'Bonjour' : 'Bonsoir';
  }

  // Getter pour le nom d'utilisateur
  get currentUserName(): string {
    const u = this.authBackend.getCurrentUser();
    if (u && u.name && u.name.trim() && u.name !== u.email) return u.name;
    // déclencher chargement si pas encore fait
    if (!u || !u.name || u.name === u.email) {
      this.authBackend.loadCurrentUser().subscribe({});
    }
    return 'Utilisateur';
  }

  prevTank(){ 
    if (this.tankIndex() > 0) {
      const newIndex = this.tankIndex() - 1;
      const tank = this.tanks()[newIndex];
      if (tank) {
        this.router.navigate(['/tanks', tank.id]);
      }
    }
  }
  
  nextTank(){ 
    if (this.tankIndex() < this.tanks().length - 1) {
      const newIndex = this.tankIndex() + 1;
      const tank = this.tanks()[newIndex];
      if (tank) {
        this.router.navigate(['/tanks', tank.id]);
      }
    }
  }

  private onTankIndexChanged(): void {
    this.loadTanks(true);
  }

  ngOnInit(): void {
    // Ecoute param tankId éventuel pour focus et recharger les données
    this.route.params.pipe(takeUntil(this.destroy$)).subscribe(params => {
      const tid = params['tankId'];
      if (tid) {
        // Si les tanks sont déjà chargés, mettre à jour l'index
        if (this.tanks().length) {
          const idx = this.tanks().findIndex(t => String(t.id) === String(tid));
          if (idx >= 0 && idx !== this.tankIndex()) {
            this.tankIndex.set(idx);
            this.onTankIndexChanged();
          }
        } else {
          // Sinon, charger les tanks et trouver l'index après
          this.loadInitialData();
        }
      }
    });
    
    this.autoRefresh.refresh$.pipe(
      takeUntil(this.destroy$),
      filter(event => event.type === 'tank' || event.type === 'rack')
    ).subscribe(() => this.loadInitialData());

    this.loadInitialData();
    this.setupRealTimeUpdates();
    this.setupPeriodicRefresh();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private loadInitialData(): void {
    this.loadTanks(true);
    this.realTimeService.getSyncStatus().pipe(takeUntil(this.destroy$)).subscribe();
  }

  private setupRealTimeUpdates(): void { /* WS désactivé */ }

  private setupPeriodicRefresh(): void {
    const vis$ = this.visibility.isVisible$;
    const tick$ = timer(0, API_CONFIG.polling.tanksBoardMs);

    combineLatest([vis$, tick$]).pipe(
      takeUntil(this.destroy$),
      filter(([visible]) => visible),
      switchMap(() => {
        const tank = this.currentTank();
        if (!tank) return [] as any;
        return this.realTimeService.refreshTankStats(tank.id).pipe(map(stats => ({ tankId: tank.id, stats })));
      })
    ).subscribe({
      next: (res: any) => {
        if (!res?.stats) return;
        const updated = this.tanks().map(t => t.id === res.tankId ? { ...t, stats: res.stats } : t);
        this.allTanks.set(updated);
      },
      error: () => {}
    });
  }

  private loadTanks(lite = false): void {
    this.loading.set(true);
    this.error.set(null);
    this.tankService.getTanks({ lite }).pipe(takeUntil(this.destroy$)).subscribe({
      next: tanks => {
        if (lite && tanks.length) {
          forkJoin(
            tanks.map(t => this.tankService.getTankStats(t.id).pipe(catchError(() => of(null))))
          ).pipe(takeUntil(this.destroy$)).subscribe(statsList => {
            const merged = tanks.map((t,i) => statsList[i] ? { ...t, stats: statsList[i] as any } : t);
            this.allTanks.set(merged);
            this.loading.set(false);
            if (this.tankIndex() >= merged.length) this.tankIndex.set(Math.max(0, merged.length - 1));
            // Refocus sur tankId param si présent
            const tid = this.route.snapshot.params['tankId'];
            if (tid) {
              const idx = merged.findIndex(t => String(t.id) === String(tid));
              if (idx >= 0) this.tankIndex.set(idx);
            }
            this.lazyLoadVisibleBoxCells();
          });
        } else {
          this.allTanks.set(tanks);
          this.loading.set(false);
          if (this.tankIndex() >= tanks.length) this.tankIndex.set(Math.max(0, tanks.length - 1));
          const tid = this.route.snapshot.params['tankId'];
          if (tid) {
            const idx = tanks.findIndex(t => String(t.id) === String(tid));
            if (idx >= 0) this.tankIndex.set(idx);
          }
          if (lite) this.lazyLoadVisibleBoxCells();
        }
      },
      error: () => {
        this.error.set('Erreur lors du chargement des tanks');
        this.loading.set(false);
      }
    });
  }

  private lazyLoadVisibleBoxCells(): void {
    const current = this.currentTank();
    if (!current) return;
    const boxIds: { rackId: string; boxId: string }[] = [];
    current.racks.forEach(r => r.boxes.forEach(b => { if (b.cells.length === 0) boxIds.push({ rackId: r.id, boxId: b.id }); }));
    if (!boxIds.length) return;
    forkJoin(boxIds.map(b => this.tankService.getBoxCells(b.boxId).pipe(map(cells => ({ ...b, cells })))))
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: results => {
          const updated = this.tanks().map(t => t.id !== current.id ? t : ({
            ...t,
            racks: t.racks.map(r => ({
              ...r,
              boxes: r.boxes.map(b => {
                const found = results.find(res => res.boxId === b.id);
                return found ? { ...b, cells: found.cells } : b;
              })
            }))
          }));
          this.allTanks.set(updated);
        }
      });
  }

  // ===== Aggregations (return 0 if permission denied) =====
  totalCellsByStatus(status: OldCellStatus): number {
    if(!this.canViewRacks) return 0;
    const t = this.currentTank();
    if (!t) return 0;
    return t.racks.reduce((acc,r) => acc + r.boxes.reduce((ab,b) => ab + b.cells.filter(c => c.status === status).length,0),0);
  }
  totalBoxes(): number { if(!this.canViewBoxes) return 0; const t = this.currentTank(); if(!t) return 0; return t.stats? t.stats.totalBoxes : t.racks.reduce((a,r)=>a+r.boxes.length,0); }
  totalBoxesWithStatus(status: OldCellStatus): number {
    if(!this.canViewBoxes) return 0; const t = this.currentTank(); if(!t) return 0;
    // Nouvelle logique :
    // 0 cellules vides => boîte pleine
    // 1..n-1 cellules vides => boîte semi remplie (gérée dans totalMixedBoxes)
    // n cellules vides => boîte vide
    return t.racks.reduce((acc,r)=> acc + r.boxes.filter(b=> {
      if(!b.cells.length) return false; // ignorée si pas de cellules chargées
      const empty = b.cells.filter(c=>c.status==='vide').length;
      if(status==='plein') return empty===0; // aucune cellule vide
      if(status==='vide') return empty===b.cells.length; // toutes vides
      // Pour les autres statuts on conserve l'ancien comportement précis
      return b.cells.every(c=>c.status===status);
    }).length,0);
  }
  totalMixedBoxes(): number {
    if(!this.canViewBoxes) return 0; const t=this.currentTank(); if(!t) return 0;
    return t.racks.reduce((acc,r)=> acc + r.boxes.filter(b=> {
      if(!b.cells.length) return false;
      const empty = b.cells.filter(c=>c.status==='vide').length;
      return empty>0 && empty < b.cells.length; // 1..n-1 cellules vides
    }).length,0);
  }
  get totalRacks(): number { if(!this.canViewRacks) return 0; const t=this.currentTank(); if(!t) return 0; return t.stats? t.stats.totalRacks : t.racks.length; }

  get canAddRack(): boolean { if(!this.canCreateRack) return false; return this.totalRacks < this.MAX_RACKS; }
  get totalTanks(): number { return this.tanks().length; }

  get isCurrentTankEmpty(): boolean { const ct=this.currentTank(); return !!ct && (!ct.racks || ct.racks.length===0); }
  get canDeleteTank(): boolean { return this.isCurrentTankEmpty && this.totalTanks>1; }

  onAddRack(): void {
    if(!this.canAddRack) return;
    const currentTank = this.currentTank(); if(!currentTank) return;
    const rackName = `RACK ${this.totalRacks + 1}`;
    this.tankService.createRack(currentTank.id, rackName).pipe(takeUntil(this.destroy$)).subscribe({
      next: newRack => {
        const updated = this.tanks().map(t => t.id===currentTank.id ? { ...t, racks:[...t.racks, newRack] } : t);
        this.allTanks.set(updated);
        this.autoRefresh.triggerRackRefresh('create', newRack.id);
      },
      error: () => this.error.set('Erreur lors de la création du rack')
    });
  }

  async onDeleteRack(rackId: string): Promise<void> {
    if(!this.canDeleteRackPermission) return;
    const currentTank = this.currentTank(); if(!currentTank) return;
    const rackToDelete = currentTank.racks.find(r=>r.id===rackId); if(!rackToDelete) return;
    const confirmed = await this.popup.confirm(`Êtes-vous sûr de vouloir supprimer le rack "${rackToDelete.name}" ? Cette action est irréversible.`, 'Confirmation de suppression', true);
    if(!confirmed) return;
    this.rackApi.delete(parseInt(rackId,10)).pipe(takeUntil(this.destroy$)).subscribe({
      next: () => {
        const updated = this.tanks().map(t => t.id===currentTank.id ? { ...t, racks: t.racks.filter(r=>r.id!==rackId) } : t);
        this.allTanks.set(updated);
        this.autoRefresh.triggerRackRefresh('delete', rackId);
      },
      error: (err:any) => {
        let msg='Erreur lors de la suppression du rack';
        if(err.status===403) msg='Permission refusée';
        this.error.set(msg);
      }
    });
  }

  onAddTank(): void {
    if(!this.canCreateTank) return;
    const name = `Tank ${this.totalTanks + 1}`;
    this.tankService.createTank(name).pipe(takeUntil(this.destroy$)).subscribe({
      next: newTank => { const updated=[...this.tanks(), newTank]; this.allTanks.set(updated); this.tankIndex.set(updated.length-1); this.autoRefresh.triggerTankRefresh('create', newTank.id); },
      error: () => this.error.set('Erreur lors de la création du tank')
    });
  }

  async onDeleteTank(): Promise<void> {
    if(!this.canDeleteTankPermission) return;
    const currentTank = this.currentTank(); if(!currentTank) return;
    // Utiliser la même modale de confirmation destructive que pour rack/boîte
    const confirmed = await this.popup.confirmDangerWithText(
      `La suppression du tank "${currentTank.name}" est définitive et supprimera ses racks et boîtes.`,
      'SUPPRIMER',
      'Confirmation de suppression',
      'Supprimer définitivement'
    );
    if(!confirmed) return;
    this.tankService.deleteTank(currentTank.id).pipe(takeUntil(this.destroy$)).subscribe({
      next: () => {
        const updated = this.tanks().filter(t=>t.id!==currentTank.id); this.allTanks.set(updated); if(this.tankIndex()>=updated.length) this.tankIndex.set(Math.max(0, updated.length-1)); this.autoRefresh.triggerTankRefresh('delete', currentTank.id);
      },
      error: (err:any)=>{ let msg='Erreur lors de la suppression du tank'; if(err.status===403) msg='Permission refusée'; this.error.set(msg);} 
    });
  }

  onRetry(): void { this.loadTanks(true); }

  trackByRackId(_i: number, rack: any): string { return rack.id; }

  mobileChartOptions = { responsive:true, maintainAspectRatio:false, cutout:'70%', plugins:{ legend:{display:false}, tooltip:{enabled:false}} };

  get racks() { const tank=this.currentTank(); if(!tank || !this.canViewRacks) return []; return tank.racks.map((rack,index)=>({...rack,index:index+1,total:rack.boxes.length, boxes: rack.boxes.map(box=>({ ...box, num: box.name||box.id, vide: box.cells.filter(c=>c.status==='vide').length, plein: box.cells.filter(c=>c.status==='plein').length, chartData:{datasets:[{data:[box.cells.filter(c=>c.status==='vide').length, box.cells.filter(c=>c.status==='plein').length], backgroundColor:['#22c55e','#ef4444'], borderWidth:0}]}}))})); }

  @HostListener('window:keydown',["$event"]) onKey(e: KeyboardEvent){ if (e.key==='ArrowLeft') this.prevTank(); if(e.key==='ArrowRight') this.nextTank(); }
}
