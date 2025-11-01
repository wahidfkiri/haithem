export interface HistoriqueDto {
  createAt?: string; // ISO date
  updateAt?: string; // ISO date
  createBy?: string;
  updateBy?: string;
  path: string;
}

export interface ArchiveDto {
  deleteAt?: string; // ISO date
  deleteBy?: string;
  path: string;
}

export interface HistoriqueResponse {
  historiques: HistoriqueDto[];
  archives: ArchiveDto[];
}

export type HistoryActionType = 'create' | 'update' | 'delete';

export interface HistoryActionItem {
  type: HistoryActionType;
  date: string; // ISO date
  user: string;
  path: string;
}
