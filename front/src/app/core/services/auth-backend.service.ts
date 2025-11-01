import { Injectable, signal, inject } from '@angular/core';
import { Observable, BehaviorSubject, tap, of, catchError, throwError, map } from 'rxjs';
import { HttpClient } from '@angular/common/http';
import { API_CONFIG } from '../api/api.config';
import { 
  LoginRequest, 
  AuthResponse, 
  RegisterRequest,
  RegisterResponse, 
  UserDto, 
  ChangePasswordRequest, 
  ForgotPasswordRequest, 
  ResetPasswordRequest, 
  RefreshTokenRequest,
  RefreshTokenResponse,
  Permission 
} from '../models/auth.models';
import { PermissionService } from './permission.service';

@Injectable({ providedIn: 'root' })
export class AuthBackendService {
  private readonly TOKEN_KEY = 'auth_token';
  private readonly REFRESH_TOKEN_KEY = 'refresh_token';
  private readonly USER_KEY = 'auth_current_user';

  private currentUserSubject = new BehaviorSubject<UserDto | null>(this.getCurrentUser());
  public currentUser$ = this.currentUserSubject.asObservable();
  
  private _isLoggedIn = signal<boolean>(!!this.getToken());
  public isLoggedIn = this._isLoggedIn.asReadonly();

  private permissionService = inject(PermissionService);

  constructor(private http: HttpClient) {}

  // Authentication methods (use auth port 8090)
  login(request: LoginRequest): Observable<AuthResponse> {
    const authUrl = `${API_CONFIG.authBaseUrl}${API_CONFIG.endpoints.auth.login}`;
    return this.http.post<AuthResponse>(authUrl, request)
      .pipe(
        tap((response: AuthResponse) => {
          this.storeTokens(response);
          this._isLoggedIn.set(true);
          
          // Stocker les permissions et rôles de l'utilisateur
          if (response.roles && response.permissions) {
            this.permissionService.setUserPermissions(response.roles, response.permissions);
          }
          // Essayer de charger l'utilisateur complet immédiatement (nom + email distincts)
          this.loadCurrentUser().subscribe({ error: () => {} });
        })
      );
  }

  // Charge l'utilisateur courant depuis l'API (priorité: id, sinon recherche par email) et met à jour le store
  loadCurrentUser(): Observable<UserDto | null> {
    const token = this.getToken();
    if (!token) return of(null);
    // Décoder payload
    let payload: any = null;
    try { payload = JSON.parse(atob(token.split('.')[1])); } catch { payload = null; }
    const existing = this.getCurrentUser();
    if (existing && existing.name && existing.name.trim() && existing.name !== existing.email) {
      return of(existing);
    }
  const sub = payload?.sub;
  // Si le token ne fournit pas explicitement email mais que sub ressemble à un email, on l'utilise
  let email: string | undefined = payload?.email;
  if (!email && typeof sub === 'string' && sub.includes('@')) email = sub;
    const numericId = sub && !isNaN(parseInt(sub,10)) ? parseInt(sub,10) : null;

    if (numericId) {
      return this.getCurrentUserFromBackend(numericId).pipe(
        catchError(err => {
          console.error('❌ loadCurrentUser (id) error:', err);
          if (email) {
            return this.getAllUsers().pipe(
              map((list: UserDto[]) => {
                const match = list.find((u: UserDto) => u.email === email) || null;
                if (match) this.setCurrentUser(match);
                return match;
              }),
              catchError(() => of(null))
            ) as Observable<UserDto | null>;
          }
          return of(null);
        })
      ) as Observable<UserDto | null>;
    }

    if (email) {
      return this.getAllUsers().pipe(
        map((list: UserDto[]) => {
          const match = list.find((u: UserDto) => u.email === email) || null;
          if (match) this.setCurrentUser(match);
          return match;
        }),
        catchError(err => { console.error('❌ loadCurrentUser (email) error:', err); return of(null); })
      ) as Observable<UserDto | null>;
    }
    return of(null);
  }

  register(request: RegisterRequest): Observable<RegisterResponse> {
    const authUrl = `${API_CONFIG.authBaseUrl}${API_CONFIG.endpoints.auth.register}`;
    return this.http.post<RegisterResponse>(authUrl, request);
  }

  logout(): Observable<void> {
    const token = this.getToken();
    if (token) {
      const authUrl = `${API_CONFIG.authBaseUrl}${API_CONFIG.endpoints.auth.logout}`;
      return this.http.post<void>(authUrl, {})
        .pipe(
          tap(() => this.clearAuthData())
        );
    } else {
      this.clearAuthData();
      return of(void 0);
    }
  }

