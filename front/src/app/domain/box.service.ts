import { Injectable } from '@angular/core';
import { Observable, of, throwError, delay } from 'rxjs';
import { Box } from './rack.service';

export interface CreateBoxPayload {
  name: string;
  rows: number;
  cols: number;
}

export interface CreateBoxResponse extends Box {
  rows: number;
  cols: number;
}

@Injectable({
  providedIn: 'root'
})
export class BoxService {
  
  private existingBoxNames: string[] = []; // Cache des noms existants
  
  createBox(rackId: string, payload: CreateBoxPayload): Observable<CreateBoxResponse> {
    // Simulation de validation côté serveur
    if (this.existingBoxNames.includes(payload.name.toLowerCase().trim())) {
      return throwError(() => ({
        status: 409,
        error: { message: 'Ce nom existe déjà dans ce rack.' }
      })).pipe(delay(300));
    }

    // Simulation de création réussie
    const newBox: CreateBoxResponse = {
      id: `b${Date.now()}`, // Génération d'ID unique
      name: payload.name.trim(),
      counts: {
        vides: payload.rows * payload.cols, // Toutes les cellules sont vides au début
        reserves: 0,
        pleins: 0
      },
      rows: payload.rows,
      cols: payload.cols,
      lastUpdate: new Date().toISOString(),
      keywords: [
        payload.name.toLowerCase().trim(),
        `boite`,
        `rack${rackId}`,
        `${payload.rows}x${payload.cols}`
      ]
    };

    // Ajouter le nom au cache pour éviter les doublons
    this.existingBoxNames.push(payload.name.toLowerCase().trim());

    return of(newBox).pipe(
      delay(800) // Simulation de latence réseau
    );
  }

  // Méthode pour initialiser les noms existants (appelée par le composant parent)
  setExistingBoxNames(names: string[]): void {
    this.existingBoxNames = names.map(name => name.toLowerCase().trim());
  }

  // Validation du format de boîte
  static validateFormat(format: string): { valid: boolean; rows?: number; cols?: number; error?: string } {
    if (!format || !format.trim()) {
      return { valid: false, error: 'Format requis' };
    }

    // Regex pour parser le format: accepte "4x6", "4X6", "4*6", "4-6", etc.
    const formatRegex = /^\s*(\d+)\s*([xX\*\-])\s*(\d+)\s*$/;
    const match = format.trim().match(formatRegex);

    if (!match) {
      return { 
        valid: false, 
        error: 'Format invalide. Exemple : 3x3, 4x6…' 
      };
    }

    const rows = parseInt(match[1], 10);
    const cols = parseInt(match[3], 10);

    // Validation des bornes
    if (rows < 1 || rows > 12 || cols < 1 || cols > 12) {
      return { 
        valid: false, 
        error: 'Le format doit être entre 1 et 12 lignes/colonnes.' 
      };
    }

    return { valid: true, rows, cols };
  }

  // Normalisation du format pour affichage
  static normalizeFormat(rows: number, cols: number): string {
    return `${rows}×${cols}`;
  }
}
