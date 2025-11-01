import { Component, signal, computed, inject, OnInit, OnDestroy, HostListener } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Subject, takeUntil, switchMap, tap, timer, combineLatest, merge, startWith, debounceTime, withLatestFrom, shareReplay, BehaviorSubject } from 'rxjs';
import { filter, map } from 'rxjs/operators';
import * as XLSX from 'xlsx';
import { IntegratedBoxService } from '../../domain/integrated-box.service';
import { IntegratedTankService } from '../../domain/integrated-tank.service';
import { HierarchyService, NavigationTarget } from '../../domain/hierarchy.service';
import { VisibilityService } from '../../core/services/visibility.service';
import { CellApiService } from '../../core/services/cell-api.service';
import { CellEventBusService } from '../../core/services/cell-event-bus.service';
import { API_CONFIG } from '../../core/api/api.config';
import { AddCaseModalComponent } from './add-case-modal.component';
import { BulkAddCasesModalComponent } from './bulk-add-cases-modal.component';
import { CellActionsModalComponent } from './cell-actions-modal.component';
import { CaseCreatedEvent } from '../../domain/case.model';
import type { BoxViewModel, CellView, Tank, CellDTO, Stats, CellStatusString } from '../../domain/models';
import { CellStatus } from '../../domain/models';
import { BoxApiService } from '../../core/services/box-api.service';
import { ToastService } from '../../shared/notify/toast.service';
import { AutoRefreshService } from '../../core/services/auto-refresh.service';
import { PermissionService } from '../../core/services/permission.service';
// We'll parse Excel via dynamic import of 'xlsx' if available (user must have types/xlsx.d.ts).

