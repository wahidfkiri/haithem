export interface Case {
  id: string;
  identifiant: string;
  celluleLabel: string;
  rackId: string;
  boiteId: string;
  celluleId: string;
  typeCellulaire: string;
  nbCellules: number;
  nbEchantillons: number;
  motsCles: string[];
  dateConge: string; // ISO date string
  dateExpiration: string; // ISO date string
  proprietaire: string;
  commentaire?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateCaseDto {
  rackId: string;
  boiteId: string;
  celluleId: string;
  identifiant: string;
  typeCellulaire: string;
  nbCellules: number;
  nbEchantillons: number;
  motsCles: string[];
  dateConge: string;
  dateExpiration: string;
  proprietaire: string;
  commentaire?: string;
}

export interface CaseCreatedEvent {
  case: Case;
  shouldHighlight: boolean;
}
