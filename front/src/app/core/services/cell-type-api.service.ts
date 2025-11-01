import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { BaseHttpService } from './base-http.service';
import { API_CONFIG } from '../api/api.config';
import {
  CellTypeRequest,
  CellTypeResponse
} from '../models/api.models';

@Injectable({
  providedIn: 'root'
})
export class CellTypeApiService {

  constructor(private baseHttp: BaseHttpService) {}

  // Create a new cell type
  create(request: CellTypeRequest): Observable<CellTypeResponse> {
    return this.baseHttp.post<CellTypeResponse>(API_CONFIG.endpoints.cellTypes, request);
  }

  // Get cell type by ID
  getById(id: number): Observable<CellTypeResponse> {
    return this.baseHttp.get<CellTypeResponse>(`${API_CONFIG.endpoints.cellTypes}/${id}`);
  }

  // Update cell type
  update(id: number, request: CellTypeRequest): Observable<CellTypeResponse> {
    return this.baseHttp.put<CellTypeResponse>(`${API_CONFIG.endpoints.cellTypes}/${id}`, request);
  }

  // Delete cell type
  delete(id: number): Observable<void> {
    return this.baseHttp.delete<void>(`${API_CONFIG.endpoints.cellTypes}/${id}`);
  }

  // Get all cell types
  getAll(): Observable<CellTypeResponse[]> {
    return this.baseHttp.get<CellTypeResponse[]>(API_CONFIG.endpoints.cellTypes);
  }
}