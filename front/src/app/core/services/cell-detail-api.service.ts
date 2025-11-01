import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { BaseHttpService } from './base-http.service';
import { API_CONFIG } from '../api/api.config';
import {
  CellDetailRequest,
  CellDetailResponse
} from '../models/api.models';

@Injectable({
  providedIn: 'root'
})
export class CellDetailApiService {

  constructor(private baseHttp: BaseHttpService) {}

  // Create a new cell detail
  create(request: CellDetailRequest): Observable<CellDetailResponse> {
    return this.baseHttp.post<CellDetailResponse>(API_CONFIG.endpoints.cellDetails, request);
  }

  // Get cell detail by ID
  getById(id: number): Observable<CellDetailResponse> {
    return this.baseHttp.get<CellDetailResponse>(`${API_CONFIG.endpoints.cellDetails}/${id}`);
  }

  // Update cell detail
  update(id: number, request: CellDetailRequest): Observable<CellDetailResponse> {
    return this.baseHttp.put<CellDetailResponse>(`${API_CONFIG.endpoints.cellDetails}/${id}`, request);
  }

  // Delete cell detail
  delete(id: number): Observable<void> {
    return this.baseHttp.delete<void>(`${API_CONFIG.endpoints.cellDetails}/${id}`);
  }

  // Get all cell details
  getAll(): Observable<CellDetailResponse[]> {
    return this.baseHttp.get<CellDetailResponse[]>(API_CONFIG.endpoints.cellDetails);
  }
}