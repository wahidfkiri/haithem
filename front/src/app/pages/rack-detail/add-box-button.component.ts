import { Component, Output, EventEmitter, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-add-box-button',
  standalone: true,
  imports: [CommonModule],
  template: `
    <button 
      class="add-box-button"
      (click)="openModal()"
      [attr.aria-label]="'Ajouter une nouvelle boîte au rack'"
      title="Ajouter une boîte">
      <svg class="plus-icon" viewBox="0 0 20 20" fill="currentColor">
        <path fill-rule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clip-rule="evenodd" />
      </svg>
      Ajouter une boîte
    </button>
  `,
  styleUrls: ['./add-box-button.component.scss']
})
export class AddBoxButtonComponent {
  @Output() addBoxClick = new EventEmitter<void>();

  openModal(): void {
    this.addBoxClick.emit();
  }

  @HostListener('keydown', ['$event'])
  onKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      this.openModal();
    }
  }
}
