// Base interfaces matching backend DTOs
export interface PageResponse<T> {
  content: T[];
  pageNumber: number;
  totalElements: number;
  // Backend may or may not send totalPages. Frontend derives it when absent.
  totalPages?: number;
}

// Tank DTOs
export interface TankRequest {
  name: string;
  description: string;
}

export interface TankResponse {
  tankId: number;
  name: string;
  description?: string;
}

export interface TankStats {
  totalRacks: number;
  totalBoxes: number;
  totalCells: number;
  totalCellsEmpty: number;
  totalCellsFull: number;
  totalCellsRESERVED: number;
}

export interface TankPageResponse {
  tankId: number;
  name: string;
  racks: RackSummary[];
  stats: TankStats;
}

// Rack DTOs
export interface RackRequest {
  name: string;
  description: string;
  tankId: number;
}

export interface RackResponse {
  rackId: number;
  name: string;
  description?: string;
  tankId: number;
}

export interface RackSummary {
  rackId: number;
  name: string;
  totalBoxes: number;
  boxes: BoxSummary[];
}

// Box DTOs
export interface BoxRequest {
  name: string;
  rowCount: number;
  cols: number;
  description?: string;
  rackId: number;
}

export interface BoxResponse {
  boxId: number;
  name: string;
  rowCount: number;
  cols: number;
  description?: string;
  rackId: number;
}

export interface BoxSummary {
  boxId: number;
  name: string;
  emptyCells: number;
  fullCells: number;
  reservedCells: number;
}

// Cell DTOs
export enum CellState {
  EMPTY = 'EMPTY',
  RESERVED = 'RESERVED', 
  FULL = 'FULL',
  DELETED = 'DELETED' // ajouté côté frontend pour marquer les cellules supprimées
}

export interface CellRequest {
  row: number;
  col: number;
  name?: string; // optional display/business name added on backend
  state: CellState;
  boxId: number;
  cellTypeId?: number; // requis côté backend pour update FULL/RESERVED
  cellDetailId?: number; // requis côté backend pour update FULL/RESERVED
  reserverName?: string; // nouveau champ backend (nom de la personne si RESERVED)
  reservedBy?: string | null; // nouveau champ backend (qui a réellement réservé)
  createBy?: string; // personne qui effectue l'action (audit)
}

export interface CellResponse {
  cellId: number;
  row: number;
  col: number;
  name?: string; // nom métier (optionnel) renvoyé par le backend
  state: CellState;
  boxId: number;
  reserverName?: string; // présent si state = RESERVED
  reservedBy?: string | null; // présent si fourni côté backend
  createBy?: string; // champ d'audit renvoyé par le backend
  cellTypeId?: number;
  cellDetailId?: number;
  deleted?: boolean; // ajouté côté frontend pour marquer les cellules supprimées
  tauxDeViabilite?: number | null;
}

// ==== Multi-cells (nouvelle API backend) ====
export interface CellPosition {
  row: number;
  col: number;
}

export interface CellMultipleRequest {
  state: CellState; // cible (ex: FULL)
  boxId: number;
  cellTypeId: number;
  cellDetailId: number;
  name?: string; // optional business/display name for the group
  reserverName?: string;
  positions: CellPosition[]; // liste des positions (row/col)
}

export interface CellMultipleResponse {
  state: CellState;
  boxId: number;
  cellTypeId: number;
  cellDetailId: number;
  name?: string; // optional business/display name returned by backend
  reserverName?: string;
  positions: CellPosition[];
}

// CellDetail DTOs
export interface CellDetailRequest {
  motCle: string; // mots clés concaténés
  dateFrozen: string; // ISO (LocalDate backend)
  expiryDate: string; // ISO (LocalDate backend)
  identifiant: string; // nouvel identifiant unique métier
  nombreCell: number; // nouveau champ backend
  nbEchantillons: number; // nouveau champ backend (ancien quantity retiré)
  proprietaire: string; // propriétaire / PI
  description?: string; // champ libre
}

export interface CellDetailResponse {
  cellDetailId: number;
  motCle: string;
  dateFrozen: string; // ISO
  expiryDate: string; // ISO
  identifiant: string;
  nbEchantillons: number;
  proprietaire: string;
  nombreCell: number; // nombre de Cell associées (calculé backend)
  description?: string; // champ libre
}

// CellType DTOs
export interface CellTypeRequest {
  name: string;
}

export interface CellTypeResponse {
  cellTypeId: number;
  name: string;
}

// Error handling
export interface ApiError {
  status: number;
  message: string;
  timestamp: string;
  path: string;
}

// Loading states
export interface LoadingState {
  isLoading: boolean;
  error?: ApiError | null;
}

// Utility types for frontend
export interface ApiResponse<T> {
  data: T;
  loading: boolean;
  error?: ApiError;
}

// Import the CellStatus enum
import { CellStatus } from '../../domain/models';

// Status conversion utilities
export const CELL_STATE_MAPPING = {
  [CellState.EMPTY]: CellStatus.EMPTY,
  [CellState.RESERVED]: CellStatus.RESERVED,
  [CellState.FULL]: CellStatus.FULL,
  [CellState.DELETED]: CellStatus.DELETED
} as const;

export const FRONTEND_STATE_MAPPING = {
  [CellStatus.EMPTY]: CellState.EMPTY,
  [CellStatus.RESERVED]: CellState.RESERVED,
  [CellStatus.FULL]: CellState.FULL,
  [CellStatus.DELETED]: CellState.DELETED
} as const;

export type FrontendCellStatus = keyof typeof FRONTEND_STATE_MAPPING;

// Excel Import Response
export interface CellExcelImportResponse {
  boxId: number;
  totalRows: number;
  successCount: number;
  errorCount: number;
  errors: string[];
  message: string;
}