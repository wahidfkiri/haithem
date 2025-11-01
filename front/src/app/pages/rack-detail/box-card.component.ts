import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { IntegratedBox } from '../../domain/integrated-rack.service';
import { PopupService } from '../../shared/popup';
import { DonutComponent } from '../tanks-board/donut/donut.component';
import { PermissionService } from '../../core/services/permission.service';

@Component({
  selector: 'app-box-card',
  standalone: true,
  imports: [CommonModule, DonutComponent],
  template: `
    <div class="box-card" 
         (click)="onBoxClick()"
         [attr.aria-label]="getAriaLabel()"
         tabindex="0"
         (keydown.enter)="onBoxClick()"
         (keydown.space)="onBoxClick()">
      
      <!-- En-tête -->
      <div class="box-header">
        <h3 class="box-title">{{ box.name }}</h3>

      </div>
      
      <!-- Corps avec stats et donut -->
      <div class="box-body">
        <div class="box-stats">
          <div class="stat-row">
            <div class="stat-left">
              <span class="dot green"></span>
              <span class="stat-label">Puits vides</span>
            </div>
            <span class="stat-value">{{ box.counts.vides }}</span>
          </div>
          
          <div class="stat-row">
            <div class="stat-left">
              <span class="dot amber"></span>
              <span class="stat-label">Puits réservés</span>
            </div>
            <span class="stat-value">{{ box.counts.reserves }}</span>
          </div>
          
          <div class="stat-row">
            <div class="stat-left">
              <span class="dot red"></span>
              <span class="stat-label">Puits pleins</span>
            </div>
            <span class="stat-value">{{ box.counts.pleins }}</span>
          </div>
        </div>
        
        <!-- Donut chart remis à sa place -->
        <div class="donut-container">
          <app-donut
            [size]="30"
            [empty]="box.counts.vides"
            [full]="box.counts.pleins">
          </app-donut>
        </div>
      </div>
      
      <!-- Pied de carte avec bouton de suppression devant "Dernière maj" -->
      <div class="box-footer" *ngIf="box.lastUpdate">
        <span class="last-update">
          Dernière maj : {{ formatDate(box.lastUpdate) }}
        </span>
        <button 
          class="delete-btn-footer" 
          (click)="onDeleteBox($event)"
          title="Supprimer cette boîte"
          *ngIf="canDelete"
          [disabled]="!canDelete">
          🗑️
        </button>
        
      </div>
    </div>
  `,
  styleUrls: ['./box-card.component.scss']
})
export class BoxCardComponent {
  @Input() box!: IntegratedBox;
  @Input() tankId!: string;
  @Input() rackId!: string;
  @Output() deleteBox = new EventEmitter<string>();

  constructor(private router: Router, private popup: PopupService, private permissionService: PermissionService) {}

  getAriaLabel(): string {
    return `${this.box.name} — Vides ${this.box.counts.vides}, Réservés ${this.box.counts.reserves}, Pleins ${this.box.counts.pleins}`;
  }

  formatDate(isoDate: string): string {
    const date = new Date(isoDate);
    return date.toLocaleDateString('fr-FR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  onBoxClick(): void {
    // Validate box ID before navigation
    if (!this.box.id || this.box.id.includes('invalid-') || this.box.id === 'NaN') {
      console.warn('Cannot navigate to box with invalid ID:', this.box.id);
      return;
    }
    
    // Navigation vers la page des cellules avec la route correcte
  if (!this.permissionService.hasPermission('VIEW_BOX')) return;
  this.router.navigate(['/tanks', this.tankId, 'racks', this.rackId, 'boxes', this.box.id]);
  }

  async onDeleteBox(event: Event): Promise<void> {
  // Empêcher la propagation pour éviter la navigation
    event.stopPropagation();
  if (!this.canDelete) return;
    // Confirmation avec saisie SUPPRIMER
    const confirmed = await this.popup.confirmDangerWithText(
      `La suppression de la boîte "${this.box.name}" est définitive et supprimera toutes ses cellules.`,
      'SUPPRIMER',
      'Confirmation de suppression',
      'Supprimer définitivement'
    );
    if (confirmed) this.deleteBox.emit(this.box.id);
  }

  get canDelete(): boolean { return this.permissionService.hasPermission('DELETE_BOX'); }
}
