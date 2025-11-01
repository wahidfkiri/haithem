import { CellStatus, OldCellStatus } from './models';

/**
 * Utilitaires pour la conversion entre anciens et nouveaux statuts
 */
export class StatusConverter {
  
  /**
   * Convertit les anciens statuts vers les nouveaux
   */
  static toNewStatus(oldStatus: OldCellStatus): CellStatus {
    const mapping: Record<OldCellStatus, CellStatus> = {
      'vide': CellStatus.EMPTY,
      'reserve': CellStatus.RESERVED,
  'plein': CellStatus.FULL,
  'deleted': CellStatus.DELETED
    };
    return mapping[oldStatus];
  }

  /**
   * Convertit les nouveaux statuts vers les anciens
   */
  static toOldStatus(newStatus: CellStatus): OldCellStatus {
    const mapping: Record<CellStatus, OldCellStatus> = {
      [CellStatus.EMPTY]: 'vide',
      [CellStatus.RESERVED]: 'reserve',
      [CellStatus.FULL]: 'plein',
  [CellStatus.DELETED]: 'deleted'
    };
    return mapping[newStatus];
  }

  /**
   * Convertit les anciens statuts vers les strings (pour BoxData)
   */
  static toNewStatusString(oldStatus: OldCellStatus): 'empty' | 'reserved' | 'full' | 'deleted' {
    const mapping: Record<OldCellStatus, 'empty' | 'reserved' | 'full' | 'deleted'> = {
      'vide': 'empty',
      'reserve': 'reserved',
      'plein': 'full',
      'deleted': 'empty'
    };
    return mapping[oldStatus];
  }

  /**
   * Convertit les enums vers les strings (pour BoxData)
   */
  static enumToString(status: CellStatus): 'empty' | 'reserved' | 'full' {
    const mapping: Record<CellStatus, 'empty' | 'reserved' | 'full'> = {
      [CellStatus.EMPTY]: 'empty',
      [CellStatus.RESERVED]: 'reserved',
      [CellStatus.FULL]: 'full',
      [CellStatus.DELETED]: 'empty' // Treat deleted as empty in the grid view
    };
    return mapping[status];
  }
  static statusMatches(oldStatus: OldCellStatus, newStatus: CellStatus): boolean {
    return this.toNewStatus(oldStatus) === newStatus;
  }

  /**
   * Labels en français pour les nouveaux statuts
   */
  static getLabel(status: CellStatus): string {
    const labels: Record<CellStatus, string> = {
      [CellStatus.EMPTY]: 'Vide',
      [CellStatus.RESERVED]: 'Réservée',
      [CellStatus.FULL]: 'Pleine',
      [CellStatus.DELETED]: 'Supprimée'
    };
    return labels[status];
  }

  /**
   * Labels en français pour les anciens statuts
   */
  static getOldLabel(status: OldCellStatus): string {
    const labels: Record<OldCellStatus, string> = {
      'vide': 'Vide',
      'reserve': 'Réservée',
  'plein': 'Pleine',
  'deleted': 'Supprimée'
    };
    return labels[status];
  }
}
