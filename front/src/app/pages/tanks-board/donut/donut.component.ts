import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector:'app-donut',
  templateUrl:'./donut.component.html',
  styleUrls:['./donut.component.scss'],
  standalone: true,
  imports: [CommonModule]
})
export class DonutComponent {
  @Input() empty = 0;
  @Input() full = 0;
  @Input() reserved = 0; // nouvelles cellules réservées
  @Input() size = 30;        // taille en px (par défaut 30)
  @Input() thickness = 8;    // épaisseur si on garde un anneau (non utilisé pour donut plein)

  showTooltip = false;
  
  // Propriétés calculées basées sur la taille
  get viewBoxSize() { return this.size; }
  get center() { return this.size / 2; }
  get radius() { return (this.size / 2) - 2; } // -2 pour laisser de la marge pour le stroke
  
  get total(): number {
    const total = this.empty + this.full + this.reserved;
    return total || 1;
  }
  
  // Calcul des angles pour les secteurs
  get emptyAngle(): number {
    return (this.empty / this.total) * 360;
  }
  
  get reservedAngle(): number { return (this.reserved / this.total) * 360; }
  get fullAngle(): number { return (this.full / this.total) * 360; }

  // Chemins SVG pour les secteurs - adaptés à la taille
  get emptyPath(): string {
    if (this.empty === 0) return '';
    
    const angle = this.emptyAngle;
    const radian = (angle * Math.PI) / 180;
    const center = this.center;
    const radius = this.radius;
    
    const x = center + radius * Math.cos(radian - Math.PI/2);
    const y = center + radius * Math.sin(radian - Math.PI/2);
    const largeArc = angle > 180 ? 1 : 0;
    
    if (angle === 360) {
      // Cercle complet
      return `M ${center},${center-radius} A ${radius},${radius} 0 1,1 ${center-0.01},${center-radius} Z`;
    }
    
    return `M ${center},${center} L ${center},${center-radius} A ${radius},${radius} 0 ${largeArc},1 ${x},${y} Z`;
  }

  get fullPath(): string {
    if (this.full === 0) return '';
    
    const emptyAngle = this.emptyAngle;
    const reservedAngle = this.reservedAngle;
    const fullAngle = this.fullAngle;
  // Le secteur des "pleines" doit commencer après les segments vides + réservées
  // et se terminer après l'ensemble des segments précédents + sa propre taille.
  // Bug précédent: endRadian utilisait (emptyAngle + fullAngle) ce qui laissait
  // un trou équivalent à reservedAngle lorsque empty=0 (ex: 11% réservé, 89% plein
  // affichait encore 11% de vide). On corrige en ajoutant reservedAngle dans le calcul.
  const startRadian = ((emptyAngle + reservedAngle) * Math.PI) / 180;
  const endRadian = ((emptyAngle + reservedAngle + fullAngle) * Math.PI) / 180;
    const center = this.center;
    const radius = this.radius;
    
    const x1 = center + radius * Math.cos(startRadian - Math.PI/2);
    const y1 = center + radius * Math.sin(startRadian - Math.PI/2);
    const x2 = center + radius * Math.cos(endRadian - Math.PI/2);
    const y2 = center + radius * Math.sin(endRadian - Math.PI/2);
    
    const largeArc = fullAngle > 180 ? 1 : 0;
    
    if (fullAngle === 360) {
      // Cercle complet
      return `M ${center},${center-radius} A ${radius},${radius} 0 1,1 ${center-0.01},${center-radius} Z`;
    }
    
    return `M ${center},${center} L ${x1},${y1} A ${radius},${radius} 0 ${largeArc},1 ${x2},${y2} Z`;
  }

  get reservedPath(): string {
    if (this.reserved === 0) return '';
    const emptyAngle = this.emptyAngle;
    const reservedAngle = this.reservedAngle;
    const startRadian = (emptyAngle * Math.PI) / 180;
    const endRadian = ((emptyAngle + reservedAngle) * Math.PI) / 180;
    const center = this.center;
    const radius = this.radius;
    const x1 = center + radius * Math.cos(startRadian - Math.PI/2);
    const y1 = center + radius * Math.sin(startRadian - Math.PI/2);
    const x2 = center + radius * Math.cos(endRadian - Math.PI/2);
    const y2 = center + radius * Math.sin(endRadian - Math.PI/2);
    const largeArc = reservedAngle > 180 ? 1 : 0;
    if (reservedAngle === 360) {
      return `M ${center},${center-radius} A ${radius},${radius} 0 1,1 ${center-0.01},${center-radius} Z`;
    }
    return `M ${center},${center} L ${x1},${y1} A ${radius},${radius} 0 ${largeArc},1 ${x2},${y2} Z`;
  }

  get tooltip(): string {
    const total = this.total;
    if (total === 0) return 'Aucune cellule';
    const emptyPct = Math.round((this.empty / total) * 100);
    const reservedPct = Math.round((this.reserved / total) * 100);
    const fullPct = Math.round((this.full / total) * 100);
    return `Vides: ${this.empty} (${emptyPct}%) • Réservées: ${this.reserved} (${reservedPct}%) • Pleines: ${this.full} (${fullPct}%)`;
  }

  onMouseEnter() {
    this.showTooltip = true;
  }

  onMouseLeave() {
    this.showTooltip = false;
  }
}
