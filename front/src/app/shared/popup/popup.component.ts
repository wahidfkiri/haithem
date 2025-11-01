import { Component, EventEmitter, Input, Output, signal, AfterViewInit, ViewChild, ElementRef } from '@angular/core';
import { CommonModule, NgIf } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PopupData, PopupResult } from './popup.service';

@Component({
  selector: 'app-popup',
  standalone: true,
  imports: [CommonModule, FormsModule, NgIf],
  template: `
    <!-- Backdrop -->
    <div class="popup-backdrop" (click)="onBackdropClick()">
      
      <!-- Popup Content -->
      <div class="popup-content" (click)="$event.stopPropagation()" 
           [class.danger]="data?.isDanger">
        
        <!-- Header -->
        <div class="popup-header">
          <div class="popup-icon">
            <svg *ngIf="data?.type === 'alert'" viewBox="0 0 20 20" fill="currentColor">
              <path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clip-rule="evenodd" />
            </svg>
            <svg *ngIf="data?.type === 'confirm' && !data?.isDanger" viewBox="0 0 20 20" fill="currentColor">
              <path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clip-rule="evenodd" />
            </svg>
            <svg *ngIf="data?.type === 'confirm' && data?.isDanger" viewBox="0 0 20 20" fill="currentColor">
              <path fill-rule="evenodd" d="M9 2a1 1 0 000 2h2a1 1 0 100-2H9z" clip-rule="evenodd" />
              <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clip-rule="evenodd" />
            </svg>
            <svg *ngIf="data?.type === 'prompt'" viewBox="0 0 20 20" fill="currentColor">
              <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
            </svg>
          </div>
          <h3 class="popup-title">{{ data?.title }}</h3>
        </div>

        <!-- Body -->
        <div class="popup-body">
          <p class="popup-message">{{ data?.message }}</p>
          <div *ngIf="data?.expectedValue" class="confirm-hint" [class.ok]="isExpectedMatch()">
            <ng-container *ngIf="!isExpectedMatch(); else okTpl">
              Tapez <strong>{{ data?.expectedValue }}</strong> pour confirmer.
            </ng-container>
            <ng-template #okTpl>Valeur correcte.</ng-template>
          </div>
          
          <!-- Input pour prompt -->
          <div *ngIf="data?.type === 'prompt'" class="popup-input">
            <input 
              #inputRef
              [type]="data?.inputType || 'text'"
              [(ngModel)]="inputValue"
              [placeholder]="data?.inputPlaceholder || ''"
              class="form-input"
              (keydown.enter)="onConfirm()"
              (keydown.escape)="onCancel()">
          </div>
        </div>

        <!-- Actions -->
        <div class="popup-actions">
          <button 
            *ngIf="data?.type !== 'alert'"
            type="button" 
            class="popup-button secondary"
            (click)="onCancel()">
            {{ data?.cancelText || 'Annuler' }}
          </button>
          <button 
            type="button" 
            class="popup-button primary"
            [class.danger]="data?.isDanger"
            [disabled]="data?.expectedValue && !isExpectedMatch()"
            (click)="onConfirm()"
            [attr.aria-disabled]="data?.expectedValue && !isExpectedMatch()">
            {{ data?.confirmText || 'OK' }}
          </button>
        </div>

      </div>
    </div>
  `,
  styleUrls: ['./popup.component.scss']
})
export class PopupComponent implements AfterViewInit {
  @Input() data: PopupData | null = null;
  @Output() result = new EventEmitter<PopupResult>();
  @ViewChild('inputRef') inputRef?: ElementRef<HTMLInputElement>;

  inputValue = '';

  isExpectedMatch(): boolean {
    if(!this.data?.expectedValue) return true; // pas de contrainte
    if(this.data.expectedValueCaseSensitive) return this.inputValue === this.data.expectedValue;
    return this.inputValue.toLowerCase() === this.data.expectedValue.toLowerCase();
  }

  ngAfterViewInit() {
    // Initialiser la valeur de l'input pour les prompts
    if (this.data?.type === 'prompt' && this.data.inputValue) {
      this.inputValue = this.data.inputValue;
    }
    
    // Focus automatique sur l'input pour les prompts
    if (this.data?.type === 'prompt' && this.inputRef) {
      setTimeout(() => {
        this.inputRef?.nativeElement.focus();
        this.inputRef?.nativeElement.select();
      }, 100);
    }
  }

  onConfirm(): void {
    const result: PopupResult = {
      confirmed: true,
      value: this.data?.type === 'prompt' ? this.inputValue : undefined
    };
    this.result.emit(result);
  }

  onCancel(): void {
    const result: PopupResult = {
      confirmed: false
    };
    this.result.emit(result);
  }

  onBackdropClick(): void {
    // Fermer seulement si ce n'est pas une alerte (qui nécessite un clic explicite)
    if (this.data?.type !== 'alert') {
      this.onCancel();
    }
  }
}


