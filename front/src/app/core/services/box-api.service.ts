import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { BaseHttpService } from './base-http.service';
import { API_CONFIG } from '../api/api.config';
import {
  BoxRequest,
  BoxResponse,
  BoxSummary
} from '../models/api.models';

@Injectable({
  providedIn: 'root'
})
export class BoxApiService {

  constructor(private baseHttp: BaseHttpService, private http: HttpClient) {}

  // Create a new box
  create(request: BoxRequest): Observable<BoxResponse> {
    return this.baseHttp.post<BoxResponse>(API_CONFIG.endpoints.boxes, request);
  }

  // Get box by ID
  getById(id: number): Observable<BoxResponse> {
    return this.baseHttp.get<BoxResponse>(`${API_CONFIG.endpoints.boxes}/${id}`);
  }

  // Update box
  update(id: number, request: BoxRequest): Observable<BoxResponse> {
    return this.baseHttp.put<BoxResponse>(`${API_CONFIG.endpoints.boxes}/${id}`, request);
  }

  // Delete box
  delete(id: number): Observable<void> {
    return this.baseHttp.delete<void>(`${API_CONFIG.endpoints.boxes}/${id}`);
  }

  // Get all boxes
  getAll(): Observable<BoxResponse[]> {
    return this.baseHttp.get<BoxResponse[]>(API_CONFIG.endpoints.boxes);
  }

  // Get boxes by rack ID - Backend doesn't have this endpoint, using getAll and filtering
  getByRackId(rackId: number): Observable<BoxResponse[]> {
    return this.baseHttp.get<BoxResponse[]>(API_CONFIG.endpoints.boxes).pipe(
      map((boxes: BoxResponse[]) => boxes.filter(box => box.rackId === rackId))
    );
  }

  // Export cells (FULL + RESERVED) of a box as CSV (Blob)
  exportCellsCsv(id: number | string): Observable<Blob> {
    const url = `${API_CONFIG.baseUrl}${API_CONFIG.endpoints.boxes}/${id}/cells/export-csv`;
    return this.http.get(url, { responseType: 'blob' });
  }
}