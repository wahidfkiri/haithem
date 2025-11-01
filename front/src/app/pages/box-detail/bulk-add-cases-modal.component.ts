import { Component, Input, Output, EventEmitter, OnInit, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Subject, forkJoin, of, switchMap, takeUntil } from 'rxjs';
import { map } from 'rxjs/operators';
import { IntegratedBoxService } from '../../domain/integrated-box.service';
import { CellTypeApiService } from '../../core/services/cell-type-api.service';
import { CellTypeResponse } from '../../core/models/api.models';
import { ToastService } from '../../shared/notify/toast.service';
import { AutoRefreshService } from '../../core/services/auto-refresh.service';

@Component({
  selector: 'app-bulk-add-cases-modal',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <div class="modal-backdrop" (click)="onBackdropClick()">
      <div class="modal-content" (click)="$event.stopPropagation()">
        <div class="modal-header">
          <h2 class="modal-title">Remplissage multiple ({{ selectedPositions.length }} cellules)</h2>
          <p class="modal-subtitle">Deux modes: identifiants distincts (préfixe + index) ou identifiant partagé.</p>
          <button class="close-button" (click)="closeModal()" aria-label="Fermer">✕</button>
        </div>
        <form [formGroup]="bulkForm" (ngSubmit)="onSubmit()" class="modal-form">
          <div class="form-grid">
            <div class="form-field full mode-toggle">
              <label>Mode d'identifiant</label>
              <div class="radio-row">
                <label><input type="radio" formControlName="mode" value="prefix" /> Préfixe + index</label>
                <label><input type="radio" formControlName="mode" value="shared" /> Identifiant partagé</label>
              </div>

            </div>
            <div class="form-field">
              <ng-container *ngIf="bulkForm.value.mode==='prefix'; else sharedTpl">
                <label>Identifiant (préfixe) <span class="required">*</span></label>
                <input type="text" formControlName="identifiantPrefix" class="form-input" placeholder="PREFIX" maxlength="32" />
                <div class="helper-text">Générés: PREFIX-1 ... PREFIX-N</div>
              </ng-container>
              <ng-template #sharedTpl>
                <label>Identifiant partagé <span class="required">*</span></label>
                <input type="text" formControlName="sharedIdentifiant" class="form-input" placeholder="IDENT" maxlength="64" />
                <div class="helper-text">Le même identifiant pour toutes les cellules (API optimisée)</div>
              </ng-template>
            </div>
            <div class="form-field">
              <label>Type cellulaire <span class="required">*</span></label>
              <input type="text" formControlName="typeCellulaire" class="form-input" [class.error]="isFieldInvalid('typeCellulaire')" list="bulkTypeOptions" placeholder="Saisir ou choisir" />
              <datalist id="bulkTypeOptions">
                @for (cellType of cellTypes; track cellType.cellTypeId) { <option [value]="cellType.name"></option> }
              </datalist>
              <div *ngIf="isFieldInvalid('typeCellulaire')" class="error-message" role="alert">
                Type cellulaire requis
              </div>
            </div>
            <div class="form-field">
              <label>Cellule</label>
              <input type="text" formControlName="celluleLabel" class="form-input" placeholder="Nom commun (ex: Série A)" maxlength="100" />
            </div>
            <div class="form-field">
                        <div class="form-field">
              <label>Nombre de cellules (10<sup>6</sup>)</label>
              <input type="number" formControlName="nbCellules" class="form-input" min="0" step="0.01" />
            </div>
            <div class="form-field">
              <label>Nombre d'échantillons / patient</label>
              <input type="number" formControlName="nbEchantillons" class="form-input" min="0" step="0.01" />
            </div>
              <label>Propriétaire </label>
              <input type="text" formControlName="proprietaire" class="form-input" placeholder="Nom" />
            </div>
            <div class="form-field">
              <label>Date congélation  </label>
              <input type="date" formControlName="dateConge" class="form-input" />
            </div>
            <div class="form-field">
              <label>Date expiration </label>
              <input type="date" formControlName="dateExpiration" class="form-input" />
            </div>
            <div class="form-field full">
              <label>Mots clés</label>
              <input type="text" formControlName="motsCles" class="form-input" placeholder="kw1, kw2" />
            </div>
            <div class="form-field full">
              <label>Commentaire</label>
              <textarea rows="2" formControlName="commentaire" class="form-input" maxlength="500"></textarea>
            </div>
          </div>
          <div class="modal-actions">
            <button type="button" class="button-secondary" (click)="closeModal()" [disabled]="isLoading">Annuler</button>
            <button type="submit" class="button-primary" [disabled]="bulkForm.invalid || isLoading">
              <span *ngIf="isLoading" class="loading-spinner"></span>
              {{ isLoading ? 'Traitement...' : 'Remplir' }}
            </button>
          </div>
        </form>
        <div *ngIf="error" class="error-toast">{{ error }}</div>
      </div>
    </div>
  `,
  styleUrls: ['../rack-detail/add-box-modal.component.scss']
})
export class BulkAddCasesModalComponent implements OnInit, OnDestroy {
  @Input() boxId = '';
  @Input() selectedPositions: string[] = [];
  @Output() close = new EventEmitter<void>();
  @Output() bulkCreated = new EventEmitter<number>();

  bulkForm!: FormGroup;
  isLoading = false;
  error = '';
  cellTypes: CellTypeResponse[] = [];
  private destroy$ = new Subject<void>();

  private fb = inject(FormBuilder);
  private boxService = inject(IntegratedBoxService);
  private cellTypeService = inject(CellTypeApiService);
  private toast = inject(ToastService);
  private autoRefreshService = inject(AutoRefreshService);

  ngOnInit(): void {
    this.bulkForm = this.fb.group({
  mode: ['prefix'],
      identifiantPrefix: ['', [Validators.required, Validators.maxLength(32)]],
  sharedIdentifiant: ['', [Validators.maxLength(64)]],
      typeCellulaire: ['', [Validators.required]],
  nbCellules: [null, [Validators.min(0)]],
  nbEchantillons: [null, [Validators.min(0)]],
  celluleLabel: ['', [Validators.maxLength(100)]],
      proprietaire: [''],
      dateConge: [''],
      dateExpiration: [''],
      motsCles: [''],
      commentaire: ['']
    });

    // Appliquer dynamiquement les validateurs selon le mode sélectionné
    this.updateIdentifierValidators(this.bulkForm.get('mode')!.value);
    this.bulkForm.get('mode')!.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(mode => this.updateIdentifierValidators(mode));
    this.cellTypeService.getAll().pipe(
      map(list => {
        const seen = new Set<string>();
        return list.filter(t => {
          const key = (t.name||'').trim().toLowerCase();
          if (!key) return false;
          if (seen.has(key)) return false;
          seen.add(key); return true;
        }).sort((a,b)=>a.name.localeCompare(b.name,'fr',{sensitivity:'base'}));
      }),
      takeUntil(this.destroy$)
    ).subscribe({ next: t => this.cellTypes = t });
  }

  ngOnDestroy(): void { this.destroy$.next(); this.destroy$.complete(); }

  onSubmit(): void {
    if (this.bulkForm.invalid || this.isLoading || this.selectedPositions.length === 0) return;
    const v = this.bulkForm.value;
    const motsClesArr = v.motsCles ? v.motsCles.split(',').map((s:string)=>s.trim()).filter(Boolean) : [];
    const nbCellules = (v.nbCellules === null || v.nbCellules === undefined || v.nbCellules === '') ? undefined : Number(v.nbCellules);
    const nbEchantillons = (v.nbEchantillons === null || v.nbEchantillons === undefined || v.nbEchantillons === '') ? undefined : Number(v.nbEchantillons);
    const baseDetail = {
      motCle: motsClesArr.join(', '),
      dateFrozen: v.dateConge ,
      expiryDate: v.dateExpiration,
      identifiant: '',
      nombreCell: nbCellules,
  nbEchantillons: nbEchantillons,
      proprietaire: v.proprietaire
    };
    this.isLoading = true; this.error = '';
    if (v.mode === 'shared') {
      // Mode optimisé multi: un seul identifiant partagé
      const ident = v.sharedIdentifiant?.trim();
      if (!ident) { this.isLoading = false; this.error = 'Identifiant partagé requis.'; return; }
      this.boxService.bulkFullFillCells({
        boxId: this.boxId,
        positions: this.selectedPositions,
        sharedIdentifiant: ident,
        motCle: baseDetail.motCle,
        dateFrozen: baseDetail.dateFrozen,
        expiryDate: baseDetail.expiryDate,
        proprietaire: baseDetail.proprietaire,
        nbEchantillons: baseDetail.nbEchantillons,
  nombreCell: baseDetail.nombreCell,
  typeName: v.typeCellulaire,
  celluleName: v.celluleLabel?.trim() || undefined
      }).pipe(takeUntil(this.destroy$)).subscribe({
  next: count => { 
        this.isLoading = false; 
        this.toast.success(`${count} cellules remplies`); 
        
        // Déclencher le rafraîchissement automatique des cellules
        this.autoRefreshService.triggerCellRefresh('create');
        
        this.bulkCreated.emit(count); 
        this.closeModal(); 
      },
        error: err => { this.isLoading = false; this.error = 'Erreur API multi.'; console.error(err); }
      });
    } else {
    // Mode préfixe: fallback N requêtes comme avant
        const tasks = this.selectedPositions.map((pos, idx) => {
        const ident = `${v.identifiantPrefix}-${idx+1}`;
        const detail = { ...baseDetail, identifiant: ident };
  const celluleName = v.celluleLabel ? `${v.celluleLabel}`.trim() : undefined;
  // Ne pas incrémenter le nom de cellule: conserver exactement la saisie utilisateur
  return this.boxService.addContentToCell(this.boxId, pos, detail, v.typeCellulaire, celluleName).pipe(switchMap(()=>of(1)));
      });
      forkJoin(tasks).pipe(takeUntil(this.destroy$)).subscribe({
  next: results => { 
        this.isLoading = false; 
        this.toast.success(`${results.length} cellules remplies`); 
        
        // Déclencher le rafraîchissement automatique des cellules
        this.autoRefreshService.triggerCellRefresh('create');
        
        this.bulkCreated.emit(results.length); 
        this.closeModal(); 
      },
        error: err => { this.isLoading = false; this.error = 'Erreur lors du remplissage multiple.'; console.error(err); }
      });
    }
  }

  onBackdropClick(): void { if (!this.isLoading) this.closeModal(); }
  closeModal(): void { this.close.emit(); }

  isFieldInvalid(fieldName: string): boolean {
    const field = this.bulkForm.get(fieldName);
    return !!(field && field.invalid && (field.dirty || field.touched));
  }

  private updateIdentifierValidators(mode: 'prefix' | 'shared'): void {
    const identPrefixCtrl = this.bulkForm.get('identifiantPrefix');
    const sharedIdentCtrl = this.bulkForm.get('sharedIdentifiant');
    if (!identPrefixCtrl || !sharedIdentCtrl) return;
    if (mode === 'prefix') {
      identPrefixCtrl.setValidators([Validators.required, Validators.maxLength(32)]);
      sharedIdentCtrl.setValidators([Validators.maxLength(64)]); // pas required
    } else { // shared
      identPrefixCtrl.setValidators([Validators.maxLength(32)]); // devient optionnel
      sharedIdentCtrl.setValidators([Validators.required, Validators.maxLength(64)]);
    }
    identPrefixCtrl.updateValueAndValidity({ emitEvent: false });
    sharedIdentCtrl.updateValueAndValidity({ emitEvent: false });
  }
}
