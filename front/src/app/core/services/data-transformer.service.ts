import { Injectable } from '@angular/core';
import {
  TankResponse,
  TankPageResponse,
  RackResponse,
  BoxResponse,
  CellResponse,
  CellDetailResponse,
  CellState,
  CELL_STATE_MAPPING,
  FRONTEND_STATE_MAPPING,
  FrontendCellStatus
} from '../models/api.models';
import {
  Tank,
  Rack,
  Box,
  Cell,
  CellStatus,
  OldCellStatus,
  BoxData,
  BoxViewModel,
  CellView
} from '../../domain/models';

@Injectable({
  providedIn: 'root'
})
export class DataTransformerService {
  // ---- Box index helper ----
  // Extract first number found in the name; if none, use provided fallback (order-based)
  private extractBoxIndex(name: string | undefined | null, fallback: number): number {
    if (!name) return fallback;
    const m = name.match(/\d+/);
    if (!m) return fallback;
    const n = parseInt(m[0], 10);
    return isNaN(n) ? fallback : n;
  }

  // Transform backend TankPageResponse to frontend Tank model
  transformTankPageToTank(tankPage: TankPageResponse): Tank {
    return {
      id: tankPage.tankId.toString(),
      name: tankPage.name,
      racks: tankPage.racks.map(rackSummary => ({
        id: rackSummary.rackId.toString(),
        name: rackSummary.name,
        boxes: rackSummary.boxes ? rackSummary.boxes.map((boxSummary, i) => ({
          id: boxSummary.boxId.toString(),
          index: this.extractBoxIndex(boxSummary.name, i + 1),
          name: boxSummary.name,
          rows: (boxSummary as any).rowCount,
          cols: (boxSummary as any).cols,
          cells: [] // Will be populated when needed with actual cell data
        })) : []
      }))
    };
  }

  // Transform backend RackResponse to frontend Rack model
  transformRackToFrontend(rack: RackResponse): Rack {
    return {
      id: rack.rackId.toString(),
      name: rack.name,
      boxes: [] // Will be populated when needed
    };
  }

  // Transform backend BoxResponse to frontend Box model
  transformBoxToFrontend(box: BoxResponse, cells: CellResponse[] = []): Box {
    const transformedCells = cells.map(cell => this.transformCellToFrontend(cell));
    
    return {
      id: box.boxId.toString(),
      index: this.extractBoxIndex(box.name, 1), // robust extraction
  name: box.name,
  rows: box.rowCount,
  cols: box.cols,
      cells: transformedCells
    };
  }

  // Transform backend CellResponse to frontend Cell model
  transformCellToFrontend(cell: CellResponse): Cell {
    return {
      // Use a stable technical id independent of display label
      id: `${cell.row}-${cell.col}`,
      status: this.transformCellStateToOldStatus(cell.state)
    };
  }

  // Transform backend CellState to frontend OldCellStatus
  transformCellStateToOldStatus(state: CellState): OldCellStatus {
    switch (state) {
      case CellState.EMPTY:
        return 'vide';
      case CellState.RESERVED:
        return 'reserve';
      case CellState.FULL:
        return 'plein';
      default:
        return 'vide';
    }
  }

  // Transform frontend OldCellStatus to backend CellState
  transformOldStatusToCellState(status: OldCellStatus): CellState {
    switch (status) {
      case 'vide':
        return CellState.EMPTY;
      case 'reserve':
        return CellState.RESERVED;
      case 'plein':
        return CellState.FULL;
      default:
        return CellState.EMPTY;
    }
  }

  // Transform new CellStatus to backend CellState
  transformNewStatusToCellState(status: CellStatus): CellState {
    return FRONTEND_STATE_MAPPING[status];
  }

  // Transform backend CellState to new CellStatus
  transformCellStateToNewStatus(state: CellState): CellStatus {
    return CELL_STATE_MAPPING[state];
  }

