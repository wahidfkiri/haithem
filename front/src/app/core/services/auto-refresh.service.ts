import { Injectable, signal } from '@angular/core';
import { Subject } from 'rxjs';

export interface RefreshEvent {
  type: 'tank' | 'rack' | 'box' | 'cell';
  action: 'create' | 'update' | 'delete';
  entityId?: string | number;
  timestamp: Date;
}

@Injectable({
  providedIn: 'root'
})
export class AutoRefreshService {
  private refreshSubject = new Subject<RefreshEvent>();
  public refresh$ = this.refreshSubject.asObservable();

  // Signal pour forcer le rafraîchissement de composants spécifiques
  private _forceRefresh = signal<RefreshEvent | null>(null);
  public forceRefresh = this._forceRefresh.asReadonly();

  // Méthodes pour déclencher le rafraîchissement automatique
  triggerTankRefresh(action: 'create' | 'update' | 'delete', entityId?: string | number): void {
    const event: RefreshEvent = {
      type: 'tank',
      action,
      entityId,
      timestamp: new Date()
    };
    this.refreshSubject.next(event);
    this._forceRefresh.set(event);
    console.log('🔄 Auto-refresh déclenché pour Tank:', event);
  }

  triggerRackRefresh(action: 'create' | 'update' | 'delete', entityId?: string | number): void {
    const event: RefreshEvent = {
      type: 'rack',
      action,
      entityId,
      timestamp: new Date()
    };
    this.refreshSubject.next(event);
    this._forceRefresh.set(event);
    console.log('🔄 Auto-refresh déclenché pour Rack:', event);
  }

  triggerBoxRefresh(action: 'create' | 'update' | 'delete', entityId?: string | number): void {
    const event: RefreshEvent = {
      type: 'box',
      action,
      entityId,
      timestamp: new Date()
    };
    this.refreshSubject.next(event);
    this._forceRefresh.set(event);
    console.log('🔄 Auto-refresh déclenché pour Box:', event);
  }

  triggerCellRefresh(action: 'create' | 'update' | 'delete', entityId?: string | number): void {
    const event: RefreshEvent = {
      type: 'cell',
      action,
      entityId,
      timestamp: new Date()
    };
    this.refreshSubject.next(event);
    this._forceRefresh.set(event);
    console.log('🔄 Auto-refresh déclenché pour Cell:', event);
  }

  // Méthode générique pour déclencher le rafraîchissement
  triggerRefresh(type: 'tank' | 'rack' | 'box' | 'cell', action: 'create' | 'update' | 'delete', entityId?: string | number): void {
    switch (type) {
      case 'tank':
        this.triggerTankRefresh(action, entityId);
        break;
      case 'rack':
        this.triggerRackRefresh(action, entityId);
        break;
      case 'box':
        this.triggerBoxRefresh(action, entityId);
        break;
      case 'cell':
        this.triggerCellRefresh(action, entityId);
        break;
    }
  }

  // Réinitialiser le signal de rafraîchissement
  resetRefresh(): void {
    this._forceRefresh.set(null);
  }
}