  refreshToken(): Observable<RefreshTokenResponse> {
    const refreshToken = this.getRefreshToken();
    if (!refreshToken) {
      throw new Error('No refresh token available');
    }

    const request: RefreshTokenRequest = { refreshToken };
    const authUrl = `${API_CONFIG.authBaseUrl}${API_CONFIG.endpoints.auth.refresh}`;
    return this.http.post<RefreshTokenResponse>(authUrl, request)
      .pipe(
        tap((response: RefreshTokenResponse) => {
          // Mettre à jour le token d'accès
          localStorage.setItem(this.TOKEN_KEY, response.accessToken);
          if (response.refreshToken) {
            localStorage.setItem(this.REFRESH_TOKEN_KEY, response.refreshToken);
          }
        })
      );
  }

  changePassword(request: ChangePasswordRequest): Observable<void> {
    const authUrl = `${API_CONFIG.authBaseUrl}${API_CONFIG.endpoints.auth.changePassword}`;
    return this.http.post<void>(authUrl, request);
  }

  forgotPassword(request: ForgotPasswordRequest): Observable<void> {
    const authUrl = `${API_CONFIG.authBaseUrl}${API_CONFIG.endpoints.auth.forgotPassword}`;
    return this.http.post<void>(authUrl, request);
  }

  resetPassword(request: ResetPasswordRequest): Observable<void> {
    const authUrl = `${API_CONFIG.authBaseUrl}${API_CONFIG.endpoints.auth.resetPassword}`;
    return this.http.post<void>(authUrl, request);
  }

  // User management methods
  getCurrentUserFromBackend(userId?: number): Observable<UserDto> {
    let id = userId;
    if (!id) {
      const currentUser = this.getCurrentUser();
      if (!currentUser?.id) {
  return throwError(() => new Error('No current user available and no user ID provided'));
      }
      id = currentUser.id;
    }

    const authUrl = `${API_CONFIG.authBaseUrl}${API_CONFIG.endpoints.users}/${id}`;
    return this.http.get<UserDto>(authUrl)
      .pipe(
        tap((user: UserDto) => {
          this.storeCurrentUser(user);
          this.currentUserSubject.next(user);
        })
      );
  }

  getAllUsers(): Observable<UserDto[]> {
    const authUrl = `${API_CONFIG.authBaseUrl}${API_CONFIG.endpoints.users}`;
    
    return this.http.get<UserDto[]>(authUrl).pipe(
      tap(users => console.log('✅ Users récupérés:', users.length, 'utilisateurs')),
      catchError(err => {
        console.error('❌ ERREUR getAllUsers:', err);
        console.error('📍 URL appelée:', authUrl);
        console.error('🌐 Status:', err.status);
        console.error('💬 Message:', err.message);
        console.error('📄 Détails complets:', err);
        return throwError(() => err);
      })
    );
  }

  getUserById(id: number): Observable<UserDto> {
    const authUrl = `${API_CONFIG.authBaseUrl}${API_CONFIG.endpoints.users}/${id}`;
    return this.http.get<UserDto>(authUrl);
  }

  updateUser(id: number, user: Partial<UserDto>): Observable<UserDto> {
    const authUrl = `${API_CONFIG.authBaseUrl}${API_CONFIG.endpoints.users}/${id}`;
    return this.http.put<UserDto>(authUrl, user)
      .pipe(
        tap((updatedUser: UserDto) => {
          if (id === this.getCurrentUser()?.id) {
            this.storeCurrentUser(updatedUser);
            this.currentUserSubject.next(updatedUser);
          }
        })
      );
  }

  deleteUser(id: number): Observable<void> {
    const authUrl = `${API_CONFIG.authBaseUrl}${API_CONFIG.endpoints.users}/${id}`;
    return this.http.delete<void>(authUrl);
  }

  // Permission checking
  hasPermission(permission: Permission): boolean {
  return this.permissionService.hasPermission(permission);
  }

  hasAnyPermission(permissions: Permission[]): boolean {
  return permissions.some(permission => this.permissionService.hasPermission(permission));
  }

  // Token management
  private storeTokens(response: AuthResponse): void {
    localStorage.setItem(this.TOKEN_KEY, response.token);
    localStorage.setItem(this.REFRESH_TOKEN_KEY, response.refreshToken);
  }

  private storeCurrentUser(user: UserDto): void {
    console.log('💾 storeCurrentUser - Stockage de l\'utilisateur:', user);
    localStorage.setItem(this.USER_KEY, JSON.stringify(user));
    console.log('✅ Utilisateur stocké dans localStorage avec la clé:', this.USER_KEY);
  }

  // Public helper to set current user programmatically and notify subscribers
  setCurrentUser(user: UserDto): void {
    console.log('🔧 setCurrentUser appelé avec:', user);
    this.storeCurrentUser(user);
    this.currentUserSubject.next(user);
    console.log('✅ Utilisateur actuel mis à jour et notifié aux subscribers');
  }

