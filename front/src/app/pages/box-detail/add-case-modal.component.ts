import { Component, Input, Output, EventEmitter, OnInit, OnDestroy, ElementRef, ViewChild, HostListener, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { Subject, takeUntil } from 'rxjs';
import { map } from 'rxjs/operators';
import { IntegratedBoxService } from '../../domain/integrated-box.service';
import { CellTypeApiService } from '../../core/services/cell-type-api.service';
import { Case, CaseCreatedEvent } from '../../domain/case.model';
import { CellTypeResponse } from '../../core/models/api.models';
import { AutoRefreshService } from '../../core/services/auto-refresh.service';
import { PopupService } from '../../shared/popup';
import { N } from '@angular/cdk/keycodes';

@Component({
  selector: 'app-add-case-modal',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <!-- Backdrop -->
    <div class="modal-backdrop" (click)="onBackdropClick()">
      
      <!-- Modal Content -->
      <div class="modal-content" (click)="$event.stopPropagation()">
        
        <!-- Header -->
        <div class="modal-header">
          <h2 class="modal-title">Ajouter une cellule</h2>
          <p class="modal-subtitle">Renseignez les informations de la nouvelle case.</p>
          <button 
            class="close-button" 
            (click)="closeModal()"
            [attr.aria-label]="'Fermer la modal'"
            title="Fermer">
            <svg viewBox="0 0 20 20" fill="currentColor">
              <path fill-rule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clip-rule="evenodd" />
            </svg>
          </button>
        </div>

        <!-- Form -->
        <form [formGroup]="caseForm" (ngSubmit)="onSubmit()" class="modal-form">
          
          <!-- Identifiant -->
          <div class="form-field">
            <label for="identifiant" class="field-label">
              Identifiant <span class="required">*</span>
            </label>
            <div class="input-wrapper">
              <input 
                #identifiantInput
                id="identifiant"
                type="text"
                formControlName="identifiant"
                class="form-input"
                [class.error]="isFieldInvalid('identifiant')"
                placeholder="ID_CASE_001"
                maxlength="64"
                autocomplete="off">
              <div class="char-counter">
                {{ getCharCount('identifiant') }}/64
              </div>
            </div>
            <div *ngIf="isFieldInvalid('identifiant')" class="error-message" role="alert">
              {{ getFieldError('identifiant') }}
            </div>
          </div>

          <!-- Cellule -->
          <div class="form-field">
            <label for="celluleLabel" class="field-label">
              Cellule
            </label>
            <div class="input-wrapper">
              <input 
                id="celluleLabel"
                type="text"
                formControlName="celluleLabel"
                class="form-input"
                placeholder="Nom de la cellule (ex: c'est le nom de cellule)"
                aria-label="Nom de la cellule"
                maxlength="100">
            </div>
          </div>

          <!-- Type cellulaire (liste déroulante + ajout nouveau) -->
          <div class="form-field">
            <label for="typeCellulaire" class="field-label">
              Type cellulaire <span class="required">*</span>
            </label>
            <div class="input-wrapper">
              <select
                id="typeCellulaire"
                formControlName="typeCellulaire"
                class="form-input"
                [class.error]="isFieldInvalid('typeCellulaire')"
                (change)="onCellTypeChange($event)">
                <option value="" disabled>Choisir un type cellulaire...</option>
                @for (cellType of cellTypes; track cellType.cellTypeId) {
                  <option [value]="cellType.name">{{ cellType.name }}</option>
                }
                <option value="__nouveau__">➕ Ajouter un nouveau type</option>
              </select>
              
              <!-- Champ de saisie pour nouveau type (affiché conditionnellement) -->
              <div *ngIf="showNewCellTypeInput" class="new-type-input" style="margin-top: 8px;">
                <input
                  type="text"
                  formControlName="newCellTypeName"
                  class="form-input"
                  placeholder="Nom du nouveau type cellulaire"
                  maxlength="100"
                  autocomplete="off">
                <div class="new-type-actions" style="margin-top: 4px;">
                  <button type="button" class="btn-small btn-success" (click)="saveNewCellType()">
                    ✓ Ajouter
                  </button>
                  <button type="button" class="btn-small btn-cancel" (click)="cancelNewCellType()">
                    ✕ Annuler
                  </button>
                </div>
              </div>
            </div>
            <div *ngIf="isFieldInvalid('typeCellulaire')" class="error-message" role="alert">
              {{ getFieldError('typeCellulaire') }}
            </div>
          </div>

 <!-- Nombre de cellules (désormais modifiable) -->
          <div class="form-field">
            <label for="nbCellules" class="field-label">
              Nombre de cellules (10<sup>6</sup>)
            </label>
            <div class="input-wrapper">
              <input 
                id="nbCellules"
                type="number"
                formControlName="nbCellules"
        class="form-input"
    [class.error]="isFieldInvalid('nbCellules')"
    placeholder="1"
    min="0"
    step="0.01">
            </div>
            <div *ngIf="isFieldInvalid('nbCellules')" class="error-message" role="alert">
              {{ getFieldError('nbCellules') }}
            </div>
          </div>
      <!-- Nombre d'échantillons / patient (modifiable) -->
          <div class="form-field">
            <label for="nbEchantillons" class="field-label">
              Nombre d'échantillons / patient
            </label>
            <div class="input-wrapper">
              <input 
                id="nbEchantillons"
                type="number"
                formControlName="nbEchantillons"
                class="form-input"
        [class.error]="isFieldInvalid('nbEchantillons')"
        placeholder="Saisir le nombre d'échantillons par patient"
        min="0"
        step="0.01">
            </div>
            <div *ngIf="isFieldInvalid('nbEchantillons')" class="error-message" role="alert">
              {{ getFieldError('nbEchantillons') }}
            </div>
          </div>

          <!-- Mots clés -->
          <div class="form-field">
            <label for="motsCles" class="field-label">
              Mots clés
            </label>
            <div class="input-wrapper">
              <input 
                id="motsCles"
                type="text"
                formControlName="motsCles"
                class="form-input"
                placeholder="Séparés par des virgules: COVID-19, Oncologie, ..."
                autocomplete="off">
            </div>
            <div class="helper-text">
              Séparez les mots clés par des virgules.
            </div>
          </div>

          <!-- Date de congélation -->
          <div class="form-field">
            <label for="dateConge" class="field-label">
              Date de congélation
            </label>
            <div class="input-wrapper">
              <input 
                id="dateConge"
                type="date"
                formControlName="dateConge"
                class="form-input"
                [class.error]="isFieldInvalid('dateConge')"
                [max]="today">
            </div>
            <div *ngIf="isFieldInvalid('dateConge')" class="error-message" role="alert">
              {{ getFieldError('dateConge') }}
            </div>
          </div>

                    <!-- Date d'expiration -->
          <div class="form-field">
            <label for="dateExpiration" class="field-label">
              Date d'expiration
            </label>
            <div class="input-wrapper">
              <input 
                id="dateExpiration"
                type="date"
                formControlName="dateExpiration"
                class="form-input"
                [class.error]="isFieldInvalid('dateExpiration') || !isDateOrderValid">
            </div>
            <div *ngIf="isFieldInvalid('dateExpiration')" class="error-message" role="alert">
              {{ getFieldError('dateExpiration') }}
            </div>
            <div *ngIf="!isDateOrderValid && caseForm.get('dateExpiration')?.value && caseForm.get('dateConge')?.value" class="error-message" role="alert">
              La date d'expiration doit être postérieure à la date de congélation
            </div>
          </div>

          <!-- Propriétaire (datalist + saisie libre) -->
          <div class="form-field">
            <label for="proprietaire" class="field-label">
              Propriétaire
            </label>
            <div class="input-wrapper">
              <input
                id="proprietaire"
                type="text"
                formControlName="proprietaire"
                class="form-input no-arrow"
                list="proprietaireOptions"
                [class.error]="isFieldInvalid('proprietaire')"
                placeholder="Sélectionner ou saisir..."
                autocomplete="off" />
              <datalist id="proprietaireOptions">
                @for (owner of owners; track owner) {
                  <option [value]="owner"></option>
                }
              </datalist>
            </div>
            <div *ngIf="isFieldInvalid('proprietaire')" class="error-message" role="alert">
              {{ getFieldError('proprietaire') }}
            </div>
          </div>

          <!-- Commentaire -->
          <div class="form-field">
            <label for="commentaire" class="field-label">
              Commentaire
            </label>
            <div class="input-wrapper">
              <textarea 
                id="commentaire"
                formControlName="commentaire"
                class="form-input"
                placeholder="Commentaire optionnel..."
                maxlength="1000"
                rows="3">
              </textarea>
              <div class="char-counter">
                {{ getCharCount('commentaire') }}/1000
              </div>
            </div>
          </div>

          <!-- Actions -->
          <div class="modal-actions">
            <button 
              type="button" 
              class="button-secondary"
              (click)="closeModal()"
              [disabled]="isLoading">
              Annuler
            </button>
            <button 
              type="submit" 
              class="button-primary"
              [disabled]="caseForm.invalid || !isDateOrderValid || isLoading">
              <span *ngIf="isLoading" class="loading-spinner"></span>
              {{ isLoading ? 'Enregistrement...' : 'Enregistrer' }}
            </button>
          </div>

        </form>

        <!-- Error Toast -->
        <div *ngIf="submitError" class="error-toast" role="alert">
          {{ submitError }}
        </div>

      </div>
    </div>
  `,
  styleUrls: ['../rack-detail/add-box-modal.component.scss'] // Réutilise les mêmes styles
})
export class AddCaseModalComponent implements OnInit, OnDestroy {
  @Output() close = new EventEmitter<void>();
  @Output() caseCreated = new EventEmitter<CaseCreatedEvent>();
  
  @Input() rackId = '';
  @Input() boiteId = '';
  @Input() celluleId = '';
  @Input() celluleLabel = '';
  @Input() cellPosition = ''; // Position de la cellule (A1, B2, etc.)
  
  @ViewChild('identifiantInput') identifiantInput!: ElementRef<HTMLInputElement>;
  
  private destroy$ = new Subject<void>();
  private cellTypeApi = inject(CellTypeApiService);
  private autoRefresh = inject(AutoRefreshService);
  private popup = inject(PopupService);
  
  caseForm!: FormGroup;
  isLoading = false;
  submitError = '';
  today = new Date().toISOString().split('T')[0]; // Format YYYY-MM-DD
  
  // Données dynamiques
  cellTypes: CellTypeResponse[] = [];
  owners: string[] = []; // TODO: Créer un service pour les propriétaires
  private ownersIndex = new Set<string>(); // stocke les formes normalisées pour éviter les doublons
  
  // Gestion nouveau type cellulaire
  showNewCellTypeInput = false;

  constructor(
    private fb: FormBuilder,
    private boxService: IntegratedBoxService
  ) {
    this.initForm();
  }

  ngOnInit(): void {
    // Focus sur le premier champ
    setTimeout(() => {
      this.identifiantInput?.nativeElement?.focus();
    }, 100);

    // Le champ celluleLabel sera saisi par l'utilisateur
    // Pas de pré-remplissage automatique

    // Charger les données dynamiques
    this.loadCellTypes();
    this.loadOwners();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private loadCellTypes(): void {
    this.cellTypeApi.getAll().pipe(
      map(types => {
        const seen = new Set<string>();
        return types.filter(t => {
          const key = (t.name || '').trim().toLowerCase();
          if (!key) return false;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        }).sort((a,b) => a.name.localeCompare(b.name,'fr',{sensitivity:'base'}));
      }),
      takeUntil(this.destroy$)
    ).subscribe({
      next: (types) => { this.cellTypes = types; },
      error: (error) => { console.error('Error loading cell types:', error); }
    });
  }

  private loadOwners(): void {
    try {
      const raw = localStorage.getItem('ownerSuggestions');
      const arr = raw ? JSON.parse(raw) : [];
      const map = new Map<string,string>(); // key: normalized, value: first original
      if (Array.isArray(arr)) {
        for (const v of arr) {
          const norm = this.normalizeOwner(v);
            if (!norm) continue;
          if (!map.has(norm)) map.set(norm, v.trim());
        }
      }
      this.ownersIndex.clear();
      this.owners = Array.from(map.keys()).map(k => map.get(k)!).sort((a,b)=>a.localeCompare(b,'fr',{sensitivity:'base'}));
      this.owners.forEach(o=>this.ownersIndex.add(this.normalizeOwner(o)));
    } catch {
      this.owners = [];
      this.ownersIndex.clear();
    }
  }

  private initForm(): void {
    this.caseForm = this.fb.group({
      identifiant: ['', [
        Validators.required,
        Validators.maxLength(64),
        Validators.pattern(/^[\w\-.]+$/)
      ]],
  celluleLabel: [''],
  typeCellulaire: ['', Validators.required],
      newCellTypeName: [''], // Champ pour nouveau type cellulaire
  nbCellules: [{value: ''}],
  nbEchantillons: [''],
      motsCles: [''],
  dateConge: [''],
  dateExpiration: [''],
  proprietaire: [''],
      commentaire: ['']
    });
    // Forcer les valeurs juste après création
   // this.forceFixedValues();
  }

  get isDateOrderValid(): boolean {
    const dateConge = this.caseForm.get('dateConge')?.value;
    const dateExpiration = this.caseForm.get('dateExpiration')?.value;
    
    if (!dateConge || !dateExpiration) return true;
    
    return new Date(dateExpiration) > new Date(dateConge);
  }

  getCharCount(fieldName: string): number {
    const value = this.caseForm.get(fieldName)?.value || '';
    return value.toString().trim().length;
  }

  isFieldInvalid(fieldName: string): boolean {
    const field = this.caseForm.get(fieldName);
    return !!(field && field.invalid && (field.dirty || field.touched));
  }

  getFieldError(fieldName: string): string {
    const field = this.caseForm.get(fieldName);
    if (!field || !field.errors) return '';

    if (field.errors['required']) return 'Champ requis';
    if (field.errors['maxlength']) return `Maximum ${field.errors['maxlength'].requiredLength} caractères`;
    if (field.errors['pattern']) return 'Format invalide (lettres, chiffres, tirets et points autorisés)';
    if (field.errors['min']) return `Minimum ${field.errors['min'].min}`;
    
    return 'Erreur de validation';
  }

  onSubmit(): void {
  if (this.caseForm.invalid || this.isLoading) return;

  // Sécuriser les valeurs fixes
  //this.forceFixedValues();

    const formValue = this.caseForm.value as any;
    const coerce = (v: any, fb: number | undefined) => {
      const raw = (v && typeof v === 'object' && 'value' in v) ? v.value : v;
      const n = Number(raw);
      return Number.isFinite(n) && !Number.isNaN(n) && n > 0 ? n : fb;
    };
    
    // Traiter les mots clés
    const motsCles = formValue.motsCles
      ? formValue.motsCles.split(',').map((keyword: string) => keyword.trim()).filter((keyword: string) => keyword.length > 0)
      : [];

    // Préparer les données pour l'API CellDetail
    const cellDetailData = {
          motCle: motsCles.join(', '),
          dateFrozen: formValue.dateConge || undefined,
          expiryDate: formValue.dateExpiration || undefined,
          identifiant: formValue.identifiant.trim(),
      nombreCell: coerce(formValue.nbCellules, undefined),
      nbEchantillons: coerce(formValue.nbEchantillons, undefined),
          proprietaire: formValue.proprietaire || '',
          description: formValue.commentaire?.trim() || undefined
        };

  this.isLoading = true;
    this.submitError = '';

    // Utiliser la vraie position de la cellule (cellPosition) pour l'API
    // Le champ celluleLabel contient le nom saisi par l'utilisateur
    const cellPos = this.cellPosition || '';
    if (!cellPos) {
      this.isLoading = false;
      this.submitError = 'Position de cellule invalide.';
      return;
    }
    
    // Le nom de la cellule saisi par l'utilisateur
  const celluleName = formValue.celluleLabel?.trim() || undefined;
    const chosenType = (formValue.typeCellulaire || '').trim();
    this.boxService.addContentToCell(this.boiteId, cellPos, cellDetailData, chosenType, celluleName)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (result) => {
          // Créer un objet Case compatible pour l'événement
          const caseCreated: Case = {
            id: result.detail.cellDetailId.toString(),
            identifiant: formValue.identifiant.trim(),
            // keep celluleLabel undefined when user left it blank to avoid fallback displays
            celluleLabel: celluleName || undefined,
            rackId: this.rackId,
            boiteId: this.boiteId,
            celluleId: this.celluleId,
            typeCellulaire: chosenType,
            // Laisser undefined si non saisi
            nbCellules: coerce(formValue.nbCellules, undefined)!,
            nbEchantillons: coerce(formValue.nbEchantillons, undefined)!,
            motsCles: motsCles,
            dateConge: formValue.dateConge || undefined,
            dateExpiration: formValue.dateExpiration || undefined,
            proprietaire: formValue.proprietaire || undefined,
            commentaire: formValue.commentaire?.trim() || undefined,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          };
          
          this.caseCreated.emit({ case: caseCreated, shouldHighlight: true });
          // Sauvegarder le propriétaire saisi comme suggestion future
          this.registerOwnerSuggestion(formValue.proprietaire);
          
          // Déclencher le rafraîchissement automatique des cellules
          this.autoRefresh.triggerCellRefresh('create', caseCreated.id);
          
          this.closeModal();
        },
        error: (error) => {
          this.isLoading = false;
          if (error.status === 409) {
            this.submitError = error.error?.message || 'Cet identifiant existe déjà.';
          } else {
            this.submitError = 'La création a échoué. Réessayez.';
          }
        }
      });
  }

  // Force nbCellules à 1 (fixé), nbEchantillons reste modifiable
  forceFixedValues(): void {
    if (this.caseForm) {
      const patched: any = {};
      if (this.caseForm.get('nbCellules')?.value !== 1) patched.nbCellules = 1;
      // nbEchantillons reste libre - pas de forçage
      if (Object.keys(patched).length) this.caseForm.patchValue(patched, { emitEvent: false });
    }
  }

  private registerOwnerSuggestion(value: string): void {
    const v = (value || '').trim();
    if (!v) return;
    const norm = this.normalizeOwner(v);
    if (!norm) return;
    if (!this.ownersIndex.has(norm)) {
      this.ownersIndex.add(norm);
      this.owners.push(v);
      this.owners = this.owners
        .filter(o=>!!o)
        .sort((a,b)=>a.localeCompare(b,'fr',{sensitivity:'base'}));
      try {
        localStorage.setItem('ownerSuggestions', JSON.stringify(this.owners.slice(0, 100)));
      } catch { /* ignore quota errors */ }
    }
  }

  private normalizeOwner(v: string): string {
    return (v || '').trim().replace(/\s+/g,' ').toLowerCase();
  }

  // Méthodes pour gérer les types cellulaires
  onCellTypeChange(event: Event): void {
    const target = event.target as HTMLSelectElement;
    const value = target.value;
    
    if (value === '__nouveau__') {
      this.showNewCellTypeInput = true;
      this.caseForm.patchValue({ typeCellulaire: '' });
      this.caseForm.get('newCellTypeName')?.setValidators([Validators.required, Validators.maxLength(100)]);
      this.caseForm.get('newCellTypeName')?.updateValueAndValidity();
    } else {
      this.showNewCellTypeInput = false;
      this.caseForm.get('newCellTypeName')?.clearValidators();
      this.caseForm.get('newCellTypeName')?.updateValueAndValidity();
      this.caseForm.patchValue({ newCellTypeName: '' });
    }
  }

  saveNewCellType(): void {
    const newTypeName = this.caseForm.get('newCellTypeName')?.value?.trim();
    if (!newTypeName) {
      return;
    }

    // Vérifier si le type existe déjà
    const exists = this.cellTypes.some(ct => ct.name.toLowerCase() === newTypeName.toLowerCase());
    if (exists) {
      this.submitError = 'Ce type cellulaire existe déjà.';
      return;
    }

    this.isLoading = true;
    this.submitError = '';

    // Créer le nouveau type via l'API
    this.cellTypeApi.create({ name: newTypeName }).pipe(
      takeUntil(this.destroy$)
    ).subscribe({
      next: (newType) => {
        // Ajouter le nouveau type à la liste
        this.cellTypes.push(newType);
        this.cellTypes.sort((a, b) => a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' }));
        
        // Sélectionner le nouveau type et masquer le champ de saisie
        this.caseForm.patchValue({ 
          typeCellulaire: newType.name,
          newCellTypeName: ''
        });
        this.showNewCellTypeInput = false;
        this.caseForm.get('newCellTypeName')?.clearValidators();
        this.caseForm.get('newCellTypeName')?.updateValueAndValidity();
        this.isLoading = false;
      },
      error: (error) => {
        this.isLoading = false;
        this.submitError = error?.error?.message || 'Erreur lors de la création du type cellulaire.';
      }
    });
  }

  cancelNewCellType(): void {
    this.showNewCellTypeInput = false;
    this.caseForm.patchValue({ 
      typeCellulaire: '',
      newCellTypeName: ''
    });
    this.caseForm.get('newCellTypeName')?.clearValidators();
    this.caseForm.get('newCellTypeName')?.updateValueAndValidity();
  }

  async onBackdropClick(): Promise<void> {
    if (this.caseForm.dirty && !this.isLoading) {
      const confirmed = await this.popup.confirm(
        'Voulez-vous vraiment fermer ? Les modifications seront perdues.',
        'Confirmation',
        false
      );
      if (confirmed) {
        this.closeModal();
      }
    } else {
      this.closeModal();
    }
  }

  closeModal(): void {
    if (!this.isLoading) {
      this.close.emit();
    }
  }

  @HostListener('document:keydown', ['$event'])
  onKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      this.onBackdropClick();
    }
  }
}