  // Transform backend CellState to CellStatusString (for BoxData)
  transformCellStateToStatusString(state: CellState): 'empty' | 'reserved' | 'full' {
    const cellStatus = CELL_STATE_MAPPING[state];
    switch (cellStatus) {
      case CellStatus.EMPTY:
        return 'empty';
      case CellStatus.RESERVED:
        return 'reserved';
      case CellStatus.FULL:
        return 'full';
      case CellStatus.DELETED:
        return 'empty'; // Treat deleted as empty in the grid view
      default:
        return 'empty';
    }
  }

  // Generate cell position (A1, B2, etc.)
  generateCellPosition(row: number, col: number): string {
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    return letters[row - 1] + col.toString();
  }

  // Parse cell position to row/col (legacy "A1" format - kept for backward compatibility)
  parseCellPosition(position: string): { row: number; col: number } {
    const match = position.match(/^([A-Z])(\d+)$/);
    if (!match) {
      throw new Error(`Invalid cell position: ${position}`);
    }

    const row = match[1].charCodeAt(0) - 'A'.charCodeAt(0) + 1;
    const col = parseInt(match[2], 10);

    return { row, col };
  }

  // === New helpers for numeric labels (1..N, row-major) ===
  getNumericLabel(row: number, col: number, cols: number): string {
    const n = (row - 1) * cols + col;
    return String(n);
  }

  parseNumericLabel(label: string, cols: number): { row: number; col: number } {
    const n = parseInt(label, 10);
    if (isNaN(n) || n < 1) {
      throw new Error(`Invalid numeric cell label: ${label}`);
    }
    const row = Math.ceil(n / cols);
    const col = ((n - 1) % cols) + 1;
    return { row, col };
  }

  // Transform BoxResponse with cells to BoxData
  transformBoxToBoxData(box: BoxResponse, cells: CellResponse[]): BoxData {
    return {
      id: box.boxId.toString(),
      name: box.name,
      rows: box.rowCount,
      cols: box.cols,
      cells: cells.map(cell => ({
        // Sequential numeric label 1..N (row-major)
        pos: this.getNumericLabel(cell.row, cell.col, box.cols),
        status: this.transformCellStateToStatusString(cell.state)
      }))
    };
  }

  // Create BoxViewModel from BoxData
  createBoxViewModel(boxData: BoxData): BoxViewModel {
    const grid: CellView[] = [];
    const cellMap = new Map(boxData.cells.map(c => [c.pos.toUpperCase(), c.status]));

    for (let r = 1; r <= boxData.rows!; r++) {
      for (let c = 1; c <= boxData.cols!; c++) {
        const idx = (r - 1) * (boxData.cols!) + c; // row-major index starting at 1
        const label = String(idx);
        grid.push({
          row: r,
          col: c,
          label,
          status: cellMap.get(label) || 'empty'
        });
      }
    }

    const counts = grid.reduce((acc: { empty: number; full: number; reserved: number; total: number }, cell) => {
      if (cell.status === 'empty') acc.empty++;
      else if (cell.status === 'full') acc.full++;
      else if (cell.status === 'reserved') acc.reserved++;
      acc.total++;
      return acc;
    }, { empty: 0, full: 0, reserved: 0, total: 0 });

    return {
      id: boxData.id,
      name: boxData.name,
      rows: boxData.rows!,
      cols: boxData.cols!,
      grid,
      counts
    };
  }

  // Transform frontend Box to backend BoxRequest
  transformBoxToRequest(box: Partial<Box>, rackId: number): any {
    return {
      name: box.id || 'New Box',
      rowCount: 9, // Default values - should be provided by the form
      cols: 9,
      description: '',
      rackId
    };
  }

  // Calculate box statistics from cells
  calculateBoxStats(cells: CellResponse[]): { empty: number; reserved: number; full: number; total: number } {
    const stats = { empty: 0, reserved: 0, full: 0, total: cells.length };
    
    cells.forEach(cell => {
      switch (cell.state) {
        case CellState.EMPTY:
          stats.empty++;
          break;
        case CellState.RESERVED:
          stats.reserved++;
          break;
        case CellState.FULL:
          stats.full++;
          break;
      }
    });

    return stats;
  }
}