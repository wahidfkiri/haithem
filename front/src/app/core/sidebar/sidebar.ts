import { Component, computed, signal, OnInit, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import { IntegratedTankService } from '../../domain/integrated-tank.service';
import { Tank } from '../../domain/models';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.scss'
})
export class SidebarComponent implements OnInit, OnDestroy {
  private tankService = inject(IntegratedTankService);
  private destroy$ = new Subject<void>();
  
  // Signals pour les données
  tanks = signal<Tank[]>([]);
  loading = signal(false);
  error = signal<string | null>(null);
  
  private readonly MAX_RACKS = 6;

  currentDate = {
    day: new Date().getDate().toString(),
    month: new Date().toLocaleDateString('fr-FR', { month: 'short' }),
    year: new Date().getFullYear().toString()
  };

  ngOnInit(): void {
    this.loadTanks();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private loadTanks(): void {
    this.loading.set(true);
    this.error.set(null);
    
    this.tankService.getTanks().pipe(
      takeUntil(this.destroy$)
    ).subscribe({
      next: (tanks: Tank[]) => {
        this.tanks.set(tanks);
        this.loading.set(false);
      },
      error: (error: any) => {
        console.error('Error loading tanks:', error);
        this.error.set('Erreur lors du chargement des tanks');
        this.loading.set(false);
        // Fallback to empty array
        this.tanks.set([]);
      }
    });
  }

  get totalTanks() {
    return this.tanks().length;
  }

  get totalRacks() {
    const tanks = this.tanks();
    return tanks.reduce((acc, tank) => acc + tank.racks.length, 0);
  }

  get totalBoxes() {
    const tanks = this.tanks();
    return tanks.reduce((acc, tank) => 
      acc + tank.racks.reduce((rackAcc, rack) => rackAcc + rack.boxes.length, 0), 0);
  }

  get totalCells() {
    const tanks = this.tanks();
    return tanks.reduce((acc, tank) =>
      acc + tank.racks.reduce((rackAcc, rack) =>
        rackAcc + rack.boxes.reduce((boxAcc, box) => boxAcc + box.cells.length, 0), 0), 0);
  }

  get fullCells() {
    return this.countCellsByStatus('plein');
  }

  get emptyCells() {
    return this.countCellsByStatus('vide');
  }

  get canAddRack(): boolean {
    const tanks = this.tanks();
    if (tanks.length === 0) return false;
    
    // Vérifier si au moins un tank peut accepter un nouveau rack
    return tanks.some(tank => tank.racks.length < this.MAX_RACKS);
  }

  private countCellsByStatus(status: string): number {
    const tanks = this.tanks();
    return tanks.reduce((acc, tank) =>
      acc + tank.racks.reduce((rackAcc, rack) =>
        rackAcc + rack.boxes.reduce((boxAcc, box) =>
          boxAcc + box.cells.filter(cell => cell.status === status).length, 0), 0), 0);
  }

  get puitsStats() {
    return {
      pleins: this.countCellsByStatus('plein'),
      reserves: this.countCellsByStatus('reserve'),
      vides: this.countCellsByStatus('vide')
    };
  }

  get boitesStats() {
    const tanks = this.tanks();
    let pleines = 0, reserves = 0, vides = 0;
    
    tanks.forEach(tank => {
      tank.racks.forEach(rack => {
        rack.boxes.forEach(box => {
          const fullCells = box.cells.filter(c => c.status === 'plein').length;
          const emptyCells = box.cells.filter(c => c.status === 'vide').length;
          const reserveCells = box.cells.filter(c => c.status === 'reserve').length;
          
          if (fullCells === box.cells.length) pleines++;
          else if (emptyCells === box.cells.length) vides++;
          else reserves++;
        });
      });
    });
    
    return { pleines, reserves, vides };
  }

  get expiringSoonCount() {
    // TODO: Implémenter avec de vraies données API
    return 0;
  }

  onAddTank() {
    console.log('Add tank functionality not implemented with API integration');
  }

  onAddRack() {
    console.log('Add rack functionality not implemented with API integration');
  }

  onAddItem() {
    console.log('Add item functionality not implemented with API integration');
  }

  // Méthodes legacy pour compatibilité
  addRack() {
    this.onAddRack();
  }

  addTank() {
    this.onAddTank();
  }
}
