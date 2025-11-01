import { Component, Input, Output, EventEmitter, OnInit, OnDestroy, ElementRef, ViewChild, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { Subject, takeUntil } from 'rxjs';
import { IntegratedRackService, IntegratedBox } from '../../domain/integrated-rack.service';
import { formatValidator, maxLengthTrimValidator } from '../../domain/form-validators';
import { PopupService } from '../../shared/popup';
import { PermissionService } from '../../core/services/permission.service';

export interface BoxCreatedEvent {
  box: IntegratedBox; // Le type IntegratedBox sera passé
  shouldHighlight: boolean;
}

@Component({
  selector: 'app-add-box-modal',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <!-- Backdrop -->
    <div class="modal-backdrop" (click)="onBackdropClick()">
      
      <!-- Modal Content -->
      <div class="modal-content" (click)="$event.stopPropagation()">
        
        <!-- Header -->
        <div class="modal-header">
          <h2 class="modal-title">Ajouter une boîte</h2>
          <p class="modal-subtitle">Renseignez le nom et le format (lignes × colonnes).</p>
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
        <form [formGroup]="boxForm" (ngSubmit)="onSubmit()" class="modal-form">
          
          <!-- Nom de la boîte -->
          <div class="form-field">
            <label for="boxName" class="field-label">
              Nom de la boîte <span class="required">*</span>
            </label>
            <div class="input-wrapper">
              <input 
                #nameInput
                id="boxName"
                type="text"
                formControlName="name"
                class="form-input"
                [class.error]="isFieldInvalid('name')"
                placeholder="Boite 7"
                maxlength="40"
                autocomplete="off">
              <div class="char-counter">
                {{ getCharCount() }}/40
              </div>
            </div>
            <div *ngIf="isFieldInvalid('name')" class="error-message" role="alert">
              {{ getFieldError('name') }}
            </div>
          </div>

          <!-- Format de la boîte -->
          <div class="form-field">
            <label for="boxFormat" class="field-label">
              Format de la boîte <span class="required">*</span>
            </label>
            
            <!-- Préréglages -->
            <div class="format-presets">
              <button 
                *ngFor="let preset of formatPresets"
                type="button"
                class="preset-chip"
                [class.active]="selectedPreset === preset.value"
                (click)="selectPreset(preset)"
                [attr.aria-label]="'Format ' + preset.label">
                {{ preset.label }}
              </button>
            </div>

            <!-- Saisie libre -->
            <div class="input-wrapper">
              <input 
                id="boxFormat"
                type="text"
                formControlName="format"
                class="form-input"
                [class.error]="isFieldInvalid('format')"
                [class.preset-active]="isPresetActive"
                placeholder="ex. 4x6"
                autocomplete="off">
              <div *ngIf="normalizedFormat" class="format-preview">
                {{ normalizedFormat }}
              </div>
            </div>
            
            <div class="helper-text">
              Formats rapides : 3×3, 7×7, 9×9.<br>
              Format spécifique : '4x6', '3x8', …
            </div>
            
            <div *ngIf="isFieldInvalid('format')" class="error-message" role="alert">
              {{ getFieldError('format') }}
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
              [disabled]="boxForm.invalid || isLoading || !permissionService.hasPermission('CREATE_BOX')"
              [attr.title]="permissionService.hasPermission('CREATE_BOX') ? 'Créer la boîte' : 'Permission CREATE_BOX requise'">
              <span *ngIf="isLoading" class="loading-spinner"></span>
              {{ isLoading ? 'Création...' : 'Créer la boîte' }}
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
  styleUrls: ['./add-box-modal.component.scss']
})
export class AddBoxModalComponent implements OnInit, OnDestroy {
  @Output() close = new EventEmitter<void>();
  @Output() boxCreated = new EventEmitter<BoxCreatedEvent>();
  
  @Input() rackId = '';
  
  @ViewChild('nameInput') nameInput!: ElementRef<HTMLInputElement>;
  
  private destroy$ = new Subject<void>();
  
  boxForm!: FormGroup;
  isLoading = false;
  submitError = '';
  selectedPreset = '';
  normalizedFormat = '';
  
  formatPresets = [
    { value: '3x3', label: '3×3' },
    { value: '7x7', label: '7×7' },
    { value: '9x9', label: '9×9' }
  ];

  constructor(
    private fb: FormBuilder,
    private rackService: IntegratedRackService,
    private popup: PopupService,
  public permissionService: PermissionService
  ) {
    this.initForm();
  }

  ngOnInit(): void {
    // Focus sur le premier champ
    setTimeout(() => {
      this.nameInput?.nativeElement?.focus();
    }, 100);

    // Surveiller les changements de format pour la preview
    this.boxForm.get('format')?.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(value => {
        this.updateFormatPreview(value);
        this.updateSelectedPreset(value);
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private initForm(): void {
    this.boxForm = this.fb.group({
      name: ['', [
        Validators.required,
        maxLengthTrimValidator(40)
      ]],
      format: ['', [
        Validators.required,
        formatValidator
      ]]
    });
  }

  selectPreset(preset: { value: string; label: string }): void {
    this.selectedPreset = preset.value;
    this.boxForm.patchValue({ format: preset.value });
  }

  get isPresetActive(): boolean {
    return this.selectedPreset !== '';
  }

  private updateFormatPreview(value: string): void {
    if (!value) {
      this.normalizedFormat = '';
      return;
    }

    const result = this.validateFormat(value);
    if (result.valid && result.rows && result.cols) {
      this.normalizedFormat = this.normalizeFormat(result.rows, result.cols);
    } else {
      this.normalizedFormat = '';
    }
  }

  private updateSelectedPreset(value: string): void {
    const matchingPreset = this.formatPresets.find(p => p.value === value);
    this.selectedPreset = matchingPreset?.value || '';
  }

  getCharCount(): number {
    const name = this.boxForm.get('name')?.value || '';
    return name.trim().length;
  }

  isFieldInvalid(fieldName: string): boolean {
    const field = this.boxForm.get(fieldName);
    return !!(field && field.invalid && (field.dirty || field.touched));
  }

  getFieldError(fieldName: string): string {
    const field = this.boxForm.get(fieldName);
    if (!field || !field.errors) return '';

    if (field.errors['required']) return 'Champ requis';
    if (field.errors['maxlength']) return `Maximum ${field.errors['maxlength'].requiredLength} caractères`;
    if (field.errors['format']) return field.errors['format'].message;
    
    return 'Erreur de validation';
  }

  onSubmit(): void {
    if (this.boxForm.invalid || this.isLoading) return;
  if (!this.permissionService.hasPermission('CREATE_BOX')) { this.submitError = 'Permission CREATE_BOX requise'; return; }

    const formValue = this.boxForm.value;
    const formatResult = this.validateFormat(formValue.format);
    
    if (!formatResult.valid || !formatResult.rows || !formatResult.cols) {
      this.submitError = 'Format invalide';
      return;
    }

    const payload = {
      name: formValue.name.trim(),
      rows: formatResult.rows,
      cols: formatResult.cols
    };

    this.isLoading = true;
    this.submitError = '';

    this.rackService.createBox(this.rackId, payload)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (box) => {
          this.boxCreated.emit({ box, shouldHighlight: true });
          this.closeModal();
        },
        error: (error) => {
          this.isLoading = false;
          if (error.status === 409) {
            this.submitError = error.error?.message || 'Ce nom existe déjà dans ce rack.';
          } else {
            this.submitError = 'La création a échoué. Réessayez.';
          }
        }
      });
  }

  async onBackdropClick(): Promise<void> {
    if (this.boxForm.dirty && !this.isLoading) {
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

  // Validation du format de boîte (copiée de BoxService)
  private validateFormat(format: string): { valid: boolean; rows?: number; cols?: number; error?: string } {
    if (!format || !format.trim()) {
      return { valid: false, error: 'Format requis' };
    }

    // Regex pour parser le format: accepte "4x6", "4X6", "4*6", "4-6", etc.
    const formatRegex = /^\s*(\d+)\s*([xX\*\-])\s*(\d+)\s*$/;
    const match = format.trim().match(formatRegex);

    if (!match) {
      return {
        valid: false,
        error: 'Format invalide. Exemple : 3x3, 4x6…'
      };
    }

    const rows = parseInt(match[1], 10);
    const cols = parseInt(match[3], 10);

    // Validation des bornes
    if (rows < 1 || rows > 12 || cols < 1 || cols > 12) {
      return {
        valid: false,
        error: 'Le format doit être entre 1 et 12 lignes/colonnes.'
      };
    }

    return { valid: true, rows, cols };
  }

  // Normalisation du format pour affichage (copiée de BoxService)
  private normalizeFormat(rows: number, cols: number): string {
    return `${rows}×${cols}`;
  }
}
