import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-rack-header-bar',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="rack-header">
      <div class="rack-info">
        <h1 class="rack-title">{{ rackName }}</h1>
        <p class="rack-subtitle">{{ totalBoxes }} {{ totalBoxes > 1 ? 'boîtes' : 'boîte' }}</p>
      </div>
      
      <div class="rack-controls">
        <!-- Recherche -->
        <div class="search-box">
          <input 
            type="text" 
            placeholder="Rechercher une boîte..."
            [(ngModel)]="searchTerm"
            (input)="onSearchChange()"
            class="search-input">
          <svg class="search-icon" viewBox="0 0 20 20" fill="currentColor">
            <path fill-rule="evenodd" d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z" clip-rule="evenodd" />
          </svg>
        </div>
        
        <!-- Filtres par chips -->
        <div class="filter-chips">
          <button 
            *ngFor="let filter of filters" 
            class="chip"
            [class.active]="filter.active"
            (click)="toggleFilter(filter.key)"
            [attr.aria-pressed]="filter.active">
            {{ filter.label }}
            <span *ngIf="filter.active" class="chip-check">✓</span>
          </button>
        </div>
        
        <!-- Tri -->
        <div class="sort-controls">
          <select 
            [(ngModel)]="selectedSort"
            (change)="onSortChange()"
            class="sort-select">
            <option value="name-asc">Nom (A→Z)</option>
            <option value="name-desc">Nom (Z→A)</option>
            <option value="lastUpdate">Dernière maj</option>
            <option value="vides-desc">+ Vides</option>
            <option value="pleins-desc">+ Pleines</option>
          </select>
        </div>

        <!-- Bouton Ajouter (affiché seulement si permission) -->
        <button 
          *ngIf="canCreateBox"
          class="add-box-button"
          (click)="onAddBoxClick()"
          [attr.aria-label]="'Ajouter une nouvelle boîte au rack ' + rackName"
          title="Ajouter une boîte">
          <svg class="plus-icon" viewBox="0 0 20 20" fill="currentColor">
            <path fill-rule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clip-rule="evenodd" />
          </svg>
          Ajouter une boîte
        </button>
      </div>
    </div>
  `,
  styleUrls: ['./rack-header-bar.component.scss']
})
export class RackHeaderBarComponent {
  @Input() rackName = '';
  @Input() totalBoxes = 0;
  @Input() canCreateBox = false; // contrôle d'affichage du bouton
  @Output() searchChange = new EventEmitter<string>();
  @Output() filterChange = new EventEmitter<string[]>();
  @Output() sortChange = new EventEmitter<string>();
  @Output() addBoxClick = new EventEmitter<void>();

  searchTerm = '';
  selectedSort = 'name-asc';
  
  filters = [
    { key: 'all', label: 'Toutes', active: true },
    { key: 'vides', label: 'Vides', active: false },
    { key: 'semi', label: 'Semi plaines', active: false },
    { key: 'pleines', label: 'Pleines', active: false }
  ];

  onSearchChange(): void {
    this.searchChange.emit(this.searchTerm);
  }

  toggleFilter(filterKey: string): void {
    if (filterKey === 'all') {
      // Si "Toutes" est sélectionné, désactiver les autres
      this.filters.forEach(f => f.active = f.key === 'all');
    } else {
      // Désactiver "Toutes" et basculer le filtre sélectionné
      const allFilter = this.filters.find(f => f.key === 'all');
      if (allFilter) allFilter.active = false;
      
      const targetFilter = this.filters.find(f => f.key === filterKey);
      if (targetFilter) targetFilter.active = !targetFilter.active;
      
      // Si aucun filtre spécifique n'est actif, réactiver "Toutes"
      const activeSpecificFilters = this.filters.filter(f => f.key !== 'all' && f.active);
      if (activeSpecificFilters.length === 0 && allFilter) {
        allFilter.active = true;
      }
    }
    
    const activeFilters = this.filters.filter(f => f.active).map(f => f.key);
    this.filterChange.emit(activeFilters);
  }

  onSortChange(): void {
    this.sortChange.emit(this.selectedSort);
  }

  onAddBoxClick(): void {
    this.addBoxClick.emit();
  }
}