  getToken(): string | null {
    return localStorage.getItem(this.TOKEN_KEY);
  }

  private getRefreshToken(): string | null {
    return localStorage.getItem(this.REFRESH_TOKEN_KEY);
  }

  getCurrentUser(): UserDto | null {
    try {
      const user = localStorage.getItem(this.USER_KEY);
      if (user) {
        const parsedUser = JSON.parse(user);

        // If roles are missing or empty in stored user, try to merge roles from the token payload
        if (!parsedUser.roles || parsedUser.roles.length === 0) {
          const tokenUser = this.getUserFromToken();
          if (tokenUser && tokenUser.roles && tokenUser.roles.length > 0) {
            parsedUser.roles = tokenUser.roles;
            // persist merged user so subsequent reads have roles available
            try {
              this.storeCurrentUser(parsedUser);
              // also notify subscribers
              this.currentUserSubject.next(parsedUser);
            } catch (e) {
              console.warn('⚠️ Impossible de stocker l\'utilisateur fusionné:', e);
            }
          }
        }

        return parsedUser;
      }
      console.log('🔍 getCurrentUser - Aucun utilisateur trouvé dans localStorage');
      
      // Fallback: essayer de récupérer l'utilisateur depuis le token JWT
      const fallbackUser = this.getUserFromToken();
      if (fallbackUser) {
        console.log('🔍 getCurrentUser - Utilisateur récupéré depuis le token:', fallbackUser);
        this.setCurrentUser(fallbackUser);
        return fallbackUser;
      }
      
      return null;
    } catch (error) {
      console.error('❌ Erreur lors de la récupération de l\'utilisateur:', error);
      // Nettoyer les données corrompues
      localStorage.removeItem(this.USER_KEY);
      return null;
    }
  }

  // Méthode de fallback pour récupérer l'utilisateur depuis le token JWT
  private getUserFromToken(): UserDto | null {
    try {
      const token = this.getToken();
      if (!token) {
        console.log('🔍 getUserFromToken - Aucun token trouvé');
        return null;
      }

      const payload = JSON.parse(atob(token.split('.')[1]));
      console.log('🔍 getUserFromToken - Payload du token:', payload);

      // Créer un utilisateur minimal à partir du token
      // Collect possible role sources from common token shapes
      const collect = (src: any) => {
        if (!src) return [];
        if (Array.isArray(src)) return src;
        return [src];
      };

      let rawCandidates: any[] = [];
      rawCandidates = rawCandidates.concat(collect(payload.roles));
      rawCandidates = rawCandidates.concat(collect(payload.authorities));
      rawCandidates = rawCandidates.concat(collect(payload.permissions));
      rawCandidates = rawCandidates.concat(collect(payload.scope));

      // Keycloak style
      if (payload.realm_access && Array.isArray(payload.realm_access.roles)) {
        rawCandidates = rawCandidates.concat(payload.realm_access.roles);
      }
      if (payload.resource_access && typeof payload.resource_access === 'object') {
        Object.keys(payload.resource_access).forEach(k => {
          const r = payload.resource_access[k];
          if (r && Array.isArray(r.roles)) rawCandidates = rawCandidates.concat(r.roles);
        });
      }

      // Normalize roles: token entries may be strings or objects
      const normalizedRoles: string[] = rawCandidates
        .map((r: any) => {
          if (!r) return '';
          if (typeof r === 'string') return r;
          return r.name || r.role || r.authority || '';
        })
        .filter((v: string) => !!v);

      const fallbackUser: UserDto = {
        id: payload.sub ? Number(payload.sub) : 0,
        name: payload.name || payload.username || payload.sub || '',
        email: payload.email || payload.sub || '',
        roles: normalizedRoles
      };

      console.log('🔍 getUserFromToken - Utilisateur de fallback créé:', fallbackUser);
      return fallbackUser;
    } catch (error) {
      console.error('❌ Erreur lors de la récupération de l\'utilisateur depuis le token:', error);
      return null;
    }
  }

  private clearAuthData(): void {
    localStorage.removeItem(this.TOKEN_KEY);
    localStorage.removeItem(this.REFRESH_TOKEN_KEY);
    localStorage.removeItem(this.USER_KEY);
    this.currentUserSubject.next(null);
    this._isLoggedIn.set(false);
    
    // Effacer aussi les permissions et rôles
    this.permissionService.clearPermissions();
  }

  // Check if user is authenticated
  isAuthenticated(): boolean {
    return !!this.getToken();
  }

  // Get token expiration info
  isTokenExpired(): boolean {
    const token = this.getToken();
    if (!token) return true;

    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      const exp = payload.exp * 1000; // Convert to milliseconds
      return Date.now() >= exp;
    } catch {
      return true;
    }
  }
}