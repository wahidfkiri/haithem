import { Component, Input, Output, EventEmitter, computed, signal, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import type { Rack, Box, OldCellStatus } from '../../domain/models';
import { BoxCardComponent } from './box-card/box-card.component';
import { PopupService } from '../../shared/popup';

@Component({
  selector: 'app-rack-row',
  standalone: true,
  imports: [CommonModule, BoxCardComponent],
  templateUrl: './rack-row.html',
  styleUrl: './rack-row.scss'
})
export class RackRowComponent {
  @Input() rack!: Rack;
  @Input() tankId!: string;
  // Permissions
  @Input() canViewBoxes: boolean = true;
  @Input() canDeleteRack: boolean = false;
  @Output() deleteRack = new EventEmitter<string>();

  constructor(private router: Router, private popup: PopupService) {}

  // Vérifier si ce rack spécifique est vide (pas de boîtes)
  get isRackEmpty(): boolean {
    return !this.rack?.boxes || this.rack.boxes.length === 0;
  }

  // Méthode pour supprimer le rack
  async onDeleteRack(event: Event): Promise<void> {
    event.stopPropagation(); // Empêcher la propagation
  if (!this.canDeleteRack) return; // Guard: pas de permission
    
    const confirmed = await this.popup.confirmDangerWithText(
      `Êtes-vous sûr de vouloir supprimer le rack "${this.rack.name}" ?\nCette action est irréversible.`,
      'SUPPRIMER',
      'Confirmation de suppression',
      'Supprimer définitivement'
    );
    if (confirmed) {
      this.deleteRack.emit(this.rack.id);
    }
  }

  // Pagination par groupes de 3
  pageOffset = 0;

  // Determine device type based on current window width
  getDeviceType(width: number = window.innerWidth): 'desktop' | 'tablet' | 'mobile' {
    if (width > 1400) return 'desktop';
    if (width > 600) return 'tablet';
    return 'mobile';
  }

  // Number of boxes per page depending on device type
  boxesPerPage(): number {
    const type = this.getDeviceType();
    // Show 2 boxes on desktop and tablet, 1 on mobile
    if (type === 'desktop') return 2;
    if (type === 'tablet') return 2;
    return 1; // mobile
  }

  // Handle window resize to keep pagination consistent
  @HostListener('window:resize')
  onWindowResize() {
    const total = this.rack?.boxes?.length ?? 0;
    const bpp = this.boxesPerPage();
    // Clamp pageOffset within new bounds
    const maxOffset = Math.max(0, total - bpp);
    if (this.pageOffset > maxOffset) {
      this.pageOffset = maxOffset;
    }
  }

  // Méthodes de pagination
  prev() {
    if (this.pageOffset > 0) {
      this.page(-1);
    }
  }

  next() {
    if (this.pageOffset < this.maxOffset()) {
      this.page(1);
    }
  }

  idx(): number {
  // Use ceil to correctly map offsets that are not exact multiples of boxesPerPage
  // Example: total=5, bpp=3 -> offsets: 0 (page 0), 2 (last page). With floor(2/3)=0 → wrong.
  // Ceil(2/3)=1 → correct page index.
  const bpp = this.boxesPerPage();
  if (bpp <= 0) return 0;
  return Math.ceil(this.pageOffset / bpp);
  }

  end(): number {
    const total = this.rack?.boxes?.length ?? 0;
  const bpp = this.boxesPerPage();
  if (total <= bpp) return 0; // Une seule page si <= boxesPerPage
  return Math.ceil(total / bpp) - 1;
  }

  pageBoxes(): Box[] {
    if (!this.rack?.boxes) return [];
  const bpp = this.boxesPerPage();
  return this.rack.boxes.slice(this.pageOffset, this.pageOffset + bpp);
  }

  page(dir: number) {
    // Move by one item per click and clamp within bounds
    const step = dir > 0 ? 1 : -1;
    this.pageOffset = Math.min(this.maxOffset(), Math.max(0, this.pageOffset + step));
  }

  count(box: Box, status: OldCellStatus): number {
    return box.cells.filter(c => c.status === status).length;
  }

  dash(box: Box, status: OldCellStatus): string {
    const total = box.cells.length;
    const count = this.count(box, status);
    const percent = total > 0 ? (count / total) * 100 : 0;
    const circumference = 2 * Math.PI * 16;
    const dashLength = (percent / 100) * circumference;
    return `${dashLength} ${circumference - dashLength}`;
  }

  // États pour l'accessibilité
  get hasPrev(): boolean {
    return this.pageOffset > 0;
  }

  get hasNext(): boolean {
    return this.pageOffset < this.maxOffset();
  }

  get currentIndex(): number {
    return this.idx() + 1; // 1-based
  }

  get totalPages(): number {
    const total = this.rack?.boxes?.length ?? 0;
  const bpp = this.boxesPerPage();
  return Math.max(1, Math.ceil(total / bpp));
  }

  private maxOffset(): number {
    const total = this.rack?.boxes?.length ?? 0;
    const bpp = this.boxesPerPage();
    return Math.max(0, total - bpp);
  }

  @HostListener('keydown', ['$event'])
  onKeyDown(event: KeyboardEvent) {
    // Navigation clavier uniquement si le composant a le focus
    const target = event.target as Element;
    if (document.activeElement?.closest('.rack-row') === target?.closest?.('.rack-row')) {
      if (event.key === 'ArrowLeft' && this.hasPrev) {
        event.preventDefault();
        this.prev();
      } else if (event.key === 'ArrowRight' && this.hasNext) {
        event.preventDefault();
        this.next();
      }
    }
  }

  // Navigation vers la page de détail du rack
  viewAllBoxes() {
  if (!this.canViewBoxes) return; // Guard permission
  this.router.navigate(['/tanks', this.tankId, 'racks', this.rack.id, 'boites']);
  }
}
