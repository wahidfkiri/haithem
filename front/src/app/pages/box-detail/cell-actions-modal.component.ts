import { Component, Input, Output, EventEmitter, OnInit, OnDestroy, ElementRef, ViewChild, HostListener, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { Subject, takeUntil, finalize, switchMap, map, of, forkJoin } from 'rxjs';
import { IntegratedBoxService } from '../../domain/integrated-box.service';
import { CellTypeApiService } from '../../core/services/cell-type-api.service';
import { CellDetailApiService } from '../../core/services/cell-detail-api.service';
import { CellApiService } from '../../core/services/cell-api.service';
import { CellEventBusService } from '../../core/services/cell-event-bus.service';
import { Case } from '../../domain/case.model';
import { CellTypeResponse, CellState } from '../../core/models/api.models';
import { CellDTO, CellStatus } from '../../domain/models';
import { ToastService } from '../../shared/notify/toast.service';
import { AutoRefreshService } from '../../core/services/auto-refresh.service';
import { PopupService } from '../../shared/popup';
import { PermissionService } from '../../core/services/permission.service';

@Component({
  selector: 'app-cell-actions-modal',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <!-- Backdrop -->
    <div class="modal-backdrop" (click)="onBackdropClick()">
      
      <!-- Modal Content -->
      <div class="modal-content" (click)="$event.stopPropagation()">
        
        <!-- Header -->
        <div class="modal-header">
          <h2 class="modal-title">Gestion de la cellule {{ getCellDisplayName() }}</h2>
          <p class="modal-subtitle">Choisissez une action à effectuer sur cette cellule pleine</p>
        </div>

        <!-- Tabs Container -->
        <div class="tabs-container">
          <div class="tabs-header">
            <button 
              type="button"
              class="tab-button"
              [class.active]="activeTab === 'modify'"
              (click)="setActiveTab('modify')" [disabled]="!canUpdate">
              <div class="tab-indicator modify"></div>
              Modifier une case
            </button>
            <button 
              type="button"
              class="tab-button"
              [class.active]="activeTab === 'reserve'"
              (click)="setActiveTab('reserve')" [disabled]="!canUpdate">
              <div class="tab-indicator reserve"></div>
              Réserver
            </button>
            <button 
              type="button"
              class="tab-button"
              [class.active]="activeTab === 'delete'"
              (click)="setActiveTab('delete')" [disabled]="!canDelete">
              <div class="tab-indicator delete"></div>
              Supprimer
            </button>
          </div>

          <!-- Tab Content -->
          <div class="tab-content">
            
            <!-- Modify Tab -->
            <div *ngIf="activeTab === 'modify' && canUpdate" class="tab-panel">
              <form [formGroup]="modifyForm" (ngSubmit)="onModifySubmit()" class="modal-form">
                
        <!-- Identifiant (optionnel) -->
                <div class="form-field">
                  <label for="identifiant" class="field-label">
          Identifiant
                  </label>
                  <div class="input-wrapper">
                    <input 
                      #identifiantInput
                      id="identifiant"
                      type="text"
                      formControlName="identifiant"
                      class="form-input"
                      [class.error]="isFieldInvalid('identifiant', modifyForm)"
                      placeholder="ID_CASE_001"
                      maxlength="64"
                      autocomplete="off">
                    <div class="char-counter">
                      {{ getCharCount('identifiant', modifyForm) }}/64
                    </div>
                  </div>
                  <div *ngIf="isFieldInvalid('identifiant', modifyForm)" class="error-message" role="alert">
                    {{ getFieldError('identifiant', modifyForm) }}
                  </div>
                </div>

        <!-- Cellule (éditable) -->
                <div class="form-field">
                  <label for="celluleLabel" class="field-label">
          Cellule
                  </label>
                  <div class="input-wrapper">
                    <input 
                      id="celluleLabel"
                      type="text"
                      class="form-input"
                      formControlName="celluleLabel"
                      placeholder="Nom de la cellule"
                      maxlength="100"
                      autocomplete="off">
                  </div>
                  <div class="helper-text">
                    Nom personnalisé de la cellule
                  </div>
                </div>

                <!-- Type cellulaire (liste déroulante + ajout nouveau) -->
                <div class="form-field">
                  <label for="typeCellulaire" class="field-label">
                    Type cellulaire
                  </label>
                  <div class="input-wrapper">
                    <select
                      id="typeCellulaire"
                      formControlName="typeCellulaire"
                      class="form-input"
                      (change)="onCellTypeChange($event)">
                      <option value="" disabled>Choisir un type cellulaire...</option>
                      @for (ct of cellTypes; track ct.cellTypeId) {
                        <option [value]="ct.name">{{ ct.name }}</option>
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
                </div>

                <!-- Nombre de cellules (fixé à 1) -->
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
                [class.error]="isFieldInvalid('nbCellules', modifyForm)"
                min="0"
                step="0.01">
          </div>
          <div *ngIf="isFieldInvalid('nbCellules', modifyForm)" class="error-message" role="alert">
            {{ getFieldError('nbCellules', modifyForm) }}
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
                [class.error]="isFieldInvalid('nbEchantillons', modifyForm)"
                placeholder="Saisir le nombre d'échantillons par patient"
                min="0"
                step="0.01"
                (input)="onEchantillonsChange()">
          </div>
          <div *ngIf="isFieldInvalid('nbEchantillons', modifyForm)" class="error-message" role="alert">
            {{ getFieldError('nbEchantillons', modifyForm) }}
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

                <!-- Date de congélation (optionnelle: vide = inchangé) -->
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
                      [class.error]="isFieldInvalid('dateConge', modifyForm)"
                      [max]="today">
                  </div>
                </div>

                <!-- Date d'expiration (optionnelle) -->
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
                      [class.error]="isFieldInvalid('dateExpiration', modifyForm) || !isDateOrderValid(modifyForm)"
                      [min]="modifyForm.get('dateConge')?.value || today">
                  </div>
                  <div *ngIf="!isDateOrderValid(modifyForm) && modifyForm.get('dateConge')?.value && modifyForm.get('dateExpiration')?.value" class="error-message">
                    La date d'expiration doit être postérieure à la date de congélation.
                  </div>
                </div>

                <!-- Propriétaire (optionnel) -->
                <div class="form-field">
                  <label for="proprietaire" class="field-label">
                    Propriétaire
                  </label>
                  <div class="input-wrapper">
                    <input 
                      id="proprietaire"
                      type="text"
                      formControlName="proprietaire"
                      class="form-input"
                      [class.error]="isFieldInvalid('proprietaire', modifyForm)"
                      [placeholder]="existingCase?.proprietaire || 'Nom du propriétaire'"
                      maxlength="100"
                      autocomplete="off">
                    <div class="char-counter">
                      {{ getCharCount('proprietaire', modifyForm) }}/100
                    </div>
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
                      {{ getCharCount('commentaire', modifyForm) }}/1000
                    </div>
                  </div>
                </div>

                <!-- Lien annuler réservation (visible uniquement si réservé) -->
                <div class="cancel-reservation" *ngIf="isReserved">
                  <button type="button" class="cancel-link" (click)="onCancelReservation()" [disabled]="isLoading">
                    Annuler la réservation
                  </button>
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
                    [disabled]="isLoading || !isDateOrderValid(modifyForm)">
                    <span *ngIf="isLoading" class="loading-spinner"></span>
                    {{ isLoading ? 'Enregistrement...' : 'Modifier' }}
                  </button>
                </div>

              </form>
            </div>

            <!-- Reserve Tab -->
            <div *ngIf="activeTab === 'reserve' && canUpdate" class="tab-panel">
              <form [formGroup]="reserveForm" (ngSubmit)="onReserveSubmit()" class="modal-form">
                
                <!-- Réservé par (obligatoire) -->
                <div class="form-field">
                  <label for="reservedBy" class="field-label">
                    Réservée par <span class="required">*</span>
                  </label>
                  <div class="input-wrapper">
                    <input
                      id="reservedBy"
                      type="text"
                      formControlName="reservedBy"
                      class="form-input"
                      [class.error]="isFieldInvalid('reservedBy', reserveForm)"
                      placeholder="Nom de l'utilisateur"
                      maxlength="100"
                      autocomplete="off">
                    <div class="char-counter">
                      {{ getCharCount('reservedBy', reserveForm) }}/100
                    </div>
                  </div>
                  <div *ngIf="isFieldInvalid('reservedBy', reserveForm)" class="error-message" role="alert">
                    {{ getFieldError('reservedBy', reserveForm) }}
                  </div>
                </div>

                <!-- Date de décongélation prévue -->
                <div class="form-field">
                  <label for="dateDecongePrevue" class="field-label">
                    Date de décongélation prévue
                  </label>
                  <div class="input-wrapper">
                    <input 
                      id="dateDecongePrevue"
                      type="date"
                      formControlName="dateDecongePrevue"
                      class="form-input"
                      [class.error]="isFieldInvalid('dateDecongePrevue', reserveForm)"
                      [min]="today">
                  </div>
                  <div *ngIf="isFieldInvalid('dateDecongePrevue', reserveForm)" class="error-message" role="alert">
                    {{ getFieldError('dateDecongePrevue', reserveForm) }}
                  </div>
                </div>

                <!-- Nom et prénom (optionnel) -->
                <div class="form-field">
                  <label for="nomPrenom" class="field-label">
                    Réservée pour
                  </label>
                  <div class="input-wrapper">
                    <input 
                      id="nomPrenom"
                      type="text"
                      formControlName="nomPrenom"
                      class="form-input"
                      [class.error]="isFieldInvalid('nomPrenom', reserveForm)"
                      placeholder="Jean Dupont"
                      maxlength="100"
                      autocomplete="off">
                    <div class="char-counter">
                      {{ getCharCount('nomPrenom', reserveForm) }}/100
                    </div>
                  </div>
                  <div *ngIf="isFieldInvalid('nomPrenom', reserveForm)" class="error-message" role="alert">
                    {{ getFieldError('nomPrenom', reserveForm) }}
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
                    [disabled]="reserveForm.invalid || isLoading">
                    <span *ngIf="isLoading" class="loading-spinner"></span>
                    {{ isLoading ? 'Réservation...' : 'Réserver' }}
                  </button>
                </div>

              </form>
            </div>

            <!-- Delete Tab -->
            <div *ngIf="activeTab === 'delete' && canDelete" class="tab-panel">
              <form [formGroup]="deleteForm" (ngSubmit)="onDeleteSubmit()" class="modal-form">
                
                <!-- Confirmation -->
                <div class="form-field">
                  <label for="confirmation" class="field-label">
                    Confirmation
                  </label>
                  <div class="input-wrapper">
                    <input 
                      id="confirmation"
                      type="text"
                      formControlName="confirmation"
                      class="form-input"
                      placeholder="Tapez SUPPRIMER pour confirmer"
                      autocomplete="off">
                  </div>
                  <div class="helper-text">
                    Tapez "SUPPRIMER" en majuscules pour confirmer la suppression.
                  </div>
                </div>

                <!-- Viabilité -->
                <div class="form-field">
                  <label for="viability" class="field-label">
                    Taux de viabilité (%) <span class="required">*</span>
                  </label>
                  <div class="input-wrapper">
                    <input 
                      id="viability"
                      type="number"
                      formControlName="viability"
                      class="form-input"
                      min="0" max="100" step="1"
                      placeholder="0 - 100" autocomplete="off">
                  </div>
                  <div *ngIf="isFieldInvalid('viability', deleteForm)" class="error-message" role="alert">
                    Valeur entre 0 et 100 requise.
                  </div>
                </div>

                <!-- Zone d'information archive -->
                <div class="archive-info">
                  <div class="archive-notice">
                    Informations transférées dans l'archive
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
                    class="button-danger"
                    [disabled]="!isDeleteConfirmed() || deleteForm.invalid || isLoading">
                    <span *ngIf="isLoading" class="loading-spinner"></span>
                    {{ isLoading ? 'Suppression...' : 'Supprimer définitivement' }}
                  </button>
                </div>

              </form>
            </div>

          </div>
        </div>

        <!-- Error Toast -->
        <div *ngIf="submitError" class="error-toast" role="alert">
          {{ submitError }}
        </div>

      </div>
    </div>
  `,
  styleUrl: './cell-actions-modal.component.scss'
})
export class CellActionsModalComponent implements OnInit, OnDestroy {
  @Output() close = new EventEmitter<void>();
  @Output() caseModified = new EventEmitter<Case>();
  @Output() caseReserved = new EventEmitter<any>();
  @Output() caseDeleted = new EventEmitter<string>();
  
  @Input() rackId = '';
  @Input() boiteId = '';
  @Input() celluleId = '';
  @Input() celluleLabel = '';
  @Input() cellPosition = '';
  @Input() existingCase?: Case; // Données existantes de la case
  @Input() cell?: CellDTO; // Données de la cellule courante
  
  @ViewChild('identifiantInput') identifiantInput!: ElementRef<HTMLInputElement>;
  
  private destroy$ = new Subject<void>();
  private fb = inject(FormBuilder);
  private boxService = inject(IntegratedBoxService);
  private cellTypeService = inject(CellTypeApiService);
  private cellDetailApi = inject(CellDetailApiService);
  private cellApiService = inject(CellApiService);
  private cellEventBus = inject(CellEventBusService);
  private toast = inject(ToastService);
  private autoRefreshService = inject(AutoRefreshService);
  private popup = inject(PopupService);
  private permissionService = inject(PermissionService);
  
  // Forms
  modifyForm!: FormGroup;
  reserveForm!: FormGroup;
  deleteForm!: FormGroup;
  
  // State
  activeTab: 'modify' | 'reserve' | 'delete' = 'modify';
  isLoading = false;
  submitError = '';
  today = new Date().toISOString().split('T')[0];
  
  // Data
  cellTypes: CellTypeResponse[] = [];
  owners: string[] = [];
  CellStatusRef = CellStatus; // pour le template si besoin
  
  // Gestion nouveau type cellulaire
  showNewCellTypeInput = false;

  get isReserved(): boolean {
    return this.cell?.status === CellStatus.RESERVED;
  }

  // Permission helpers
  get canUpdate(): boolean { return this.permissionService.hasPermission('UPDATE_CELL'); }
  get canDelete(): boolean { return this.permissionService.hasPermission('DELETE_CELL'); }

  ngOnInit(): void {
    this.initForms();
  // this.forceNbCellulesFixed(); // Removed force fix
    this.loadData();
  this.loadExistingCaseIfMissing();
  this.ensureCommentLoaded();
    this.prefillReservationIfReserved();
    
    // Focus sur le premier champ après un délai
    setTimeout(() => {
      this.identifiantInput?.nativeElement?.focus();
    }, 100);
  }
  private prefillReservationIfReserved(): void {
    // If the cell is already reserved, prefill the reservation form
    if (!this.cell) return;
    if (this.cell.status !== CellStatus.RESERVED) return;
    const nomPrenom = this.cell.reserverName || this.cell.reservedBy || '';
    const reservedBy = this.cell.reservedBy || '';
    const planned = this.cell.plannedThawDate ? this.cell.plannedThawDate.substring(0,10) : '';
    const patch: any = {};
    if (nomPrenom) patch.nomPrenom = nomPrenom;
    if (reservedBy) patch.reservedBy = reservedBy;
    if (planned) patch.dateDecongePrevue = planned;
    if (Object.keys(patch).length) {
      this.reserveForm.patchValue(patch, { emitEvent: false });
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private initForms(): void {
    // Form pour modifier
    this.modifyForm = this.fb.group({
      identifiant: ['', [
        Validators.maxLength(64),
        Validators.pattern(/^[\w\-.]+$/)
      ]],
      // Les champs ci-dessous doivent être vides à l'ouverture (pas de valeurs par défaut)
      celluleLabel: ['', [Validators.maxLength(100)]],
      typeCellulaire: [''],
      newCellTypeName: [''], // Champ pour nouveau type cellulaire
      nbCellules: ['', [Validators.min(0)]],
      nbEchantillons: ['', [Validators.min(0)]],
      motsCles: [''],
      dateConge: [''],
      dateExpiration: [''],
      proprietaire: ['', [Validators.maxLength(100)]],
      commentaire: ['', Validators.maxLength(1000)]
    });

    // Form pour réserver
    this.reserveForm = this.fb.group({
      // Réservée pour: optionnel
      nomPrenom: ['', [Validators.maxLength(100)]],
      dateDecongePrevue: [''],
      // Réservée par: obligatoire
      reservedBy: ['', [Validators.required, Validators.maxLength(100)]]
    });

    // Form pour supprimer
    this.deleteForm = this.fb.group({
      confirmation: ['', []],
      viability: [null, [Validators.required, Validators.min(0), Validators.max(100)]]
    });

    // Préremplir avec les données existantes si disponibles
  // Ne pré-remplit pas pour laisser les champs vides = inchangé
  }

  private populateModifyForm(): void {
    if(!this.modifyForm || !this.existingCase) return;
    const ec = this.existingCase;
    // Utiliser directement le nom de la cellule depuis la base de données
    const cellName = this.cell?.name || '';
    
    this.modifyForm.patchValue({
      identifiant: ec.identifiant || '',
      // Afficher le nom actuel de la cellule
      celluleLabel: cellName,
      typeCellulaire: ec.typeCellulaire || '',
      // Afficher les valeurs actuelles des champs numériques
      nbCellules: ec.nbCellules || '',
      nbEchantillons: ec.nbEchantillons || '',
      motsCles: ec.motsCles?.length ? ec.motsCles.join(', ') : '',
      dateConge: ec.dateConge || '',
      dateExpiration: ec.dateExpiration || '',
      proprietaire: ec.proprietaire || '',
      commentaire: ec.commentaire || ''
    }, { emitEvent:false });
  }

  // Force nbCellules à 1 (fixé)
  // (nbCellules désormais éditable, plus de forçage)

  onEchantillonsChange(): void {
    // Validation personnalisée si nécessaire
  }

  private loadData(): void {
    // Charger les types de cellules et autres données si nécessaire
    this.loadCellTypes();
    this.loadOwners();
  }

  private loadCellTypes(): void {
    this.cellTypeService.getAll().pipe(takeUntil(this.destroy$)).subscribe({
      next: list => this.cellTypes = list,
      error: err => console.error('Erreur chargement cell types', err)
    });
  }

  private loadOwners(): void {
    // TODO: Charger depuis l'API
    this.owners = [];
  }

  private loadExistingCaseIfMissing(): void {
    if (this.existingCase || !this.cell || !this.boiteId) return;
    // tenter de reconstruire à partir des IDs
    this.cellApiService.getByBoxIdString(this.boiteId).pipe(
      takeUntil(this.destroy$),
      map(cells => cells.find(c => c.row === this.cell!.row && c.col === this.cell!.col))
    ).subscribe(cellResp => {
      if (!cellResp || !cellResp.cellDetailId) return;
      this.cellDetailApi.getById(cellResp.cellDetailId).pipe(takeUntil(this.destroy$)).subscribe(detail => {
        // Récupérer le nom du type cellulaire via service (si disponible)
        this.cellTypeService.getAll().pipe(takeUntil(this.destroy$)).subscribe(list => {
          const foundType = list.find(ct => ct.cellTypeId === cellResp.cellTypeId);
          this.existingCase = {
            id: detail.cellDetailId.toString(),
            identifiant: detail.identifiant,
            celluleLabel: this.celluleLabel,
            rackId: this.rackId,
            boiteId: this.boiteId,
            celluleId: this.celluleId,
            typeCellulaire: foundType?.name || '',
            // Ne pas appliquer de valeur par défaut; si le backend ne renvoie rien, laisser undefined
            nbCellules: (detail as any).nombreCell ?? undefined,
            nbEchantillons: detail.nbEchantillons ?? undefined,
            motsCles: detail.motCle ? detail.motCle.split(',').map(s=>s.trim()).filter(Boolean) : [],
            dateConge: detail.dateFrozen?.substring(0,10) || '',
            dateExpiration: detail.expiryDate?.substring(0,10) || '',
            proprietaire: detail.proprietaire,
            commentaire: detail.description || undefined,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          };
          this.populateModifyForm();
        });
      });
    });
  }

  // Si la case existante a été fournie sans commentaire mais que la cellule a un detailId, charger la description
  private ensureCommentLoaded(): void {
    // Si aucune case et pas encore de reconstruction, on attend loadExistingCaseIfMissing
    if (!this.existingCase && !this.cell) return;
    // Déterminer un detailId potentiel
    const detailId = this.existingCase ? parseInt(this.existingCase.id,10) : undefined;
    if (!this.existingCase || this.existingCase.commentaire || !detailId) return;
    this.cellDetailApi.getById(detailId).pipe(takeUntil(this.destroy$)).subscribe(d => {
      if (d?.description) {
        this.existingCase!.commentaire = d.description;
        if (this.modifyForm) {
          this.modifyForm.patchValue({ commentaire: d.description }, { emitEvent: false });
        }
      }
    });
  }

  setActiveTab(tab: 'modify' | 'reserve' | 'delete'): void {
    this.activeTab = tab;
    this.submitError = '';
  }

  isFieldInvalid(fieldName: string, form: FormGroup): boolean {
    const field = form.get(fieldName);
    return !!(field && field.invalid && (field.dirty || field.touched));
  }

  getFieldError(fieldName: string, form: FormGroup): string {
    const field = form.get(fieldName);
    if (field?.errors) {
      if (field.errors['maxlength']) return `Maximum ${field.errors['maxlength'].requiredLength} caractères.`;
      if (field.errors['min']) return `Valeur minimale: ${field.errors['min'].min}`;
      if (field.errors['pattern']) return 'Format invalide. Utilisez uniquement lettres, chiffres, tirets et points.';
    }
    return '';
  }

  getCharCount(fieldName: string, form: FormGroup): number {
    const value = form.get(fieldName)?.value || '';
    return value.toString().trim().length;
  }

  isDateOrderValid(form: FormGroup): boolean {
    const dateConge = form.get('dateConge')?.value;
    const dateExpiration = form.get('dateExpiration')?.value;
    
    if (!dateConge || !dateExpiration) return true;
    
    return new Date(dateExpiration) > new Date(dateConge);
  }

  isDeleteConfirmed(): boolean {
    return this.deleteForm.get('confirmation')?.value === 'SUPPRIMER';
  }

  onModifySubmit(): void {
  if (!this.canUpdate) { this.submitError = 'Permission UPDATE_CELL requise'; return; }
    if (this.isLoading || !this.isDateOrderValid(this.modifyForm)) return;
    if (!this.existingCase) { this.submitError = 'Aucune case existante.'; return; }

    const v = this.modifyForm.value;
    const fallback = this.existingCase;
    // Déterminer valeurs finales (vide => inchangé)
    const identifiant = (v.identifiant || '').trim() || fallback.identifiant;
    // Pour le nom de cellule, utiliser exactement ce que l'utilisateur a saisi, sinon le nom de la base de données
    const userCelluleName = (v.celluleLabel || '').trim();
    const celluleName = userCelluleName || (this.cell?.name || fallback.celluleLabel || '');
    const typeName = (v.typeCellulaire || '').trim();
  const motsClesStr = (v.motsCles || '').trim();
  const motsCles = motsClesStr ? motsClesStr.split(',').map((s:string)=>s.trim()).filter(Boolean) : fallback.motsCles;
    const dateConge = v.dateConge || fallback.dateConge;
    const nombreCell = v.nbCellules || fallback.nbCellules;
    const dateExpiration = v.dateExpiration || fallback.dateExpiration;
    const proprietaire = (v.proprietaire || '').trim() || fallback.proprietaire;
    const commentaire = (v.commentaire || '').trim() || fallback.commentaire;
  const nbCellulesInput = (this.modifyForm.get('nbCellules')?.value ?? '').toString().trim();
  const nbEchantillonsInput = (this.modifyForm.get('nbEchantillons')?.value ?? '').toString().trim();

    // Vérifier si quelque chose change réellement
    const somethingChanged = identifiant !== fallback.identifiant ||
      userCelluleName !== '' || // Si l'utilisateur a saisi un nom, considérer comme changement
      !!typeName ||
      motsCles.join(',') !== fallback.motsCles.join(',') ||
      dateConge !== fallback.dateConge ||
      dateExpiration !== fallback.dateExpiration ||
      proprietaire !== fallback.proprietaire ||
  commentaire !== fallback.commentaire ||
  // Considérer qu'il y a modification si l'utilisateur saisit une valeur numérique
  (nbCellulesInput !== '') || (nbEchantillonsInput !== '');
    if (!somethingChanged) { this.closeModal(); return; }

    this.isLoading = true; this.submitError='';

    // Récupérer la cellule backend pour IDs
    const boxIdNum = parseInt(this.boiteId.replace(/[^0-9]/g,''),10);
    this.cellApiService.getByBoxIdString(this.boiteId).pipe(
      map(cells => {
        // retrouver par position (row/col) ou label
        if (this.cell?.row && this.cell?.col) {
          return cells.find(c => c.row === this.cell!.row && c.col === this.cell!.col);
        }
        const pos = (this.cellPosition || fallback.celluleLabel.split('-').pop() || '').toString().toUpperCase();
        // Support formats: "row-col", legacy "A1"
        let row: number | undefined;
        let col: number | undefined;
        if (/^\d+-\d+$/.test(pos)) {
          const [r, c] = pos.split('-').map(n => parseInt(n, 10));
          row = r; col = c;
        } else if (/^[A-Z]\d+$/.test(pos)) {
          const letter = pos.charAt(0);
          col = parseInt(pos.slice(1), 10);
          row = letter.charCodeAt(0) - 64;
        }
        return (row && col) ? cells.find(c => c.row === row && c.col === col) : undefined;
      }),
      switchMap(existingCell => {
        if (!existingCell) { this.submitError='Cellule introuvable'; return of(null); }
        const detailId = existingCell.cellDetailId;
        const currentTypeId = existingCell.cellTypeId;
        // Observable pour type ID (si nouveau type saisi)
        const typeId$ = !typeName ? of(currentTypeId) : this.cellTypeService.getAll().pipe(
          switchMap(list => {
            const found = list.find(t => t.name.toLowerCase() === typeName.toLowerCase());
            if (found) return of(found.cellTypeId);
            return this.cellTypeService.create({ name: typeName }).pipe(map(r => r.cellTypeId));
          })
        );
        // Observable pour update détail si nécessaire
        const updateDetail$ = detailId ? this.cellDetailApi.getById(detailId).pipe(
          switchMap(detail => {
            // Ne pas forcer nbEchantillons à 1 si l'utilisateur laisse vide.
            const nbEchantillonsFinal = (this.modifyForm.get('nbEchantillons')?.value || '').toString().trim()
              ? Number(this.modifyForm.get('nbEchantillons')?.value)
              : (detail.nbEchantillons ?? this.existingCase?.nbEchantillons);
            const nombreCellFinal = (this.modifyForm.get('nbCellules')?.value || '').toString().trim()
              ? Number(this.modifyForm.get('nbCellules')?.value)
              : (detail.nombreCell ?? this.existingCase?.nbCellules);
            const newReq = {
              motCle: motsCles.join(', '),
              dateFrozen: dateConge,
              expiryDate: dateExpiration,
              identifiant: identifiant,
              nombreCell: nombreCellFinal,
              nbEchantillons: nbEchantillonsFinal,
              proprietaire: proprietaire,
              description: commentaire || detail.description || undefined
            };
            const changed = newReq.motCle !== detail.motCle ||
              newReq.dateFrozen !== detail.dateFrozen || newReq.expiryDate !== detail.expiryDate ||
              newReq.identifiant !== detail.identifiant || newReq.proprietaire !== detail.proprietaire ||
              newReq.description !== detail.description;
            // Inclure les champs numériques dans la détection de changement
            const numericChanged = (typeof newReq.nombreCell === 'number' && newReq.nombreCell !== detail.nombreCell) ||
              (typeof newReq.nbEchantillons === 'number' && newReq.nbEchantillons !== detail.nbEchantillons);
            const shouldUpdate = changed || numericChanged;
            return shouldUpdate ? this.cellDetailApi.update(detailId!, newReq) : of(detail);
          })
        ) : of(null);
        return forkJoin({ typeId: typeId$, detail: updateDetail$, existingCell: of(existingCell) });
      }),
      switchMap(res => {
        if (!res) return of(null);
        const typeId = res.typeId ?? res.existingCell.cellTypeId;
        const detailId = res.existingCell.cellDetailId;
        // Mettre à jour la cellule si typeId a changé OU si le nom a changé
        const needsCellUpdate = typeId !== res.existingCell.cellTypeId || 
          (userCelluleName !== '' && celluleName !== res.existingCell.name);
        if (needsCellUpdate) {
          const req = { 
            row: res.existingCell.row, 
            col: res.existingCell.col, 
            state: res.existingCell.state, 
            boxId: boxIdNum, 
            cellTypeId: typeId, 
            cellDetailId: detailId,
            name: celluleName // Utiliser le nom saisi par l'utilisateur
          } as any;
          return this.cellApiService.updateByPosition(res.existingCell.row, res.existingCell.col, boxIdNum, req).pipe(map(updated => ({ updated, res })));
        }
        return of({ updated: res.existingCell, res });
      }),
      finalize(()=> this.isLoading=false),
      takeUntil(this.destroy$)
    ).subscribe({
      next: out => {
        if (!out) return;
        const updatedCase: Case = {
          ...this.existingCase!,
          identifiant,
          celluleLabel: celluleName, // Mettre à jour le nom de la cellule
          typeCellulaire: typeName || this.existingCase!.typeCellulaire,
          motsCles,
          dateConge,
          dateExpiration,
          proprietaire,
          commentaire: commentaire || undefined,
          updatedAt: new Date().toISOString()
        };
        this.caseModified.emit(updatedCase);
        
        // Déclencher le rafraîchissement automatique des cellules
        this.autoRefreshService.triggerCellRefresh('update', updatedCase.id);
        
        this.closeModal();
      },
      error: err => { this.submitError = err?.error?.message || 'Erreur modification'; }
    });
  }

  onReserveSubmit(): void {
  if (!this.canUpdate) { this.submitError = 'Permission UPDATE_CELL requise'; return; }
    if (this.reserveForm.invalid || this.isLoading) {
      return;
    }

    const formValue = this.reserveForm.value;
    this.isLoading = true;
    this.submitError = '';

    if (!this.cell?.id) {
      this.submitError = 'Erreur: ID de cellule manquant';
      this.isLoading = false;
      return;
    }

    // Appel API pour réserver la cellule
    const boxIdNum = parseInt(this.boiteId.replace(/[^0-9]/g, ''), 10);

    // Étape 1: récupérer la cellule existante pour conserver éventuellement cellDetailId
    this.cellApiService.getByBoxIdString(this.boiteId).pipe(
      map(cells => cells.find(c => c.row === this.cell!.row && c.col === this.cell!.col)),
      switchMap(existing => {
  // debug supprimé
        if (!existing) {
          this.submitError = 'Cellule introuvable dans la boîte (row/col).';
          return of(null as any); // stop chain
        }
        // Adaptation stricte aux exigences backend: cellTypeId & cellDetailId requis
  // debug supprimé

        return this.ensureCellTypeAndDetail(existing, formValue).pipe(
          switchMap(ids => {
            const request: any = {
              row: this.cell!.row!,
              col: this.cell!.col!,
              state: CellState.RESERVED,
              boxId: boxIdNum,
              cellTypeId: ids.cellTypeId,
              cellDetailId: ids.cellDetailId,
              reserverName: formValue.nomPrenom?.trim() || undefined,
              reservedBy: formValue.reservedBy?.trim() || undefined,
              name: existing.name // Préserver le nom de la cellule lors de la réservation
            };
            // debug supprimé
            return this.cellApiService.updateByPosition(this.cell!.row!, this.cell!.col!, boxIdNum, request);
          })
        );
      })
    ).pipe(
      finalize(() => this.isLoading = false),
      takeUntil(this.destroy$)
    ).subscribe({
      next: (updatedCell) => {
        if (!updatedCell) {
          return; // guard: aborted earlier
        }
        // Convertir CellResponse vers CellDTO
        const cellDTO: CellDTO = {
          id: updatedCell.cellId,
          // Global numeric label: "row-col"
          label: `${updatedCell.row}-${updatedCell.col}`,
          status: CellStatus.RESERVED,
          row: updatedCell.row,
          col: updatedCell.col,
          reserverName: formValue.nomPrenom,
          reservedBy: formValue.reservedBy,
          plannedThawDate: formValue.dateDecongePrevue,
          // createBy (saisi par) laissé au backend/audit; non forcé ici
          commentaire: 'Réservé via interface'
        };
        
        // Émettre l'événement pour mettre à jour l'UI
        this.cellEventBus.emitCellReserved(cellDTO);
        this.caseReserved.emit(cellDTO);
        
        // Déclencher le rafraîchissement automatique des cellules
        this.autoRefreshService.triggerCellRefresh('update', cellDTO.id);
        
        this.closeModal();
        // Toast de succès (optionnel)
  this.toast.success('Cellule réservée');
      },
      error: (error) => {
  console.error('Erreur lors de la réservation:', error);
  this.submitError = `Échec de la réservation: ${error?.error?.message || error?.message || 'Veuillez réessayer.'}`;
      }
    });
  }

  // (fallback auto-creation supprimé à la demande; la logique backend sera adaptée)
  private ensureCellTypeAndDetail(existing: any, reserveFormValue: any) {
    const hasType = existing?.cellTypeId != null;
    const hasDetail = existing?.cellDetailId != null;
    // Si déjà les deux IDs, on retourne directement
    if (hasType && hasDetail) {
      return of({ cellTypeId: existing.cellTypeId, cellDetailId: existing.cellDetailId });
    }

    // Préparer observables pour type et detail
    const type$ = hasType ? of(existing.cellTypeId) : this.cellTypeService.getAll().pipe(
      switchMap(list => {
        const found = list.find(t => t.name === 'GENERIC');
        if (found) return of(found.cellTypeId);
        return this.cellTypeService.create({ name: 'GENERIC' }).pipe(map(r => r.cellTypeId));
      })
    );

    const label = this.celluleLabel || `${this.cell?.row}-${this.cell?.col}`;
  const now = new Date();
  const thaw = reserveFormValue?.dateDecongePrevue ? new Date(reserveFormValue.dateDecongePrevue) : undefined;
    const detail$ = hasDetail ? of(existing.cellDetailId) : this.cellDetailApi.create({
      motCle: 'reservation',
      dateFrozen: now.toISOString(),
      expiryDate: thaw ? thaw.toISOString() : now.toISOString(),
      identifiant: `RESERVE-${label}`,
      nombreCell: 1,
      nbEchantillons: 1,
      proprietaire: reserveFormValue?.nomPrenom || 'inconnu'
    }).pipe(map(r => r.cellDetailId));

    return forkJoin({ cellTypeId: type$, cellDetailId: detail$ });
  }

  onDeleteSubmit(): void {
  if (!this.canDelete) { this.submitError = 'Permission DELETE_CELL requise'; return; }
    if (!this.isDeleteConfirmed() || this.deleteForm.invalid || this.isLoading) return;
    if (!this.cell) return;

    this.isLoading = true;
    this.submitError = '';

    const boxIdNum = parseInt(this.boiteId.replace(/[^0-9]/g, ''), 10);
    const targetRow = this.cell.row!;
    const targetCol = this.cell.col!;
    const label = `${targetRow}-${targetCol}`;
    // Utiliser directement l'endpoint backend /api/cells/position (DELETE) qui gère la logique.
    const viability = this.deleteForm.get('viability')?.value as number;
  this.cellApiService.deleteContentByPosition(targetRow, targetCol, boxIdNum, viability).pipe(
      finalize(() => this.isLoading = false),
      takeUntil(this.destroy$)
    ).subscribe({
      next: () => {
        this.cellEventBus.emitCellDeleted({
          id: `${boxIdNum}-${label}`,
          label,
          status: CellStatus.EMPTY,
          row: targetRow,
          col: targetCol
        });
        this.caseDeleted.emit(`${boxIdNum}-${label}`);
        
        // Déclencher le rafraîchissement automatique des cellules
        this.autoRefreshService.triggerCellRefresh('delete', `${boxIdNum}-${label}`);
        
        this.toast.success('Case supprimée');
        this.closeModal();
      },
  error: (err: any) => {
        console.error('Erreur suppression case', err);
        // FALLBACK: parfois le backend renvoie 500 alors que la suppression a bien eu lieu.
        // On revérifie l'état de la cellule; si déjà EMPTY (ou plus de cellDetailId), on considère succès.
        this.cellApiService.getByBoxIdString(this.boiteId).pipe(takeUntil(this.destroy$)).subscribe(list => {
          const after = list.find(c => c.row === targetRow && c.col === targetCol && c.boxId === boxIdNum);
          if (after && after.state === CellState.EMPTY && !after.cellDetailId && !after.cellTypeId) {
            this.cellEventBus.emitCellDeleted({
              id: `${boxIdNum}-${label}`,
              label,
              status: CellStatus.EMPTY,
              row: targetRow,
              col: targetCol
            });
            this.caseDeleted.emit(`${boxIdNum}-${label}`);
            // Pas d'alert pour éviter double popup; fermer silencieusement
            this.closeModal();
          } else {
            this.submitError = err?.error?.message || 'Erreur lors de la suppression logique';
          }
        });
      }
    });
  }

  async onCancelReservation(): Promise<void> {
  if (!this.canUpdate) { this.submitError = 'Permission UPDATE_CELL requise'; return; }
    if (!this.isReserved || this.isLoading) return;
    const confirmed = await this.popup.confirm('Confirmer l\'annulation de la réservation ?', 'Confirmation', false);
    if (!confirmed) return;
    if (!this.cell) { this.submitError = 'Cellule inconnue'; return; }
    this.isLoading = true; this.submitError='';
    const boxIdNum = parseInt(this.boiteId.replace(/[^0-9]/g,'') || '0',10);
    this.cellApiService.getByBoxIdString(this.boiteId).pipe(
      map(cells => cells.find(c => c.row === this.cell!.row && c.col === this.cell!.col)),
      switchMap(existing => {
        if (!existing) { this.submitError='Cellule introuvable'; return of(null); }
        if (!existing.cellTypeId || !existing.cellDetailId) {
          // si absence d'IDs, on ne peut pas restaurer FULL proprement -> on repasse à EMPTY
          const reqEmpty:any = { row: existing.row, col: existing.col, state: CellState.EMPTY, boxId: boxIdNum };
          return this.cellApiService.updateByPosition(existing.row, existing.col, boxIdNum, reqEmpty).pipe(map(r=>({updated:r, becameEmpty:true})));
        }
        const req:any = { row: existing.row, col: existing.col, state: CellState.FULL, boxId: boxIdNum, cellTypeId: existing.cellTypeId, cellDetailId: existing.cellDetailId, name: existing.name };
        return this.cellApiService.updateByPosition(existing.row, existing.col, boxIdNum, req).pipe(map(r=>({updated:r, becameEmpty:false})));
      }),
      finalize(()=> this.isLoading=false),
      takeUntil(this.destroy$)
    ).subscribe({
      next: res => {
        if (!res) return;
        const dto: CellDTO = {
          id: res.updated.cellId,
          label: `${res.updated.row}-${res.updated.col}`,
          status: res.becameEmpty ? CellStatus.EMPTY : CellStatus.FULL,
          row: res.updated.row,
          col: res.updated.col
        };
        this.cellEventBus.emitCellUpdated(dto);
        
        // Déclencher le rafraîchissement automatique des cellules
        this.autoRefreshService.triggerCellRefresh('update', dto.id);
        
        this.closeModal();
      },
      error: err => { this.submitError = err?.error?.message || 'Annulation impossible'; }
    });
  }

  async onBackdropClick(): Promise<void> {
    const currentForm = this.getCurrentForm();
    if (currentForm.dirty && !this.isLoading) {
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

  private getCurrentForm(): FormGroup {
    switch (this.activeTab) {
      case 'modify': return this.modifyForm;
      case 'reserve': return this.reserveForm;
      case 'delete': return this.deleteForm;
      default: return this.modifyForm;
    }
  }

  // Méthodes pour gérer les types cellulaires
  onCellTypeChange(event: Event): void {
    const target = event.target as HTMLSelectElement;
    const value = target.value;
    
    if (value === '__nouveau__') {
      this.showNewCellTypeInput = true;
      this.modifyForm.patchValue({ typeCellulaire: '' });
      this.modifyForm.get('newCellTypeName')?.setValidators([Validators.required, Validators.maxLength(100)]);
      this.modifyForm.get('newCellTypeName')?.updateValueAndValidity();
    } else {
      this.showNewCellTypeInput = false;
      this.modifyForm.get('newCellTypeName')?.clearValidators();
      this.modifyForm.get('newCellTypeName')?.updateValueAndValidity();
      this.modifyForm.patchValue({ newCellTypeName: '' });
    }
  }

  saveNewCellType(): void {
    const newTypeName = this.modifyForm.get('newCellTypeName')?.value?.trim();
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
    this.cellTypeService.create({ name: newTypeName }).pipe(
      takeUntil(this.destroy$)
    ).subscribe({
      next: (newType) => {
        // Ajouter le nouveau type à la liste
        this.cellTypes.push(newType);
        this.cellTypes.sort((a, b) => a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' }));
        
        // Sélectionner le nouveau type et masquer le champ de saisie
        this.modifyForm.patchValue({ 
          typeCellulaire: newType.name,
          newCellTypeName: ''
        });
        this.showNewCellTypeInput = false;
        this.modifyForm.get('newCellTypeName')?.clearValidators();
        this.modifyForm.get('newCellTypeName')?.updateValueAndValidity();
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
    this.modifyForm.patchValue({ 
      typeCellulaire: '',
      newCellTypeName: ''
    });
    this.modifyForm.get('newCellTypeName')?.clearValidators();
    this.modifyForm.get('newCellTypeName')?.updateValueAndValidity();
  }

  getCellDisplayName(): string {
    // Retourner directement le nom de la cellule depuis la base de données
    if (this.cell?.name && this.cell.name.trim()) {
      return this.cell.name.trim();
    }
    return this.celluleLabel || 'Cellule inconnue';
  }

  private extractCleanCellName(fullName: string): string {
    // Extraire le nom propre sans les préfixes RACK, -ddssd-, etc.
    if (!fullName) return '';
    
    // Si le nom contient "hfhjfhjf" ou un nom similaire, le retourner directement
    // Patterns à ignorer: RACK, ddssd, nombres seuls, formats row-col
    const ignoredPatterns = ['RACK', 'ddssd', /^\d+$/, /^\d+-\d+$/];
    
    if (fullName.includes('-')) {
      const parts = fullName.split('-').map(p => p.trim()).filter(p => p.length > 0);
      
      // Chercher la partie qui ne correspond à aucun pattern ignoré
      for (const part of parts) {
        let shouldIgnore = false;
        for (const pattern of ignoredPatterns) {
          if (typeof pattern === 'string') {
            if (part.includes(pattern)) {
              shouldIgnore = true;
              break;
            }
          } else if (pattern instanceof RegExp) {
            if (pattern.test(part)) {
              shouldIgnore = true;
              break;
            }
          }
        }
        if (!shouldIgnore && part.length > 1) {
          return part;
        }
      }
    }
    
    // Si pas de tirets ou aucune partie valide trouvée, retourner le nom complet
    return fullName;
  }

  @HostListener('document:keydown', ['$event'])
  handleKeyboardEvent(event: KeyboardEvent): void {
    if (event.key === 'Escape' && !this.isLoading) {
      this.onBackdropClick();
    }
  }
}
