import { Injectable } from '@angular/core';
import { HttpInterceptor, HttpRequest, HttpHandler, HttpEvent, HttpErrorResponse } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { ApiError } from '../models/api.models';

@Injectable()
export class ErrorInterceptor implements HttpInterceptor {

  intercept(req: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
    return next.handle(req).pipe(
      catchError((error: HttpErrorResponse) => {
        let apiError: ApiError;

        if (error.error instanceof ErrorEvent) {
          // Client-side error
          apiError = {
            status: 0,
            message: `Erreur réseau: ${error.error.message}`,
            timestamp: new Date().toISOString(),
            path: req.url
          };
        } else {
          // Server-side error
          apiError = {
            status: error.status,
            message: this.getErrorMessage(error),
            timestamp: new Date().toISOString(),
            path: req.url
          };
        }

        console.error('API Error:', apiError);
        return throwError(() => apiError);
      })
    );
  }

  private getErrorMessage(error: HttpErrorResponse): string {
    switch (error.status) {
      case 400:
        return error.error?.message || 'Requête invalide';
      case 401:
        return 'Non autorisé - Veuillez vous connecter';
      case 403:
        return 'Accès interdit';
      case 404:
        return 'Ressource non trouvée';
      case 409:
        return error.error?.message || 'Conflit - La ressource existe déjà';
      case 422:
        return error.error?.message || 'Données invalides';
      case 500:
        return 'Erreur serveur interne';
      case 503:
        return 'Service temporairement indisponible';
      default:
        return error.error?.message || `Erreur ${error.status}: ${error.statusText}`;
    }
  }
}