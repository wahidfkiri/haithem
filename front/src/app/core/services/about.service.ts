import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_CONFIG } from '../api/api.config';

export interface AboutResponse { id: number; content: string; updateAt?: string; }
export interface AboutRequest { content: string; }

@Injectable({ providedIn: 'root' })
export class AboutService {
  private base = API_CONFIG.baseUrl + '/about';
  constructor(private http: HttpClient) {}
  get(): Observable<AboutResponse> { return this.http.get<AboutResponse>(this.base); }
  update(req: AboutRequest): Observable<AboutResponse> { return this.http.put<AboutResponse>(this.base, req); }
}
