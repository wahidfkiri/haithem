import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, takeUntil, combineLatest, map, startWith, switchMap, tap, timer, forkJoin, of } from 'rxjs';
import { filter } from 'rxjs/operators';
import { IntegratedRackService, IntegratedBox, IntegratedRackInfo } from '../../domain/integrated-rack.service';
import { VisibilityService } from '../../core/services/visibility.service';
import { API_CONFIG } from '../../core/api/api.config';
import { BoxCardComponent } from './box-card.component';
import { RackHeaderBarComponent } from './rack-header-bar.component';
import { AddBoxModalComponent, BoxCreatedEvent } from './add-box-modal.component';
import { AutoRefreshService } from '../../core/services/auto-refresh.service';
import { CellApiService } from '../../core/services/cell-api.service';
import { PermissionService } from '../../core/services/permission.service';

@Component({
  selector: 'app-rack-detail',
  standalone: true,
  imports: [CommonModule, BoxCardComponent, RackHeaderBarComponent, AddBoxModalComponent],
  template: `
    <div class="rack-detail-page">
      <!-- Breadcrumb -->
      <nav class="breadcrumb" aria-label="Navigation">
        <a (click)="navigateHome()" class="breadcrumb-link">Accueil</a>
        <span class="breadcrumb-separator">></span>
        <a (click)="navigateHome()" class="breadcrumb-link">{{ rackInfo?.name || 'Rack' }}</a>
        <span class="breadcrumb-separator">></span>
        <a (click)="navigateBoites()" class="breadcrumb-link">Boîtes</a>
      </nav>

      <!-- Bouton retour -->
      <button class="back-button" (click)="goBack()" aria-label="Retour aux racks">
        <svg viewBox="0 0 20 20" fill="currentColor" class="back-icon">
          <path fill-rule="evenodd" d="M9.707 16.707a1 1 0 01-1.414 0l-6-6a1 1 0 010-1.414l6-6a1 1 0 011.414 1.414L5.414 9H17a1 1 0 110 2H5.414l4.293 4.293a1 1 0 010 1.414z" clip-rule="evenodd" />
        </svg>
        Retour aux tanks
      </button>

      <!-- Header avec titre et contrôles -->
      <app-rack-header-bar
        [rackName]="rackInfo?.name || ''"
        [totalBoxes]="rackInfo?.totalBoxes || 0"
  [canCreateBox]="canCreateBox"
        (searchChange)="onSearchChange($event)"
        (filterChange)="onFilterChange($event)"
        (sortChange)="onSortChange($event)"
  (addBoxClick)="openAddBoxModal()">
      </app-rack-header-bar>

      <!-- Loading state -->
      <div *ngIf="loading" class="loading-state">
        <div class="loading-spinner"></div>
        <p>Chargement des boîtes...</p>
      </div>

      <!-- Error state -->
      <div *ngIf="error" class="error-state">
        <p>Erreur lors du chargement des boîtes.</p>
        <button class="retry-button" (click)="loadData()">Réessayer</button>
      </div>

      <!-- Empty state -->
      <div *ngIf="!loading && !error && filteredBoxes.length === 0 && boxes.length === 0" class="empty-state">
        <h3>Aucune boîte dans ce rack</h3>
        <p>Ce rack ne contient pas encore de boîtes.</p>
        <button class="back-button" (click)="goBack()">Retour aux racks</button>
      </div>

      <!-- No results state -->
      <div *ngIf="!loading && !error && filteredBoxes.length === 0 && boxes.length > 0" class="no-results-state">
        <h3>Aucun résultat</h3>
        <p>Aucune boîte ne correspond à vos critères de recherche.</p>
      </div>

      <!-- Grille des boîtes -->
      <div *ngIf="!loading && !error && filteredBoxes.length > 0" class="boxes-grid">
        <app-box-card
          *ngFor="let box of paginatedBoxes; trackBy: trackByBoxId"
          [box]="box"
          [tankId]="tankId"
          [rackId]="rackId"
          [attr.data-highlight]="box.id === highlightedBoxId"
          (deleteBox)="onDeleteBox($event)">
        </app-box-card>
      </div>

      <!-- Pagination (si plus de 20 boîtes) -->
      <div *ngIf="totalPages > 1" class="pagination">
        <button 
          class="pagination-button"
          [disabled]="currentPage === 1"
          (click)="goToPage(currentPage - 1)">
          Précédent
        </button>
        
        <span class="pagination-info">
          Page {{ currentPage }} sur {{ totalPages }}
        </span>
        
        <button 
          class="pagination-button"
          [disabled]="currentPage === totalPages"
          (click)="goToPage(currentPage + 1)">
          Suivant
        </button>
      </div>

      <!-- Modal d'ajout de boîte -->
      <app-add-box-modal
        *ngIf="showAddBoxModal && canCreateBox"
        [rackId]="rackId"
        (close)="closeAddBoxModal()"
        (boxCreated)="onBoxCreated($event)">
      </app-add-box-modal>

    </div>
  `,
  styleUrls: ['./rack-detail.component.scss']
})
export class RackDetailComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();
  
  tankId!: string;
  rackId!: string;
  rackInfo: IntegratedRackInfo | null = null;
  boxes: IntegratedBox[] = [];
  filteredBoxes: IntegratedBox[] = [];
  paginatedBoxes: IntegratedBox[] = [];
  
  loading = true;
  error = false;
  
  // Filtres et tri
  searchTerm = '';
  activeFilters = ['all'];
  sortBy = 'name-asc';
  
  // Pagination
  currentPage = 1;
  itemsPerPage = 20;
  totalPages = 1;

  // Modal d'ajout de boîte
  showAddBoxModal = false;
  highlightedBoxId = '';

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private rackService: IntegratedRackService,
    private visibility: VisibilityService,
    private autoRefresh: AutoRefreshService,
  private cellApi: CellApiService,
  private permissionService: PermissionService
  ) {}

  ngOnInit(): void {
    // 🔁 Réagir aux changements de paramètres d'URL (initial + suivants)
    this.route.paramMap
      .pipe(takeUntil(this.destroy$))
      .subscribe(params => {
        const newTankId = params.get('tankId') || '';
        const newRackId = params.get('rackId') || '';
  
        const changed = newTankId !== this.tankId || newRackId !== this.rackId;
  
        this.tankId = newTankId;
        this.rackId = newRackId;
  
        console.log('🔁 Route params changed → tankId:', this.tankId, 'rackId:', this.rackId);
  
        if (!this.tankId || !this.rackId) {
          this.error = true;
          this.loading = false;
          return;
        }
  
        if (changed) {
          // reset pagination/filters si besoin
          this.currentPage = 1;
          this.loadData();
        }
      });
  
    // 🔄 Rafraîchissements déclenchés ailleurs dans l'app (création/suppression, etc.)
    this.autoRefresh.refresh$
      .pipe(
        takeUntil(this.destroy$),
        filter(event => event.type === 'box' || event.type === 'cell')
      )
      .subscribe(event => {
        console.log('🔄 Rack-detail: refresh event:', event);
        this.loadData();
      });
  
    // 🕒 (optionnel) polling quand l’onglet est visible
    this.setupPeriodicRefresh();
  }
  

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  loadData(): void {
    this.loading = true;
    this.error = false;

    // Charger rack info + boîtes avec statistiques complètes immédiatement
    combineLatest([
      this.rackService.getRackInfo(this.rackId),
      this.rackService.getBoxes(this.rackId)
    ]).pipe(
      takeUntil(this.destroy$)
    ).subscribe({
      next: ([rackInfo, boxes]) => {
        this.rackInfo = rackInfo;
        this.boxes = boxes;
        this.applyFiltersAndSort();
        this.loading = false;
        // Les counts sont déjà chargés (getBoxes) -> pas de lazy load initial nécessaire
      },
      error: () => {
        this.error = true;
        this.loading = false;
      }
    });
  }

  private setupPeriodicRefresh(): void {
    const vis$ = this.visibility.isVisible$;
    const tick$ = timer(0, API_CONFIG.polling.rackDetailMs);

    combineLatest([vis$, tick$]).pipe(
      takeUntil(this.destroy$),
      filter(([visible]) => visible),
      // Refresh counts only for current page boxes
      switchMap(() => {
        const currentIds = this.paginatedBoxes.map(b => b.id);
        if (!currentIds.length) return of(null);
        return forkJoin(currentIds.map(id => this.rackService.getBoxCounts(id).pipe(map(stats => ({ id, stats })))));
      })
    ).subscribe({
      next: (updates) => {
        if (!updates) return;
        // Apply new counts
        const byId = new Map(updates.map(u => [u.id, u.stats]));
        this.boxes = this.boxes.map(b => byId.has(b.id) ? {
          ...b,
          counts: {
            vides: byId.get(b.id)!.empty,
            reserves: byId.get(b.id)!.reserved,
            pleins: byId.get(b.id)!.full
          },
          lastUpdate: new Date().toISOString()
        } : b);
        this.applyFiltersAndSort();
      },
      error: (e) => console.warn('Polling rack-detail counts error:', e)
    });
  }


  onSearchChange(searchTerm: string): void {
    this.searchTerm = searchTerm;
    this.currentPage = 1;
    this.applyFiltersAndSort();
  }

  onFilterChange(filters: string[]): void {
    this.activeFilters = filters;
    this.currentPage = 1;
    this.applyFiltersAndSort();
  }

  onSortChange(sortBy: string): void {
    this.sortBy = sortBy;
    this.applyFiltersAndSort();
  }

  private applyFiltersAndSort(): void {
    let filtered = [...this.boxes];

    // Recherche textuelle
    if (this.searchTerm.trim()) {
      const term = this.searchTerm.toLowerCase();
      filtered = filtered.filter(box => 
        box.name.toLowerCase().includes(term) ||
        box.id.toLowerCase().includes(term) ||
        (box.keywords && box.keywords.some(keyword => keyword.toLowerCase().includes(term)))
      );
    }

    // Filtres par type
    if (!this.activeFilters.includes('all')) {
      filtered = filtered.filter(box => {
  const total = box.counts.vides + box.counts.reserves + box.counts.pleins || 0;
  // Nouvelle classification:
  //  - 0 vides  => pleine
  //  - total vides (toutes vides) => vide
  //  - sinon (1..total-1 vides) => semi pleine
  const isVide = total > 0 && box.counts.vides === total;
  const isPleine = total > 0 && box.counts.vides === 0;
  const isSemi = total > 0 && box.counts.vides > 0 && box.counts.vides < total;

  if (this.activeFilters.includes('vides') && isVide) return true;
  if (this.activeFilters.includes('semi') && isSemi) return true;
  if (this.activeFilters.includes('pleines') && isPleine) return true;
  return false;
      });
    }

    // Tri
    filtered.sort((a, b) => {
      switch (this.sortBy) {
        case 'name-asc':
          return a.name.localeCompare(b.name);
        case 'name-desc':
          return b.name.localeCompare(a.name);
        case 'lastUpdate':
          return new Date(b.lastUpdate || 0).getTime() - new Date(a.lastUpdate || 0).getTime();
        case 'vides-desc':
          return b.counts.vides - a.counts.vides;
        case 'pleins-desc':
          return b.counts.pleins - a.counts.pleins;
        default:
          return 0;
      }
    });

    this.filteredBoxes = filtered;
    this.updatePagination();
  }

  private updatePagination(): void {
    this.totalPages = Math.ceil(this.filteredBoxes.length / this.itemsPerPage);
    this.currentPage = Math.min(this.currentPage, this.totalPages || 1);
    
    const startIndex = (this.currentPage - 1) * this.itemsPerPage;
    const endIndex = startIndex + this.itemsPerPage;
    this.paginatedBoxes = this.filteredBoxes.slice(startIndex, endIndex);
  }

  goToPage(page: number): void {
    if (page >= 1 && page <= this.totalPages) {
      this.currentPage = page;
      this.updatePagination();
    }
  }

  // (lazyLoadCurrentPageCounts supprimé car les stats sont chargées directement)

  trackByBoxId(index: number, box: IntegratedBox): string {
    return box.id;
  }

  goBack(): void {
    this.router.navigate(['/tanks-board']);
  }

  navigateHome(){
    this.router.navigate(['/tanks-board']);
  }
  navigateBoites(){
    // On est déjà sur la page des boîtes; simple rafraîchissement logique
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // Gestion du modal d'ajout de boîte
  openAddBoxModal(): void {
  if (!this.canCreateBox) return;
  this.showAddBoxModal = true;
  }

  closeAddBoxModal(): void {
    this.showAddBoxModal = false;
  }

  onBoxCreated(event: BoxCreatedEvent): void {
    // Fermer le modal immédiatement
    this.closeAddBoxModal();
    
    // Highlight la nouvelle boîte
    if (event.shouldHighlight) {
      this.highlightedBoxId = event.box.id;
      setTimeout(() => {
        this.highlightedBoxId = '';
      }, 3000);
    }
    
    console.log('🔄 Rack-detail: Rechargement après création de boîte avec cache refresh');
    
    // 🔄 IMPORTANT: Vider le cache des cellules pour forcer le rechargement
    this.cellApi.clearCaches();
    console.log('🗑️ Cache des cellules vidé pour forcer le rechargement');
    
    // 🔄 Logique de retry pour s'assurer que les cellules sont créées
    this.loadDataWithRetry(event.box.id, 0);
    
    // Déclencher le rafraîchissement automatique
    this.autoRefresh.triggerBoxRefresh('create', event.box.id);
    
    console.log('Boîte créée avec succès:', event.box.name);
  }

  private loadDataWithRetry(newBoxId: string, attempt: number): void {
    const maxAttempts = 5; // Maximum 5 tentatives
    const delay = 1000; // 1 seconde entre chaque tentative
    
    console.log(`🔄 Tentative ${attempt + 1}/${maxAttempts} de chargement des données`);
    
    this.loadData();
    
    // Vérifier si la nouvelle boîte a des cellules après un délai
    setTimeout(() => {
      const newBox = this.boxes.find(box => box.id === newBoxId);
      const hasCells = newBox && (newBox.counts.vides > 0 || newBox.counts.reserves > 0 || newBox.counts.pleins > 0);
      
      if (!hasCells && attempt < maxAttempts - 1) {
        console.log(`⚠️ Boîte ${newBoxId} n'a pas encore de cellules, retry dans ${delay}ms...`);
        setTimeout(() => {
          this.loadDataWithRetry(newBoxId, attempt + 1);
        }, delay);
      } else if (hasCells) {
        console.log(`✅ Boîte ${newBoxId} chargée avec succès avec ${newBox?.counts.vides || 0} cellules vides`);
      } else {
        console.log(`❌ Échec du chargement des cellules pour la boîte ${newBoxId} après ${maxAttempts} tentatives`);
      }
    }, 500);
  }

  // Gestion de la suppression de boîte
  onDeleteBox(boxId: string): void {
  if (!this.canDeleteBox) return;
    console.log('Suppression de la boîte:', boxId);
    
    // Appel API pour supprimer la boîte
    this.rackService.deleteBox(boxId).pipe(
      takeUntil(this.destroy$)
    ).subscribe({
      next: () => {
        // Supprimer la boîte de la liste locale après confirmation de l'API
        this.boxes = this.boxes.filter(box => box.id !== boxId);
        
        // Mettre à jour les totaux
        if (this.rackInfo) {
          this.rackInfo.totalBoxes = this.boxes.length;
        }
        
        // Réappliquer les filtres et le tri
        this.applyFiltersAndSort();
        
        // Message de confirmation
        console.log('Boîte supprimée avec succès');
        
        // Déclencher le rafraîchissement automatique
        this.autoRefresh.triggerBoxRefresh('delete', boxId);
        
        // Optionnel : Afficher un toast de confirmation
        // this.toast.show('Boîte supprimée avec succès', 'success');
      },
      error: (error) => {
        console.error('Erreur lors de la suppression de la boîte:', error);
        
        // Gestion des erreurs spécifiques
        let errorMessage = 'Erreur lors de la suppression de la boîte';
        
        if (error.status === 404) {
          errorMessage = 'Boîte non trouvée. Elle a peut-être déjà été supprimée.';
        } else if (error.status === 403) {
          errorMessage = 'Vous n\'avez pas les permissions pour supprimer cette boîte.';
        } else if (error.status === 409) {
          errorMessage = 'Impossible de supprimer la boîte car elle contient des données importantes.';
        } else if (error.status === 500) {
          errorMessage = 'Erreur serveur lors de la suppression de la boîte.';
        }
        
        // Optionnel : Afficher un toast d'erreur
        // this.toast.show(errorMessage, 'error');
        
        console.error(errorMessage);
      }
    });
  }

  // ===== Permission Getters =====
  get canCreateBox(): boolean { return this.permissionService.hasPermission('CREATE_BOX'); }
  get canDeleteBox(): boolean { return this.permissionService.hasPermission('DELETE_BOX'); }
}
