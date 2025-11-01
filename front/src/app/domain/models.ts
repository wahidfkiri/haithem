// Enum unifié pour le statut des cellules
export enum CellStatus {
  EMPTY = 'EMPTY',
  RESERVED = 'RESERVED', 
  FULL = 'FULL',
  DELETED = 'DELETED' // ajouté côté frontend pour marquer les cellules supprimées
}

// Nouveaux types pour le système de grille dynamique
export type CellStatusString = 'empty' | 'reserved' | 'full' | 'deleted';

// Ancien modèle pour compatibilité avec les anciens statuts de cellules
export type OldCellStatus = 'vide' | 'reserve' | 'plein' | 'deleted';

// Interface CellDTO unifiée utilisée partout
export interface CellDTO {
  id: number | string;
  label: string;        // A1, B3, ...
  status: CellStatus;   // EMPTY | RESERVED | FULL
  row?: number;
  col?: number;
  // nom de la cellule saisi par l'utilisateur
  name?: string;
  // champs réservation (si RESERVÉE)
  reservedBy?: string;
  reserverName?: string; // personne ayant effectué la réservation (distinct de reservedBy)
  plannedThawDate?: string; // ISO
  createBy?: string; // audit: personne qui a réalisé l'action
  // autres champs du tableau
  typeCellulaire?: string;
  nbCellules?: number;
  nbEchantillons?: number;
  motsCles?: string[];
  dateConge?: string;
  dateExpiration?: string;
  proprietaire?: string;
  commentaire?: string;
}

// Interface pour les statistiques
export interface Stats {
  empty: number;
  reserved: number;
  full: number;
  total: number;
}

export interface Cell { 
  id: string; 
  status: OldCellStatus; 
}

export interface Box { 
  id: string; 
  index: number; 
  name?: string; // human readable backend name
  rows?: number;
  cols?: number;
  cells: Cell[];
}

export interface Rack { 
  id: string; 
  name: string; 
  boxes: Box[];
}

export interface Tank { 
  id: string; 
  name: string; 
  racks: Rack[];
  // Statistiques agrégées optionnelles (mode lite)
  stats?: {
    totalRacks: number;
    totalBoxes: number;
    totalCells: number;
    totalCellsEmpty: number;
    totalCellsFull: number;
    totalCellsRESERVED: number;
  };
}

// Nouveaux modèles pour le système de grille dynamique
export interface BoxData {
  id: string;
  name: string;
  rows?: number;
  cols?: number;
  format?: string;         // e.g. "4x5"
  cells: Array<{ pos: string; status: CellStatusString }>;
}

export interface BoxViewModel {
  id: string;
  name: string;
  rows: number;
  cols: number;
  grid: CellView[];        // rows*cols
  counts: { empty: number; full: number; reserved: number; total: number };
}

export interface CellView {
  row: number;             // 1-based
  col: number;             // 1-based
  label: string;           // e.g. "C4"
  status: CellStatusString;
  id?: number | string;    // ajouté pour les mises à jour
  // champs enrichis optionnels
  name?: string;           // nom de la cellule saisi par l'utilisateur (champ name de la base)
  identifiant?: string;    // identifiant saisi par l'utilisateur
  typeCellulaire?: string;
  nbCellules?: number;
  nbEchantillons?: number;
  motsCles?: string[];
  dateConge?: string;
  dateExpiration?: string;
  proprietaire?: string;
  reservedBy?: string;
  reserverName?: string;   // personne ayant effectué la réservation
  createBy?: string;       // audit
}

// Utilitaires de conversion
export const toStats = (s: any): Stats => ({
  empty: s?.empty ?? s?.vides ?? s?.totalCellsEmpty ?? 0,
  reserved: s?.reserved ?? s?.reservees ?? s?.totalCellsRESERVED ?? 0,
  full: s?.full ?? s?.pleines ?? s?.totalCellsFull ?? 0,
  total: (s?.empty ?? s?.vides ?? s?.totalCellsEmpty ?? 0) + 
         (s?.reserved ?? s?.reservees ?? s?.totalCellsRESERVED ?? 0) + 
         (s?.full ?? s?.pleines ?? s?.totalCellsFull ?? 0),
});
