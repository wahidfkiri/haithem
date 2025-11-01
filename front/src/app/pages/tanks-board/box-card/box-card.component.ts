import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import type { Box, CellStatus } from '../../../domain/models';
import { DonutComponent } from '../donut/donut.component';

@Component({
  selector: 'app-box-card',
  standalone: true,
  imports: [CommonModule, DonutComponent],
  templateUrl: './box-card.component.html',
  styleUrls: ['./box-card.component.scss']
})
export class BoxCardComponent {
  @Input() box!: Box;
  @Input() tankId?: string;
  @Input() rackId?: string;
  @Input() disabled: boolean = false; // permission gating

  constructor(private router: Router) {}

  get empty(): number {
    return this.box.cells.filter(c => c.status === 'vide').length;
  }

  get full(): number {
    return this.box.cells.filter(c => c.status === 'plein').length;
  }

  get reserved(): number {
    return this.box.cells.filter(c => c.status === 'reserve').length;
  }

  get total(): number {
    return this.empty + this.full + this.reserved;
  }

  onBoxClick(): void {
  if (this.disabled) return; // blocked by permission
  if (this.tankId && this.rackId) {
      this.router.navigate(['/tanks', this.tankId, 'racks', this.rackId, 'boxes', this.box.id]);
    }
  }
}
