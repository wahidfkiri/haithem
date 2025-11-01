import { HttpInterceptorFn, HttpRequest, HttpHandlerFn } from '@angular/common/http';
import { catchError, throwError, tap } from 'rxjs';

export const authInterceptor: HttpInterceptorFn = (req: HttpRequest<any>, next: HttpHandlerFn) => {
  // Get token from localStorage
  const token = localStorage.getItem('auth_token');

  
    // Only skip Authorization for known public auth endpoints (login, refresh, forgot, reset)
    const publicAuthPaths = [
      '/auth/login',
      '/auth/refresh',
      '/auth/forgot-password',
      '/auth/reset-password'
    ];
    const isPublicAuth = publicAuthPaths.some(p => req.url.includes(p));

    let authReq = req;
    if (token && !isPublicAuth) {
      // Attach token for protected endpoints (including e.g. /auth/register which may require admin)
      authReq = req.clone({
        setHeaders: {
          Authorization: `Bearer ${token}`
        }
      });
    } else if (isPublicAuth) {
      console.log('ℹ️ Requête vers endpoint d\'authentification public - Authorization non ajoutée:', req.url);
    } else {
      console.log('⚠️ Aucun token - requête sans Authorization pour:', req.url);
    }
  
  return next(authReq).pipe(
    tap(event => {
      if (event.type === 4) { // HttpResponse
        console.log('✅ Réponse HTTP reçue pour:', req.url, 'Status:', (event as any).status);
      }
    }),
    catchError((error: any) => {
      console.error('❌ ERREUR INTERCEPTÉE:', error);
      console.error('📍 URL:', req.url);
      console.error('🌐 Status:', error.status);
      console.error('💬 Message:', error.message);
      console.error('🔒 Est-ce CORS?:', error.message?.includes('CORS') || error.status === 0);
      console.error('📄 Error complet:', error);
      
      // Handle 401 Unauthorized - token expired
      if (error.status === 401 && token) {
        console.log('🔄 Token expiré, tentative de refresh...');
        // Try to refresh token
        const refreshToken = localStorage.getItem('refresh_token');
        if (refreshToken) {
          // You can implement refresh token logic here
          // For now, just clear tokens and redirect to login
          localStorage.removeItem('auth_token');
          localStorage.removeItem('refresh_token');
          localStorage.removeItem('auth_current_user');
          // Redirect to login page or emit logout event
          window.location.href = '/login';
        }
      }
      return throwError(() => error);
    })
  );
};