import { inject, Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_CONFIG } from '../api/api.config';
import { BaseHttpService } from './base-http.service';
import { ArchiveDto, HistoriqueDto, HistoriqueResponse, HistoryActionItem } from '../models/historique.models';

@Injectable({ providedIn: 'root' })
export class HistoryApiService {
  private http = inject(BaseHttpService);

  getAllHistorique(): Observable<HistoriqueResponse> {
    const url = `${API_CONFIG.endpoints.cells}/historique`;
    return this.http.get<HistoriqueResponse>(url);
  }

  // Helper to flatten response into unified action items and sort by time desc
  getLatestActions(limit = 3): Observable<HistoryActionItem[]> {
    return this.getAllHistorique().pipe(
      map((resp) => this.flattenAndSort(resp).slice(0, limit))
    );
  }

  getAllActionsFlattened(): Observable<HistoryActionItem[]> {
    return this.getAllHistorique().pipe(map((resp) => this.flattenAndSort(resp)));
  }

  private flattenAndSort(resp: HistoriqueResponse): HistoryActionItem[] {
    const items: HistoryActionItem[] = [];
    const historiques: HistoriqueDto[] = resp?.historiques || [];
    const archives: ArchiveDto[] = resp?.archives || [];

    for (const h of historiques) {
      if (h.createAt && h.createBy) {
        items.push({ type: 'create', date: h.createAt, user: h.createBy, path: h.path });
      }
      if (h.updateAt && h.updateBy) {
        items.push({ type: 'update', date: h.updateAt, user: h.updateBy, path: h.path });
      }
    }
    for (const a of archives) {
      if (a.deleteAt && a.deleteBy) {
        items.push({ type: 'delete', date: a.deleteAt, user: a.deleteBy, path: a.path });
      }
    }

    return items.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }
}