@Component({
  selector: 'app-box-detail',
  standalone: true,
  imports: [CommonModule, MatButtonModule, MatIconModule, AddCaseModalComponent, CellActionsModalComponent, BulkAddCasesModalComponent],
  templateUrl: './box-detail.html',
  styleUrl: './box-detail.scss'
})
export class BoxDetailPageComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private boxService = inject(IntegratedBoxService);
  private tankService = inject(IntegratedTankService);
  private hierarchyService = inject(HierarchyService);
  private visibility = inject(VisibilityService);
  private cellApiService = inject(CellApiService);
  private cellEventBus = inject(CellEventBusService);
  private boxApi = inject(BoxApiService);
  private toast = inject(ToastService);
  private autoRefresh = inject(AutoRefreshService);
  private permissionService = inject(PermissionService);
  // UI state for export menu
  exportMenu = false;
  
  // Extract route parameters
  tankId = signal<string>('');
  rackId = signal<string>('');
  boxId = signal<string>('');
  boxSlug = signal<string>('');
  
  // Navigation state
  navigationInfo = signal<{
    hasPrev: boolean;
    hasNext: boolean;
    prevTarget: NavigationTarget | null;
    nextTarget: NavigationTarget | null;
  } | null>(null);
  
  // Filter state
  selectedFilter = signal<CellStatusString | 'all'>('all');
  // Table filter bar state (client-side filtering under the grid)
  tableFilterId = signal<string>('');
  tableFilterType = signal<string>(''); // exact match on type when chosen
  tableFilterOwner = signal<string>('');
  
  // Modal state
  showAddCaseModal = signal<boolean>(false);
  showCellActionsModal = signal<boolean>(false);
  showBulkAddModal = signal<boolean>(false);
  selectedCell = signal<CellView | null>(null);
  multiSelectMode = signal<boolean>(false);
  selectedCellLabels = signal<Set<string>>(new Set());
  
  // Data signals
  boxVM = signal<BoxViewModel | null>(null);
  tank = signal<Tank | null>(null);
  loading = signal(false);
  error = signal<string | null>(null);
  importing = signal(false);

  // Bus pour les cellules modifiées
  private cellPatched$ = new BehaviorSubject<CellDTO | null>(null);

  // Observable de l'ID de boîte
  boxId$ = new BehaviorSubject<string>('');

  // Cellules avec mises à jour en temps réel
  cells$ = this.boxId$.pipe(
    filter(id => !!id),
    switchMap(boxId => this.boxService.getBoxWithCells(boxId)),
    shareReplay(1)
  );

  // Cellules avec patches en temps réel
  viewCells$ = combineLatest([
    this.cells$,
    this.cellPatched$.pipe(startWith(null as CellDTO | null))
  ]).pipe(
    map(([boxVM, patched]) => {
      if (!boxVM) return null;
      if (!patched) return boxVM; // pas de patch encore
      const updatedGrid = boxVM.grid.map(cell => {
        if (cell.id === patched.id || (cell.row === patched.row && cell.col === patched.col)) {
          const status = this.convertCellStatus(patched.status);
          const merged: any = { ...cell, status, id: patched.id };
          // Copier seulement les métadonnées présentes dans le patch
          const copyIf = (k: keyof CellDTO, targetKey?: string) => {
            if ((patched as any)[k] !== undefined) {
              (merged as any)[targetKey || k] = (patched as any)[k];
            }
          };
          copyIf('reservedBy');
          copyIf('reserverName');
          copyIf('plannedThawDate');
          copyIf('typeCellulaire');
          copyIf('nbCellules');
          copyIf('nbEchantillons');
          copyIf('motsCles');
          copyIf('dateConge');
          copyIf('dateExpiration');
          copyIf('proprietaire');
          copyIf('commentaire');
          return merged;
        }
        return cell;
      });
      return { ...boxVM, grid: updatedGrid, counts: this.recalculateCounts(updatedGrid) };
    }),
    shareReplay(1)
  );

  // Stats avec refresh après patch
  stats$ = merge(
    this.boxId$.pipe(
      filter(id => !!id),
      switchMap(id => this.cellApiService.getBoxStats(id))
    ),
    this.cellPatched$.pipe(
      filter(cell => !!cell),
      debounceTime(50),
      withLatestFrom(this.boxId$),
      switchMap(([_, id]) => this.cellApiService.getBoxStats(id))
    )
  ).pipe(shareReplay(1));

  // Cellules occupées avec refresh après patch
  occupied$ = merge(
    this.boxId$.pipe(
      filter(id => !!id),
      switchMap(id => this.cellApiService.getOccupiedCellsByBox(id))
    ),
    this.cellPatched$.pipe(
      filter(cell => !!cell),
      debounceTime(50),
      withLatestFrom(this.boxId$),
      switchMap(([_, id]) => this.cellApiService.getOccupiedCellsByBox(id))
    )
  ).pipe(shareReplay(1));

  // Filtered cells based on selected filter
  filteredCells = computed(() => {
    const vm = this.boxVM();
    if (!vm) return [];
    
    const filter = this.selectedFilter();
    if (filter === 'all') return vm.grid;
    return vm.grid.filter(cell => cell.status === filter);
  });

  // Tableau des cellules filtrées pour la section sous la grille
  tableCells = computed(() => {
    const vm = this.boxVM(); // boxVM est mis à jour par viewCells$ 
    if (!vm) return [];
    
    const filter = this.selectedFilter();
    let cells = vm.grid;
    
    // Appliquer le filtre
    if (filter !== 'all') {
      cells = cells.filter(cell => cell.status === filter);
    } else {
      // Pour "all", montrer seulement les cellules occupées
      cells = cells.filter(cell => cell.status === 'full' || cell.status === 'reserved');
    }
    
    return cells;
  });

  // Options dynamiques pour "Type cellulaire" (uniques, triées)
  availableTypes = computed(() => {
    const vm = this.boxVM();
    if (!vm) return [] as string[];
    const set = new Set<string>();
    vm.grid.forEach(c => {
      const t = (c.typeCellulaire || '').trim();
      if (t) set.add(t);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  });

  // Cellules du tableau avec filtres locaux (Identifiant/Type/Propriétaire)
  tableFilteredCells = computed(() => {
    const base = this.tableCells();
    const idF = this.tableFilterId().trim().toLowerCase();
    const typeF = this.tableFilterType().trim().toLowerCase();
    const ownerF = this.tableFilterOwner().trim().toLowerCase();

    if (!idF && !typeF && !ownerF) return base;

    return base.filter(c => {
      // Identifiant affiché dans le tableau
      const idVal = ((c as any).identifiant?.toString().trim() || this.generateCellId(c as any)).toLowerCase();
      // Match only when the identifier starts with the entered text
      if (idF && !idVal.startsWith(idF)) return false;

      // Type cellulaire - correspondance exacte quand sélectionné
      const typeVal = (c.typeCellulaire || '').toLowerCase();
      if (typeF && typeVal !== typeF) return false;

      // Propriétaire - recherche partielle
      const ownVal = (c.proprietaire || '').toLowerCase();
  // Prefix-only matching for owner as well
  if (ownerF && !ownVal.startsWith(ownerF)) return false;

      return true;
    });
  });

  // Cell status counts
  cellCounts = computed(() => {
    const vm = this.boxVM();
    return vm?.counts || { empty: 0, full: 0, reserved: 0, total: 0 };
  });


  // Path complet Tank/Rack/Boîte pour affichage (ex: TANK1/RACK1/BOX1)
  boxPath = computed(() => {
  const tankName = this.tank()?.name || '';
  const rackName = this.rack()?.name || '';
  const boxName = this.boxVM()?.name || '';

  return `${tankName}/${rackName}/${boxName}`;
});

  // Dynamic CSS properties avec taille adaptative
  gridTemplateColumns = computed(() => {
    const vm = this.boxVM();
    if (!vm) return 'repeat(9, 32px)';
    
    // Calcul de taille adaptative basé sur l'espace disponible
    const maxCols = vm.cols;
    const containerWidth = 600; // Largeur approximative du conteneur
    const gap = 2; // gap entre cellules
    const padding = 32; // padding total
    
    const availableWidth = containerWidth - padding - (gap * (maxCols - 1));
    const cellSize = Math.min(36, Math.floor(availableWidth / maxCols));
    
    return `repeat(${vm.cols}, ${Math.max(20, cellSize)}px)`;
  });

  shouldReduceSpacing = computed(() => {
    const vm = this.boxVM();
    if (!vm) return false;
    return Math.max(vm.rows, vm.cols) > 10;
  });

  ngOnInit(): void {
  // Attendre les paramètres avant de charger (on enlève l'appel prématuré)
    
    // Écouter les événements de rafraîchissement automatique
    this.autoRefresh.refresh$.pipe(
      takeUntil(this.destroy$),
      filter(event => event.type === 'cell' || event.type === 'box')
    ).subscribe(event => {
      console.log('🔄 Box-detail: Événement de rafraîchissement reçu:', event);
      
      // 🔄 IMPORTANT: Vider le cache des cellules pour forcer le rechargement
      this.cellApiService.clearCaches();
      console.log('🗑️ Cache des cellules vidé pour forcer le rechargement');
      
      // 🔄 Délai intelligent selon le type d'action
      let delay = 0;
      if (event.action === 'delete') {
        delay = 1500; // Plus de délai pour la suppression
        console.log('⏰ Délai de 1.5s avant rechargement (suppression)');
      } else if (event.action === 'create') {
        delay = 500; // Délai court pour la création
        console.log('⏰ Délai de 0.5s avant rechargement (création)');
      }
      
      // Recharger les données de la boîte avec délai
      setTimeout(() => {
        this.loadData();
      }, delay);
    });

    // Get route parameters
    this.route.params.pipe(
      takeUntil(this.destroy$)
    ).subscribe(params => {
      this.tankId.set(params['tankId'] || '');
      this.rackId.set(params['rackId'] || '');
      this.boxId.set(params['boxId'] || '');
      // Pour l'instant, on utilise l'ID comme slug, mais on pourrait récupérer le vrai slug
      this.boxSlug.set(params['boxId'] || '');
      // Alimenter le flux temps réel si ID présent
      const bid = this.boxId();
      if (bid) {
        this.boxId$.next(bid);
      }
      this.loadNavigationInfo();
  // Charger maintenant que les IDs sont connus
  this.loadData();
    });
    
    this.setupPeriodicRefresh(); // 👈 ACTIVER

    // S'abonner aux événements de cellules
    this.cellEventBus.getCellEvents().pipe(
      takeUntil(this.destroy$)
    ).subscribe(event => {
      this.cellPatched$.next(event.cell);
    });

    // Abonnement aux cellules avec mises à jour
    this.viewCells$.pipe(takeUntil(this.destroy$)).subscribe(vm => {
      if (vm) {
  // debug supprimé
        this.boxVM.set(vm);
      } else {
  // debug supprimé
      }
    });
  }

  // Permission helper getters for template
  get canViewCells(): boolean { return this.permissionService.hasPermission('VIEW_CELL'); }
  get canCreateCell(): boolean { return this.permissionService.hasPermission('CREATE_CELL'); }
  get canUpdateCell(): boolean { return this.permissionService.hasPermission('UPDATE_CELL'); }
  get canDeleteCell(): boolean { return this.permissionService.hasPermission('DELETE_CELL'); }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // ===== MÉTHODES UTILITAIRES =====

  // Conversion entre les types de statut
  private convertCellStatus(status: CellStatus): CellStatusString {
    switch (status) {
      case CellStatus.EMPTY: return 'empty';
      case CellStatus.RESERVED: return 'reserved';
      case CellStatus.FULL: return 'full';
      default: return 'empty';
    }
  }

  private convertStringToEnum(status: CellStatusString): CellStatus {
    switch (status) {
      case 'empty': return CellStatus.EMPTY;
      case 'reserved': return CellStatus.RESERVED;
      case 'full': return CellStatus.FULL;
      default: return CellStatus.EMPTY;
    }
  }

  // Recalculer les compteurs après mise à jour
  private recalculateCounts(grid: CellView[]): { empty: number; full: number; reserved: number; total: number } {
    const counts = {
      empty: grid.filter(c => c.status === 'empty').length,
      reserved: grid.filter(c => c.status === 'reserved').length,
      full: grid.filter(c => c.status === 'full').length,
      total: grid.length
    };
    return counts;
  }

  // Track by pour les performances
  trackById = (_: number, item: CellDTO) => item.id;

  private loadData(): void {
    const boxId = this.boxId();
    const tankId = this.tankId();
    
    if (!boxId || !tankId) return;

    this.loading.set(true);
    this.error.set(null);

    // Load box data
    this.boxService.getBoxWithCells(boxId).pipe(
      takeUntil(this.destroy$)
    ).subscribe({
      next: (boxVM) => {
        this.boxVM.set(boxVM);
        this.loading.set(false);
      },
      error: (error) => {
        console.error('Error loading box:', error);
        
        // 🔄 Gestion intelligente des erreurs après suppression
        if (error.status === 404) {
          // Après suppression, la boîte peut temporairement être inaccessible
          // Attendre un peu et réessayer
          console.log('🔄 Boîte temporairement inaccessible (404), retry dans 1 seconde...');
          setTimeout(() => {
            this.loadData();
          }, 1000);
        } else {
          this.error.set('Erreur lors du chargement de la boîte');
          this.loading.set(false);
        }
      }
    });

    // Load tank data for breadcrumbs
    this.tankService.getTankById(tankId).pipe(
      takeUntil(this.destroy$)
    ).subscribe({
      next: (tank) => {
        this.tank.set(tank);
      },
      error: (error) => {
        console.error('Error loading tank:', error);
      }
    });
  }

  private setupPeriodicRefresh(): void {
    const vis$ = this.visibility.isVisible$;
    const tick$ = timer(0, API_CONFIG.polling.boxDetailMs);

    combineLatest([vis$, tick$]).pipe(
      takeUntil(this.destroy$),
      filter(([visible]) => visible)
    ).subscribe(() => {
      const boxId = this.boxId();
      if (boxId) this.refreshBoxData(boxId, false);
    });
  }

  private refreshBoxData(boxId: string, showLoading: boolean = true): void {
    if (showLoading) {
      this.loading.set(true);
    }
    this.error.set(null);

    this.boxService.getBoxWithCells(boxId).pipe(
      takeUntil(this.destroy$)
    ).subscribe({
      next: (boxVM) => {
        this.boxVM.set(boxVM);
        if (showLoading) {
          this.loading.set(false);
        }
      },
      error: (error) => {
        console.error('Error refreshing box data:', error);
        
        // 🔄 Gestion intelligente des erreurs après suppression
        if (error.status === 404) {
          // Après suppression, la boîte peut temporairement être inaccessible
          console.log('🔄 Rafraîchissement: Boîte temporairement inaccessible (404), retry dans 1 seconde...');
          setTimeout(() => {
            this.refreshBoxData(boxId, showLoading);
          }, 1000);
        } else if (showLoading) {
          this.error.set('Erreur lors du rafraîchissement de la boîte');
          this.loading.set(false);
        }
      }
    });
  }


  private loadNavigationInfo(): void {
    const tankId = this.tankId();
    const rackId = this.rackId();
    const boxId = this.boxId();
    
    if (!tankId || !rackId || !boxId) return;

    // Utiliser l'ID de boîte comme slug pour le moment
    // Plus tard on pourra améliorer en cherchant la boîte pour récupérer son vrai nom
    this.hierarchyService.getNavigationInfo(tankId, rackId, boxId).pipe(
      takeUntil(this.destroy$)
    ).subscribe({
      next: (navInfo) => {
        this.navigationInfo.set(navInfo);
      },
      error: (error) => {
        console.error('Error loading navigation info:', error);
        this.navigationInfo.set({
          hasPrev: false,
          hasNext: false,
          prevTarget: null,
          nextTarget: null
        });
      }
    });
  }

  // Get rack info for breadcrumbs
  rack = computed(() => {
    const tank = this.tank();
    const rackId = this.rackId();
    return tank?.racks.find(r => r.id === rackId) || null;
  });

  setFilter(filter: CellStatusString | 'all') {
    this.selectedFilter.set(filter);
  }

  goBack() {
    const tankId = this.tankId();
    const rackId = this.rackId();
    if (tankId && rackId) {
      // Retour à la page des boîtes du rack courant
      this.router.navigate(['/tanks', tankId, 'racks', rackId, 'boites']);
    } else {
      // Fallback page d'accueil
      this.router.navigate(['/']);
    }
  }

  onCellClick(cell: CellView, index: number) {
  // VIEW_CELL required
  if (!this.permissionService.hasPermission('VIEW_CELL')) return;
    if (this.multiSelectMode()) {
      this.toggleCellSelection(cell);
      return;
    }
  // debug supprimé
    const cellDTO: CellDTO = {
      id: cell.id || `${cell.row}-${cell.col}`,
      label: cell.label,
      status: this.convertStringToEnum(cell.status),
      row: cell.row,
      col: cell.col
    };
    if (cell.status === 'empty') {
      if (!this.permissionService.hasPermission('CREATE_CELL')) return; // cannot create
      this.selectedCell.set(cell);
      this.showAddCaseModal.set(true);
    } else if (cell.status === 'full' || cell.status === 'reserved') {
      if (!this.permissionService.hasPermission('UPDATE_CELL')) return; // cannot modify
      this.selectedCell.set(cell);
      this.showCellActionsModal.set(true);
    }
  }

  // Générer le label de la cellule pour la modal
  getCelluleLabel(cell: CellView): string {
    const rackName = this.rack()?.name || 'R?';
    const boxName = this.boxVM()?.name || 'B?';
    return `${rackName}-${boxName}-${cell.label}`;
  }

  // Convertir CellView vers CellDTO pour le modal
  getCellDTO(cell: CellView): CellDTO {
    // Convertir le status string vers l'enum
    let status: CellStatus;
    switch (cell.status) {
      case 'empty':
        status = CellStatus.EMPTY;
        break;
      case 'reserved':
        status = CellStatus.RESERVED;
        break;
      case 'full':
        status = CellStatus.FULL;
        break;
      default:
        status = CellStatus.EMPTY;
    }

    return {
      id: cell.id || this.generateCellId(cell),
      label: cell.label,
      status: status,
      row: cell.row,
      col: cell.col,
      // Transmettre le nom de la cellule
      name: cell.name,
      // Champs réservation si présents pour préremplir le formulaire
      reservedBy: cell.reservedBy,
      reserverName: (cell as any).reserverName,
      plannedThawDate: undefined,
      typeCellulaire: undefined,
      nbCellules: undefined,
      nbEchantillons: undefined,
      motsCles: undefined,
      dateConge: undefined,
      dateExpiration: undefined,
      proprietaire: undefined,
      commentaire: undefined
    };
  }

  // Fermer la modal d'ajout
  closeAddCaseModal(): void {
    this.showAddCaseModal.set(false);
    this.selectedCell.set(null);
  }

  // Fermer la modal d'actions
  closeCellActionsModal(): void {
    this.showCellActionsModal.set(false);
    this.selectedCell.set(null);
  }

  // Gestionnaire de création de case
  onCaseCreated(event: CaseCreatedEvent): void {
  // Maj locale et toast
  this.loadData();
  this.toast.success(`Case "${event.case.identifiant}" ajoutée`);
    this.closeAddCaseModal();
  }

  // Gestionnaires pour les actions sur les cellules pleines
  onCaseModified(modifiedCase: any): void {
  this.loadData();
  this.toast.success('Case modifiée');
    this.closeCellActionsModal();
  }

  onCaseReserved(reservation: any): void {
  this.loadData();
  this.toast.info('Cellule réservée');
    this.closeCellActionsModal();
  }

  onCaseDeleted(caseId: string): void {
  this.loadData();
  this.toast.success('Case supprimée');
    this.closeCellActionsModal();
  }

  onRetry(): void {
    this.loadData();
  }

  // Helper method pour les labels en français
  getStatusLabel(status: CellStatusString | 'all'): string {
    const labels = {
      'empty': 'EMPTY',
      'reserved': 'Réservée', 
      'full': 'Pleine',
      'all': 'Toutes',
      'deleted': 'Supprimée'
    };
    return labels[status];
  }

  getStatusCount(status: CellStatusString): number {
    const counts = this.cellCounts();
  if (status === 'empty') return counts.empty;
  if (status === 'full') return counts.full;
  if (status === 'reserved') return counts.reserved;
  return 0;
  }

  // Méthodes pour les pourcentages
  getStatusPercentage(status: CellStatusString): number {
    const counts = this.cellCounts();
    if (counts.total === 0) return 0;
  const value = status === 'empty' ? counts.empty : status === 'full' ? counts.full : status === 'reserved' ? counts.reserved : 0;
  return Math.round((value / counts.total) * 100);
  }

  getStatusPercentageText(status: CellStatusString): string {
    const percentage = this.getStatusPercentage(status);
    const count = this.getStatusCount(status);
    return `${count} (${percentage}%)`;
  }

  // Génère le gradient CSS pour le donut chart basé sur les données réelles
  getDonutGradient(): string {
    const counts = this.cellCounts();
    if (counts.total === 0) return 'conic-gradient(#e9ecef 0deg 360deg)';
    
    const emptyPct = (counts.empty / counts.total) * 100;
    const reservedPct = (counts.reserved / counts.total) * 100;
    const fullPct = (counts.full / counts.total) * 100;
    
    let currentDeg = 0;
    const segments: string[] = [];
    
    // Segment vide (vert)
    if (emptyPct > 0) {
      const endDeg = currentDeg + (emptyPct * 3.6); // 3.6 deg par %
      segments.push(`#22c55e ${currentDeg}deg ${endDeg}deg`);
      currentDeg = endDeg;
    }
    
    // Segment réservé (orange)
    if (reservedPct > 0) {
      const endDeg = currentDeg + (reservedPct * 3.6);
      segments.push(`#f59e0b ${currentDeg}deg ${endDeg}deg`);
      currentDeg = endDeg;
    }
    
    // Segment plein (rouge)
    if (fullPct > 0) {
      const endDeg = 360;
      segments.push(`#ef4444 ${currentDeg}deg ${endDeg}deg`);
    }
    
    return `conic-gradient(${segments.join(', ')})`;
  }

  // Méthodes pour les données du tableau détaillé
  generateCellId(cell: CellView): string {
    // Utilise l'identifiant saisi par l'utilisateur s'il existe, sinon génère un ID basé sur la boîte et la position
    if (cell.identifiant && cell.identifiant.trim()) {
      return cell.identifiant.trim();
    }
    // Fallback: génère un ID unique basé sur la boîte et la position
    const boxId = this.boxId();
    return `${boxId}-${cell.label}`;
  }

  getCellContent(cell: CellView): string {
    if (cell.status === 'empty') return '-';
    // Retourner le nom de la cellule saisi par l'utilisateur (champ name de la base), ou un tiret si non défini
    const n = (cell.name ?? '').toString().trim();
    return n ? n : '—';
  }

  getCellType(cell: CellView): string {
    if (cell.status === 'empty') return '-';
    return cell.typeCellulaire || '—';
  }

  getCellCount(cell: CellView): string {
    if (cell.status === 'empty') return '-';
    return cell.nbCellules != null ? String(cell.nbCellules) : '—';
  }

  getSampleCount(cell: CellView): string {
    if (cell.status === 'empty') return '-';
    return cell.nbEchantillons != null ? String(cell.nbEchantillons) : '—';
  }

  getKeywords(cell: CellView): string {
    if (cell.status === 'empty') return '-';
    return cell.motsCles && cell.motsCles.length ? cell.motsCles.join(', ') : '—';
  }

  // Short display for keywords: first 5 characters followed by "...." when longer
  getKeywordsShort(cell: CellView): string {
    const full = this.getKeywords(cell);
    if (full === '—' || full === '-') return full;
    const s = (full || '').trim();
    if (s.length <= 5) return s;
    return s.slice(0, 5) + '....';
  }

  getFreezingDate(cell: CellView): string {
    if (cell.status === 'empty') return '-';
  if (!cell.dateConge) return '—';
  // Supprimer l'heure si présente (format ISO ou avec espace)
  const d = cell.dateConge.includes('T') ? cell.dateConge.split('T')[0] : cell.dateConge.split(' ')[0];
  return d || '—';
  }

  getExpirationDate(cell: CellView): string {
    if (cell.status === 'empty') return '-';
  if (!cell.dateExpiration) return '—';
  const d = cell.dateExpiration.includes('T') ? cell.dateExpiration.split('T')[0] : cell.dateExpiration.split(' ')[0];
  return d || '—';
  }

  getOwner(cell: CellView): string {
    if (cell.status === 'empty') return '-';
    return cell.proprietaire || '—';
  }

  getReserver(cell: CellView): string {
  if (cell.status !== 'reserved') return '-';
  // Afficher uniquement le nom saisi (reservedBy). Si absent après refresh, on laisse un tiret long.
  return cell.reserverName || '—';
  }

  getReservedBy(cell: CellView): string {
    if (cell.status !== 'reserved') return '-';
    return cell.reservedBy || '—';
  }

  // ========== MÉTHODES DE NAVIGATION ==========

  /**
   * Navigation vers la boîte précédente
   */
  navigateToPrevious(): void {
    const navInfo = this.navigationInfo();
    if (!navInfo?.hasPrev || !navInfo.prevTarget) return;

    const target = navInfo.prevTarget;
    // Utiliser l'ID de boîte au lieu du slug pour la navigation
    this.router.navigate(['/tanks', target.tankId, 'racks', target.rackId, 'boxes', target.boxSlug]);
  }

  /**
   * Navigation vers la boîte suivante
   */
  navigateToNext(): void {
    const navInfo = this.navigationInfo();
    if (!navInfo?.hasNext || !navInfo.nextTarget) return;

    const target = navInfo.nextTarget;
    // Utiliser l'ID de boîte au lieu du slug pour la navigation
    this.router.navigate(['/tanks', target.tankId, 'racks', target.rackId, 'boxes', target.boxSlug]);
  }

  /**
   * Gestionnaire de navigation par clavier
   */
  @HostListener('document:keydown', ['$event'])
  onKeyboardNavigation(event: KeyboardEvent): void {
    // Ignore si une modal est ouverte
    if (this.showAddCaseModal() || this.showCellActionsModal()) {
      return;
    }

    // Ignore si on est dans un champ de saisie
    const target = event.target as HTMLElement;
    if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) {
      return;
    }

    switch (event.key) {
      case 'ArrowLeft':
        event.preventDefault();
        this.navigateToPrevious();
        break;
      case 'ArrowRight':
        event.preventDefault();
        this.navigateToNext();
        break;
    }
  }

  /**
   * Vérifie si la navigation précédente est possible
   */
  canNavigatePrevious(): boolean {
    return this.navigationInfo()?.hasPrev ?? false;
  }

  /**
   * Vérifie si la navigation suivante est possible
   */
  canNavigateNext(): boolean {
    return this.navigationInfo()?.hasNext ?? false;
  }

  // Breadcrumb navigation
  navigateToTank(): void {
    const tankId = this.tankId();
    if (tankId) {
  // Aller à la page du tank (nouvelle route /tanks/:tankId)
  this.router.navigate(['/tanks', tankId]).catch(()=>{});
    } else {
      this.router.navigate(['/']).catch(()=>{});
    }
  }

  navigateToRack(): void {
    const tankId = this.tankId();
    const rackId = this.rackId();
    if (tankId && rackId) {
      this.router.navigate(['/tanks', tankId, 'racks', rackId, 'boites']).catch(()=>{});
    }
  }

  // ===== EXPORT CSV =====
  exportCsv(): void {
    const id = this.boxId();
    if (!id) { return; }
    this.boxApi.exportCellsCsv(id).pipe(takeUntil(this.destroy$)).subscribe({
      next: (blob) => {
  // Utiliser le chemin complet Tank/Rack/Boîte demandé
  const tankName = this.tank()?.name || 'tank';
  const rackName = this.rack()?.name || 'rack';
  const boxName = this.boxVM()?.name || `box-${id}`;
  const fullPath = `${tankName}/${rackName}/${boxName}`; // affichage logique
  // Sanitize for Windows filename (remplacer / et caractères spéciaux)
  const safeBase = `${tankName}_${rackName}_${boxName}`.replace(/[^A-Za-z0-9._-]+/g,'_');
  const fileName = `${safeBase}-cells.csv`;
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.URL.revokeObjectURL(url);
      },
      error: (err) => {
  console.error('Erreur export CSV', err);
  this.toast.error('Échec export CSV');
      }
    });
  }

  // Export Excel (client) for empty/full/all
  exportExcel(kind: 'empty'|'full'|'all') {
    this.exportMenu = false;
    const vm = this.boxVM();
    if(!vm){ return; }
    let cells: CellView[];
    if (kind === 'all') {
      cells = vm.grid;
    } else if (kind === 'full') {
      // Inclure cellules pleines ET réservées
      cells = vm.grid.filter(c => c.status === 'full' || c.status === 'reserved');
    } else { // 'empty'
      cells = vm.grid.filter(c => c.status === 'empty');
    }
    if(!cells.length){ 
      if (kind === 'all') {
        this.toast.info('Aucune cellule dans cette boîte');
      } else {
        this.toast.info('Aucune cellule '+(kind==='empty'?'vide':'pleine'));
      }
      return; 
    }

    // Prepare data for Excel export
    let data: any[];
    if (kind === 'empty') {
      // Template vide: une ligne par position, tout vide à remplir par l'utilisateur
      data = cells.map(c => ({
        'Identifiant': '',
        'Position': c.label,
        'Nom cellule': '',
        'Statut': '',
        'Type cellulaire': '',
        'Nombre de cellules (10^6)': '',
        'Nb échantillons': '',
        'Mots clés': '',
        'Date congélation': '',
        'Date expiration': '',
        'Propriétaire': '',
        'Réservée par': '',
        'Réservée pour': '',
        'Utilisateur': '',
        'Commentaire': ''
      }));
    } else if (kind === 'full') {
      // Export des cellules pleines: ajouter le nom de la cellule
      data = cells.map(c => ({
        'Identifiant': this.generateCellId(c as any),
        'Position': c.label,
        'Nom cellule': c.name || '',
        'Statut': this.getStatusLabel(c.status),
        'Type cellulaire': c.typeCellulaire || '',
        'Nombre de cellules (10^6)': c.nbCellules ?? '',
        'Nb échantillons': c.nbEchantillons ?? '',
        'Mots clés': (c.motsCles || []).join('|'),
        'Date congélation': c.dateConge || '',
        'Date expiration': c.dateExpiration || '',
        'Propriétaire': c.proprietaire || '',
        'Réservée par': c.reservedBy || '',
        'Réservée pour': (c as any).reserverName || '',
        'Utilisateur': (c as any).createBy || '',
        'Commentaire': (c as any).commentaire || ''
      }));
    } else { // kind === 'all'
      data = cells.map(c => ({
        'Identifiant': this.generateCellId(c as any),
        'Position': c.label,
        'Nom cellule': c.name || '',
        'Statut': this.getStatusLabel(c.status),
        'Type cellulaire': c.typeCellulaire || '',
        'Nombre de cellules (10^6)': c.nbCellules ?? '',
        'Nb échantillons': c.nbEchantillons ?? '',
        'Mots clés': (c.motsCles || []).join('|'),
        'Date congélation': c.dateConge || '',
        'Date expiration': c.dateExpiration || '',
        'Propriétaire': c.proprietaire || '',
        'Réservée par': c.reservedBy || '',
        'Réservée pour': (c as any).reserverName || '',
        'Utilisateur': (c as any).createBy || '',
        'Commentaire': (c as any).commentaire || ''
      }));
    }

    // Create workbook and worksheet
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(data);

    // Auto-size columns
    const colWidths = Object.keys(data[0] || {}).map(key => ({
      wch: Math.max(key.length, 15) // Minimum width of 15 characters
    }));
    ws['!cols'] = colWidths;

    // Add worksheet to workbook
    let sheetName = '';
    if (kind === 'empty') sheetName = 'Template vide';
    else if (kind === 'full') sheetName = 'Cellules pleines';
    else if (kind === 'all') sheetName = 'Toutes les cellules';
    
    XLSX.utils.book_append_sheet(wb, ws, sheetName);

    // Generate filename
  const tankName = this.tank()?.name || 'tank';
  const rackName = this.rack()?.name || 'rack';
  const boxName = vm.name || 'box';
  const fullPath = `${tankName}/${rackName}/${boxName}`; // pour affichage éventuel
  const safeBase = `${tankName}_${rackName}_${boxName}`.replace(/[^A-Za-z0-9._-]+/g,'_');
  let filename = '';
  if (kind === 'empty') filename = `${safeBase}_template.xlsx`;
  else if (kind === 'full') filename = `${safeBase}_cellules.xlsx`;
  else if (kind === 'all') filename = `${safeBase}_toutes.xlsx`;

    // Save file
    XLSX.writeFile(wb, filename);
  }

  // ====== IMPORT EXCEL ======
  /**
   * Import cells from Excel file using backend API
   */
  async onImportFile(evt: Event) {
    const input = evt.target as HTMLInputElement;
    if (!input.files || !input.files.length) return;
    
    const file = input.files[0];
    const boxId = this.boxId();
    
    if (!boxId) {
      this.toast.error('Aucune boîte sélectionnée');
      return;
    }

    this.importing.set(true);
    
    try {
      const response = await this.cellApiService.importFromExcel(file, parseInt(boxId)).toPromise();
      
      if (response) {
        const { successCount, errorCount, totalRows, errors, message } = response;
        
        if (successCount > 0) {
          let successMessage = `${successCount} cellules importées avec succès`;
          if (errorCount > 0) {
            successMessage += ` (${errorCount} erreurs)`;
          }
          this.toast.success(successMessage);
          
          // Recharger les données après import réussi
          setTimeout(() => this.loadData(), 400);
          
          // Déclencher le rafraîchissement automatique des cellules
          this.autoRefresh.triggerCellRefresh('create');
        } else {
          this.toast.info(`Aucune cellule importée. ${errorCount} erreurs sur ${totalRows} lignes.`);
        }
        
        // Afficher les erreurs détaillées si présentes
        if (errors && errors.length > 0) {
          console.warn('Erreurs d\'import:', errors);
          // Optionnel: afficher les premières erreurs à l'utilisateur
          if (errors.length <= 3) {
            errors.forEach(error => this.toast.error(error, 8000));
          } else {
            this.toast.error(`${errors.length} erreurs détectées. Consultez la console pour plus de détails.`, 8000);
          }
        }
        
        // Afficher le message du backend si présent
        if (message && message !== '') {
          console.info('Message du serveur:', message);
        }
      }
    } catch (err: any) {
      console.error('Erreur import Excel:', err);
      const errorMessage = err?.error?.message || err?.message || 'Erreur inconnue lors de l\'import';
      this.toast.error(`Import échoué: ${errorMessage}`);
    } finally {
      this.importing.set(false);
      if (input) input.value = '';
    }
  }

  // ======== MULTI-SELECTION ========
  toggleMultiSelectMode(): void {
    const activate = !this.multiSelectMode();
    this.multiSelectMode.set(activate);
    if (!activate) {
      this.clearSelection();
    }
  }

  isCellSelected(cell: CellView): boolean {
    return this.selectedCellLabels().has(cell.label);
  }

  toggleCellSelection(cell: CellView): void {
    if (cell.status !== 'empty') return; // on ne sélectionne que les vides pour remplissage
    const current = new Set(this.selectedCellLabels());
    if (current.has(cell.label)) current.delete(cell.label); else current.add(cell.label);
    this.selectedCellLabels.set(current);
  }

  clearSelection(): void {
    this.selectedCellLabels.set(new Set());
  }

  openBulkAddModal(): void {
    if (this.selectedCellLabels().size === 0) return;
    this.showBulkAddModal.set(true);
  }

  closeBulkAddModal(): void {
    this.showBulkAddModal.set(false);
  }

  onBulkCasesCreated(createdCount: number): void {
    this.closeBulkAddModal();
    this.toggleMultiSelectMode();
    this.loadData();
    
    // Déclencher le rafraîchissement automatique des cellules
    this.autoRefresh.triggerCellRefresh('create');
    
    this.toast.success(`${createdCount} cellules remplies`);
  }

  // Helper for template conversion of Set -> array
  selectedPositionsArray(): string[] {
    return Array.from(this.selectedCellLabels());
  }
}