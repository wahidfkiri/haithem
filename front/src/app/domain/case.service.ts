import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Case, CreateCaseDto } from './case.model';

@Injectable({
  providedIn: 'root'
})
export class CaseService {
  private readonly apiUrl = '/api/cases';

  constructor(private http: HttpClient) {}

  createCase(dto: CreateCaseDto): Observable<Case> {
    return this.http.post<Case>(this.apiUrl, dto);
  }

  getCaseById(id: string): Observable<Case> {
    return this.http.get<Case>(`${this.apiUrl}/${id}`);
  }

  updateCase(id: string, dto: Partial<CreateCaseDto>): Observable<Case> {
    return this.http.put<Case>(`${this.apiUrl}/${id}`, dto);
  }

  deleteCase(id: string): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }
}
