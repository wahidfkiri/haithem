import { Injectable, signal, computed } from '@angular/core';
import { Permission } from '../models/auth.models';

export interface UserPermissions {
  roles: string[];
  permissions: Permission[];
  lastUpdated: number;
}

@Injectable({
  providedIn: 'root'
})
export class PermissionService {
  private readonly PERMISSIONS_KEY = 'user_permissions';
  private readonly ROLES_KEY = 'user_roles';
  private readonly PERMISSIONS_TIMESTAMP_KEY = 'permissions_timestamp';
  
  // Signals pour les permissions et rôles
  private _permissions = signal<Permission[]>([]);
  private _roles = signal<string[]>([]);
  private _lastUpdated = signal<number>(0);
  
  // Signaux publics en lecture seule
  public permissions = this._permissions.asReadonly();
  public roles = this._roles.asReadonly();
  public lastUpdated = this._lastUpdated.asReadonly();
  
  // Computed signals pour les vérifications
  public hasAnyPermission = computed(() => this._permissions().length > 0);
  public hasAnyRoleSignal = computed(() => this._roles().length > 0);
  
  constructor() {
    this.loadFromStorage();
  }
  
  /**
   * Stocke les permissions et rôles de l'utilisateur
   */
  setUserPermissions(roles: string[], permissions: Permission[]): void {
    
    this._roles.set(roles);
    this._permissions.set(permissions);
    this._lastUpdated.set(Date.now());
    
    // Stockage dans localStorage
    this.saveToStorage();
  }
  
  /**
   * Vérifie si l'utilisateur a une permission spécifique
   */
  hasPermission(permission: Permission): boolean {
    const hasPerm = this._permissions().includes(permission);
    return hasPerm;
  }
  
  /**
   * Vérifie si l'utilisateur a au moins une des permissions spécifiées
   */
  hasAnyOfPermissions(permissions: Permission[]): boolean {
    return permissions.some(permission => this.hasPermission(permission));
  }
  
  /**
   * Vérifie si l'utilisateur a toutes les permissions spécifiées
   */
  hasAllPermissions(permissions: Permission[]): boolean {
    return permissions.every(permission => this.hasPermission(permission));
  }
  
  /**
   * Vérifie si l'utilisateur a un rôle spécifique
   */
  hasRole(role: string): boolean {
    const hasRole = this._roles().includes(role);
    return hasRole;
  }
  
  /**
   * Vérifie si l'utilisateur a au moins un des rôles spécifiés
   */
  hasAnyRole(roles: string[]): boolean {
    return roles.some(role => this.hasRole(role));
  }
  
  /**
   * Vérifie si l'utilisateur a tous les rôles spécifiés
   */
  hasAllRoles(roles: string[]): boolean {
    return roles.every(role => this.hasRole(role));
  }
  
  /**
   * Vérifie si l'utilisateur est admin
   */
  isAdmin(): boolean {
    return this.hasRole('SUPER_ADMIN') || this.hasRole('ADMIN');
  }
  
  /**
   * Vérifie si l'utilisateur peut créer des éléments
   */
  canCreate(): boolean {
    return this.hasAnyOfPermissions([
      'CREATE_USER', 'CREATE_TANK', 'CREATE_RACK', 'CREATE_BOX', 'CREATE_CELL', 'CREATE_ROLE'
    ]);
  }
  
  /**
   * Vérifie si l'utilisateur peut modifier des éléments
   */
  canUpdate(): boolean {
    return this.hasAnyOfPermissions([
      'UPDATE_USER', 'UPDATE_CELL', 'UPDATE_ROLE'
    ]);
  }
  
  /**
   * Vérifie si l'utilisateur peut supprimer des éléments
   */
  canDelete(): boolean {
    return this.hasAnyOfPermissions([
      'DELETE_USER', 'DELETE_TANK', 'DELETE_RACK', 'DELETE_BOX', 'DELETE_CELL', 'DELETE_ROLE'
    ]);
  }
  
  /**
   * Vérifie si l'utilisateur peut voir des éléments
   */
  canView(): boolean {
    return this.hasAnyOfPermissions([
      'VIEW_USER', 'VIEW_TANK', 'VIEW_RACK', 'VIEW_BOX', 'VIEW_CELL', 'VIEW_ROLE'
    ]);
  }
  
  /**
   * Efface toutes les permissions et rôles (logout)
   */
  clearPermissions(): void {
    
    this._roles.set([]);
    this._permissions.set([]);
    this._lastUpdated.set(0);
    
    // Nettoyage du localStorage
    this.clearStorage();
  }
  
  /**
   * Charge les permissions depuis le localStorage
   */
  private loadFromStorage(): void {
    try {
      const roles = localStorage.getItem(this.ROLES_KEY);
      const permissions = localStorage.getItem(this.PERMISSIONS_KEY);
      const timestamp = localStorage.getItem(this.PERMISSIONS_TIMESTAMP_KEY);
      
      if (roles && permissions && timestamp) {
        this._roles.set(JSON.parse(roles));
        this._permissions.set(JSON.parse(permissions));
        this._lastUpdated.set(parseInt(timestamp));
        
      }
    } catch (error) {
      console.error('❌ PermissionService - Erreur lors du chargement des permissions:', error);
      this.clearStorage();
    }
  }
  
  /**
   * Sauvegarde les permissions dans le localStorage
   */
  private saveToStorage(): void {
    try {
      localStorage.setItem(this.ROLES_KEY, JSON.stringify(this._roles()));
      localStorage.setItem(this.PERMISSIONS_KEY, JSON.stringify(this._permissions()));
      localStorage.setItem(this.PERMISSIONS_TIMESTAMP_KEY, this._lastUpdated().toString());
    } catch (error) {
      console.error('❌ PermissionService - Erreur lors de la sauvegarde des permissions:', error);
    }
  }
  
  /**
   * Efface les permissions du localStorage
   */
  private clearStorage(): void {
    localStorage.removeItem(this.ROLES_KEY);
    localStorage.removeItem(this.PERMISSIONS_KEY);
    localStorage.removeItem(this.PERMISSIONS_TIMESTAMP_KEY);
  }
  
  /**
   * Vérifie si les permissions sont expirées (plus de 24h)
   */
  isExpired(): boolean {
    const now = Date.now();
    const lastUpdate = this._lastUpdated();
    const expirationTime = 24 * 60 * 60 * 1000; // 24 heures en millisecondes
    
    return (now - lastUpdate) > expirationTime;
  }
  
  /**
   * Rafraîchit les permissions si elles sont expirées
   */
  refreshIfExpired(): boolean {
    if (this.isExpired()) {
      this.clearPermissions();
      return true; // Expirées
    }
    return false; // Pas expirées
  }
}
