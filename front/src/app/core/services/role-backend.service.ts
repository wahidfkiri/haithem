import { Injectable } from '@angular/core';
import { Observable, tap, catchError, throwError } from 'rxjs';
import { HttpClient } from '@angular/common/http';
import { API_CONFIG } from '../api/api.config';
import { RoleResponse, RoleRequest, Role } from '../models/auth.models';

@Injectable({ providedIn: 'root' })
export class RoleBackendService {
  
  constructor(private http: HttpClient) {}

  // Get all roles (auth port 8090)
  getAllRoles(): Observable<RoleResponse[]> {
    const authUrl = `${API_CONFIG.authBaseUrl}${API_CONFIG.endpoints.roles}`;
    console.log('🔄 getAllRoles() - Appel vers:', authUrl);
    console.log('🌐 API_CONFIG.authBaseUrl:', API_CONFIG.authBaseUrl);
    console.log('📡 Endpoint roles:', API_CONFIG.endpoints.roles);
    
    return this.http.get<RoleResponse[]>(authUrl).pipe(
      tap(roles => {
        console.log('✅ Roles récupérés du backend:', roles);
        console.log('📊 Nombre:', roles.length, 'rôles');
        console.log('📄 Premier rôle:', roles[0]);
      }),
      catchError(err => {
        console.error('❌ ERREUR getAllRoles:', err);
        console.error('📍 URL appelée:', authUrl);
        console.error('🌐 Status:', err.status);
        console.error('💬 Message:', err.message);
        console.error('🔒 CORS Error?', err.message.includes('CORS'));
        console.error('📄 Détails complets:', err);
        return throwError(() => err);
      })
    );
  }

  // Get role by ID
  getRoleById(id: number): Observable<RoleResponse> {
    const authUrl = `${API_CONFIG.authBaseUrl}${API_CONFIG.endpoints.roles}/${id}`;
    return this.http.get<RoleResponse>(authUrl);
  }

  // Create new role
  createRole(request: RoleRequest): Observable<RoleResponse> {
    const authUrl = `${API_CONFIG.authBaseUrl}${API_CONFIG.endpoints.roles}`;
    return this.http.post<RoleResponse>(authUrl, request);
  }

  // Update role
  updateRole(id: number, name: string, description: string): Observable<Role> {
    const authUrl = `${API_CONFIG.authBaseUrl}${API_CONFIG.endpoints.roles}/${id}?name=${encodeURIComponent(name)}&description=${encodeURIComponent(description)}`;
    return this.http.put<Role>(authUrl, {});
  }

  // Delete role
  deleteRole(id: number): Observable<void> {
    const authUrl = `${API_CONFIG.authBaseUrl}${API_CONFIG.endpoints.roles}/${id}`;
    return this.http.delete<void>(authUrl);
  }

  // Assign role to user
  assignRoleToUser(roleId: number, userId: number): Observable<void> {
    const authUrl = `${API_CONFIG.authBaseUrl}${API_CONFIG.endpoints.roles}/${roleId}/users/${userId}`;
    return this.http.post<void>(authUrl, {});
  }

  // Remove role from user
  removeRoleFromUser(roleId: number, userId: number): Observable<void> {
    const authUrl = `${API_CONFIG.authBaseUrl}${API_CONFIG.endpoints.roles}/${roleId}/users/${userId}`;
    return this.http.delete<void>(authUrl);
  }

  // Bulk assign roles to user
  assignRolesToUser(userId: number, roleIds: number[]): Observable<void> {
    const authUrl = `${API_CONFIG.authBaseUrl}${API_CONFIG.endpoints.roles}/users/${userId}/bulk-assign`;
    return this.http.post<void>(authUrl, roleIds);
  }
}