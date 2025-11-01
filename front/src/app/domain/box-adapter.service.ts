import { Injectable } from '@angular/core';
import { BoxData, BoxViewModel, CellView, CellStatus, Box, OldCellStatus } from './models';
import { StatusConverter } from './status-converter';

@Injectable({
  providedIn: 'root'
})
export class BoxAdapterService {

  /**
   * Convertit un Box (ancien format) en BoxData (nouveau format)
   */
  convertOldBoxToBoxData(box: Box): BoxData {
    // Détermine le format automatiquement basé sur le nombre de cellules
    const totalCells = box.cells.length;
    const [rows, cols] = this.guessFormatFromCellCount(totalCells);
    
    return {
      id: box.id,
      name: `Boîte ${box.index}`,
      rows,
      cols,
      cells: box.cells.map(cell => {
        // Convert legacy A1 label to sequential numeric 1..N with guessed cols
        const match = (cell.id || '').toString().toUpperCase().match(/^([A-Z])(\d+)$/);
        let pos = cell.id as string;
        if (match) {
          const r = match[1].charCodeAt(0) - 64; // A->1
          const c = parseInt(match[2], 10);
          const idx = (r - 1) * cols + c; // row-major
          pos = String(idx);
        }
        return {
          pos,
          status: StatusConverter.toNewStatusString(cell.status)
        };
      })
    };
  }

  /**
   * Devine le format optimal basé sur le nombre de cellules
   */
  private guessFormatFromCellCount(count: number): [number, number] {
    // Formats communs en biologie
    const commonFormats = [
      [8, 8],   // 64 cellules
      [9, 9],   // 81 cellules
      [10, 8],  // 80 cellules
      [8, 12],  // 96 cellules
      [10, 10], // 100 cellules
      [12, 8],  // 96 cellules
    ];

    // Trouve un format qui correspond exactement
    for (const [rows, cols] of commonFormats) {
      if (rows * cols === count) {
        return [rows, cols];
      }
    }

    // Sinon, calcule le format le plus proche d'un carré
    const sqrt = Math.sqrt(count);
    const rows = Math.ceil(sqrt);
    const cols = Math.ceil(count / rows);
    
    return [rows, cols];
  }

  /**
   * Résout la taille (rows, cols) à partir d'un BoxData
   */
  private resolveSize(box: BoxData): [number, number] {
    // Si rows/cols fournis → utiliser
    if (box.rows && box.cols) {
      return [box.rows, box.cols];
    }
    
    // Sinon si format fourni → parser NxM
    if (box.format) {
      const match = box.format.match(/(\d+)x(\d+)/i);
      if (match) {
        return [parseInt(match[1]), parseInt(match[2])];
      }
    }
    
    // Fallback 9×9 (mais ce fallback ne doit pas être utilisé si un format est fourni)
    return [9, 9];
  }

  /**
   * Génère un ViewModel complet à partir d'un BoxData
   */
  getBoxVM(box: BoxData): BoxViewModel {
    const [rows, cols] = this.resolveSize(box);
    const index = new Map(box.cells.map(c => [c.pos.toUpperCase(), c.status]));
    const grid: CellView[] = [];

    for (let r = 1; r <= rows; r++) {
      for (let c = 1; c <= cols; c++) {
        const label = String((r - 1) * cols + c); // 1..N (row-major)
        grid.push({
          row: r,
          col: c,
          label,
          status: index.get(label) ?? 'empty'
        });
      }
    }

    const counts = grid.reduce((acc: { empty: number; full: number; reserved: number; total: number }, g) => {
      if (g.status === 'empty') acc.empty++;
      else if (g.status === 'full') acc.full++;
      else if (g.status === 'reserved') acc.reserved++;
      acc.total++;
      return acc;
    }, { empty: 0, full: 0, reserved: 0, total: 0 });

    return { 
      id: box.id, 
      name: box.name, 
      rows, 
      cols, 
      grid, 
      counts 
    };
  }

  /**
   * Méthode principale pour convertir un Box (ancien format) en BoxViewModel
   */
  getBoxVMFromOldBox(box: Box): BoxViewModel {
    const boxData = this.convertOldBoxToBoxData(box);
    return this.getBoxVM(boxData);
  }

  /**
   * Détermine la taille des cellules CSS en fonction du format
   */
  getCellSize(rows: number, cols: number): string {
    const maxDimension = Math.max(rows, cols);
    
    if (maxDimension <= 7) {
      return '36px'; // <= 7x7 : 36–40px
    } else if (maxDimension <= 10) {
      return '28px'; // 8–10 : 28–32px
    } else {
      return '22px'; // > 10 : 22–26px avec letter-spacing réduit
    }
  }

  /**
   * Détermine si on doit réduire le letter-spacing
   */
  shouldReduceSpacing(rows: number, cols: number): boolean {
    return Math.max(rows, cols) > 10;
  }
}
