import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { BaseHttpService } from './base-http.service';
import { API_CONFIG } from '../api/api.config';
import {
  RackRequest,
  RackResponse,
  RackSummary
} from '../models/api.models';

@Injectable({
  providedIn: 'root'
})
export class RackApiService {

  constructor(private baseHttp: BaseHttpService) {}

  // Create a new rack
  create(request: RackRequest): Observable<RackResponse> {
    return this.baseHttp.post<RackResponse>(API_CONFIG.endpoints.racks, request);
  }

  // Get rack by ID
  getById(id: number): Observable<RackResponse> {
    return this.baseHttp.get<RackResponse>(`${API_CONFIG.endpoints.racks}/${id}`);
  }

  // Update rack
  update(id: number, request: RackRequest): Observable<RackResponse> {
    return this.baseHttp.put<RackResponse>(`${API_CONFIG.endpoints.racks}/${id}`, request);
  }

  // Delete rack
  delete(id: number): Observable<void> {
    return this.baseHttp.delete<void>(`${API_CONFIG.endpoints.racks}/${id}`);
  }

  // Get all racks
  getAll(): Observable<RackResponse[]> {
    return this.baseHttp.get<RackResponse[]>(API_CONFIG.endpoints.racks);
  }

  // Get racks by tank ID - Backend doesn't have this endpoint, using getAll and filtering
  getByTankId(tankId: number): Observable<RackResponse[]> {
    return this.baseHttp.get<RackResponse[]>(API_CONFIG.endpoints.racks).pipe(
      map((racks: RackResponse[]) => racks.filter(rack => rack.tankId === tankId))
    );
  }
}