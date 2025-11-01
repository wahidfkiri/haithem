import { Injectable } from '@angular/core';
import { HttpClient, HttpParams, HttpHeaders } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError, retry } from 'rxjs/operators';
import { API_CONFIG } from '../api/api.config';
import { ApiError, PageResponse } from '../models/api.models';

@Injectable({
  providedIn: 'root'
})
export class BaseHttpService {

  constructor(private http: HttpClient) {}

  private getFullUrl(endpoint: string): string {
    return `${API_CONFIG.baseUrl}${endpoint}`;
  }

  private getDefaultHeaders(): HttpHeaders {
    return new HttpHeaders({
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    });
  }

  // GET request
  get<T>(endpoint: string, params?: any, skipLoading = false): Observable<T> {
    let httpParams = new HttpParams();
    if (params) {
      Object.keys(params).forEach(key => {
        if (params[key] !== null && params[key] !== undefined) {
          httpParams = httpParams.set(key, params[key].toString());
        }
      });
    }

    const headers = skipLoading 
      ? this.getDefaultHeaders().set('X-Skip-Loading', 'true')
      : this.getDefaultHeaders();

    return this.http.get<T>(this.getFullUrl(endpoint), {
      params: httpParams,
      headers
    }).pipe(
      retry(API_CONFIG.retryAttempts),
      catchError(this.handleError)
    );
  }

  // POST request
  post<T>(endpoint: string, body: any, skipLoading = false): Observable<T> {
    let headers = skipLoading 
      ? this.getDefaultHeaders().set('X-Skip-Loading', 'true')
      : this.getDefaultHeaders();

    // If body is FormData, remove Content-Type to let browser set it with boundary
    if (body instanceof FormData) {
      headers = headers.delete('Content-Type');
    }

    return this.http.post<T>(this.getFullUrl(endpoint), body, {
      headers
    }).pipe(
      catchError(this.handleError)
    );
  }

  // PUT request
  put<T>(endpoint: string, body: any, skipLoading = false): Observable<T> {
    const headers = skipLoading 
      ? this.getDefaultHeaders().set('X-Skip-Loading', 'true')
      : this.getDefaultHeaders();

    return this.http.put<T>(this.getFullUrl(endpoint), body, {
      headers
    }).pipe(
      catchError(this.handleError)
    );
  }

  // DELETE request
  delete<T>(endpoint: string, skipLoading = false): Observable<T> {
    const headers = skipLoading 
      ? this.getDefaultHeaders().set('X-Skip-Loading', 'true')
      : this.getDefaultHeaders();

    return this.http.delete<T>(this.getFullUrl(endpoint), {
      headers
    }).pipe(
      catchError(this.handleError)
    );
  }

  // Paginated GET request
  getPaginated<T>(endpoint: string, page = 0, size = 10, params?: any): Observable<PageResponse<T>> {
    const paginationParams = {
      page: page.toString(),
      size: size.toString(),
      ...params
    };

    return this.get<PageResponse<T>>(endpoint, paginationParams);
  }

  private handleError = (error: any): Observable<never> => {
    // Error is already handled by ErrorInterceptor
    return throwError(() => error);
  };
}