import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { BaseHttpService } from './base-http.service';
import { API_CONFIG } from '../api/api.config';
import {
  TankRequest,
  TankResponse,
  TankStats,
  TankPageResponse,
  PageResponse
} from '../models/api.models';

@Injectable({
  providedIn: 'root'
})
export class TankApiService {

  constructor(private baseHttp: BaseHttpService) {}

  // Create a new tank
  create(request: TankRequest): Observable<TankResponse> {
    return this.baseHttp.post<TankResponse>(API_CONFIG.endpoints.tanks, request);
  }

  // Get tank by ID
  getById(id: number): Observable<TankResponse> {
    return this.baseHttp.get<TankResponse>(`${API_CONFIG.endpoints.tanks}/${id}`);
  }

  // Update tank
  update(id: number, request: TankRequest): Observable<TankResponse> {
    return this.baseHttp.put<TankResponse>(`${API_CONFIG.endpoints.tanks}/${id}`, request);
  }

  // Delete tank
  delete(id: number): Observable<void> {
    return this.baseHttp.delete<void>(`${API_CONFIG.endpoints.tanks}/${id}`);
  }

  // Get all tanks
  getAll(): Observable<TankResponse[]> {
    return this.baseHttp.get<TankResponse[]>(API_CONFIG.endpoints.tanks);
  }

  // Get paginated tanks with detailed information. Backend historically enforced size=1, so
  // we request the desired size but handle the case where only one element is returned while
  // totalElements indicates more.
  getPaginated(page = 0, size = 10): Observable<PageResponse<TankPageResponse>> {
    return this.baseHttp.getPaginated<TankPageResponse>(`${API_CONFIG.endpoints.tanks}/page`, page, size);
  }

  // Get tank statistics
  getStats(id: number): Observable<TankStats> {
    return this.baseHttp.get<TankStats>(`${API_CONFIG.endpoints.tanks}/${id}/stats`);
  }

}