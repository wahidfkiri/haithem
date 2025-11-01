import { Injectable } from '@angular/core';
import { Observable, BehaviorSubject, of } from 'rxjs';
import { tap, map, catchError } from 'rxjs/operators';
import { IntegratedTankService } from '../../domain/integrated-tank.service';
import { IntegratedRackService } from '../../domain/integrated-rack.service';
import { IntegratedBoxService } from '../../domain/integrated-box.service';
import { RealTimeDataService } from './real-time-data.service';

export interface CacheOptions {
  useCache?: boolean;
  forceRefresh?: boolean;
  showNotifications?: boolean;
}

@Injectable({
  providedIn: 'root'
})
export class EnhancedIntegratedDataService {
  
  // Cache simple pour les données
  private racksByTankCache = new Map<string, any>();
  private boxesByRackCache = new Map<string, any>();
  private boxDataCache = new Map<string, any>();

  constructor(
    private tankService: IntegratedTankService,
    private rackService: IntegratedRackService,
    private boxService: IntegratedBoxService,
    private realTimeService: RealTimeDataService
  ) {}

  // Obtenir les racks d'un tank avec cache
  getRacksByTankId(tankId: string, options: CacheOptions = {}): Observable<any> {
    const cacheKey = tankId;
    
    // Si forceRefresh ou pas de cache, récupérer depuis l'API
    if (options.forceRefresh || !options.useCache || !this.racksByTankCache.has(cacheKey)) {
      return this.tankService.getTankById(tankId).pipe(
        tap(data => {
          if (data) {
            this.racksByTankCache.set(cacheKey, data.racks);
          }
        }),
        map(data => data?.racks || []),
        catchError(error => {
          console.warn('Error fetching racks by tank ID:', error);
          return of(this.racksByTankCache.get(cacheKey) || []);
        })
      );
    }
    
    // Retourner depuis le cache
    return of(this.racksByTankCache.get(cacheKey) || []);
  }

  // Obtenir les boîtes d'un rack avec cache
  getBoxesByRackId(rackId: string, options: CacheOptions = {}): Observable<any> {
    const cacheKey = rackId;
    
    if (options.forceRefresh || !options.useCache || !this.boxesByRackCache.has(cacheKey)) {
      return this.rackService.getBoxes(rackId).pipe(
        tap(data => {
          this.boxesByRackCache.set(cacheKey, data);
        }),
        catchError(error => {
          console.warn('Error fetching boxes by rack ID:', error);
          return of(this.boxesByRackCache.get(cacheKey) || []);
        })
      );
    }
    
    return of(this.boxesByRackCache.get(cacheKey) || []);
  }

  // Obtenir les données d'une boîte avec cache
  getBoxData(boxId: string, options: CacheOptions = {}): Observable<any> {
    const cacheKey = boxId;
    
    if (options.forceRefresh || !options.useCache || !this.boxDataCache.has(cacheKey)) {
      return this.boxService.getBoxWithCells(boxId).pipe(
        tap(data => {
          if (data) {
            this.boxDataCache.set(cacheKey, data);
          }
        }),
        catchError(error => {
          console.warn('Error fetching box data:', error);
          return of(this.boxDataCache.get(cacheKey) || null);
        })
      );
    }
    
    return of(this.boxDataCache.get(cacheKey) || null);
  }

  // Vider le cache
  clearCache(): void {
    this.racksByTankCache.clear();
    this.boxesByRackCache.clear();
    this.boxDataCache.clear();
  }

  // Vider le cache pour un tank spécifique
  clearTankCache(tankId: string): void {
    this.racksByTankCache.delete(tankId);
  }

  // Vider le cache pour un rack spécifique
  clearRackCache(rackId: string): void {
    this.boxesByRackCache.delete(rackId);
  }

  // Vider le cache pour une boîte spécifique
  clearBoxCache(boxId: string): void {
    this.boxDataCache.delete(boxId);
  }
}
