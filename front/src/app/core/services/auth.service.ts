import { Injectable, signal } from '@angular/core';
import { AppUser, Role, SYSTEM_ROLES, computePermissions } from '../models/auth.models';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly KEY = 'auth_current_user';
  private readonly USERS_KEY = 'auth_users';
  private readonly ROLES_KEY = 'auth_roles';

  private _currentUser = signal<AppUser | null>(this.readCurrentUser());
  currentUser = this._currentUser.asReadonly();
  logged = signal<boolean>(!!this._currentUser());
  private _roles = signal<Role[]>(this.readRoles());
  roles = this._roles.asReadonly();
  private _users = signal<AppUser[]>(this.readUsers());
  users = this._users.asReadonly();

  // ---------- Public API ----------
  login(email: string, password: string): boolean {
    // simplifié: mot de passe ignoré sauf super admin
    const users = this._users();
    const user = users.find(u => u.email.toLowerCase() === email.toLowerCase());
    if (!user) return false;
    if (email === 'mahmoud.frikha@gmail.com' && password !== 'mahmoud123') return false; // super admin simple check
    this.persistCurrentUser(user);
    return true;
  }

  logout(): void {
    localStorage.removeItem(this.KEY);
    this._currentUser.set(null);
    this.logged.set(false);
  }

  hasPermission(perm: string): boolean {
    // Simplified - just check if user is logged in for legacy compatibility
    return !!this._currentUser();
  }

  // User management (front only)
  createUser(data: { name: string; email: string; roles: string[] }): AppUser {
    const id = Math.floor(Math.random() * 1000000); // Generate number ID
    const user: AppUser = {
      id,
      name: data.name,
      email: data.email,
      roles: data.roles
    };
    const list = [...this._users(), user];
    this._users.set(list); this.saveUsers();
    return user;
  }

  updateUser(id: number, patch: Partial<{ name: string; email: string; roles: string[] }>): AppUser | null {
    const list = this._users().map(u => {
      if (u.id !== id) return u;
      const newRoles = patch.roles ?? u.roles;
      return {
        ...u,
        name: patch.name || u.name,
        email: patch.email || u.email,
        roles: newRoles
      };
    });
    const user = list.find(u => u.id === id) || null;
    this._users.set(list); this.saveUsers();
    if (user && this._currentUser()?.id === id) this.persistCurrentUser(user);
    return user;
  }

  deleteUser(id: number): void {
    this._users.set(this._users().filter(u => u.id !== id));
    this.saveUsers();
    if (this._currentUser()?.id === id) this.logout();
  }

  // Role management (custom roles only)
  createRole(data: { name: string; label: string; permissions: string[] }): Role {
    const id = Math.floor(Math.random() * 1000000); // Generate number ID
    const role: Role = {
      id,
      name: data.name.toUpperCase(),
      description: data.label,
      permissions: data.permissions as any[]
    };
    this._roles.set([...this._roles(), role]); this.saveRoles();
    return role;
  }

  updateRole(id: number, patch: Partial<{ name: string; label: string; permissions: string[] }>): Role | null {
    const list = this._roles().map(r => r.id === id ? {
      ...r,
      name: patch.name || r.name,
      description: patch.label || r.description,
      permissions: (patch.permissions as any[]) || r.permissions
    } : r);
    const role = list.find(r => r.id === id) || null;
    this._roles.set(list); this.saveRoles();
    return role;
  }

  deleteRole(id: number): void {
    this._roles.set(this._roles().filter(r => r.id !== id));
    this.saveRoles();
    // Remove from users (role names, not IDs)
    this._users.set(this._users().map(u => ({ ...u, roles: u.roles.filter(roleName => {
      const role = this._roles().find(r => r.name === roleName);
      return role?.id !== id;
    }) })));
  }

  // ---------- Internal helpers ----------
  private readCurrentUser(): AppUser | null {
    try { const raw = localStorage.getItem(this.KEY); return raw? JSON.parse(raw): null; } catch { return null; }
  }
  private readUsers(): AppUser[] {
    try { const raw = localStorage.getItem(this.USERS_KEY); if (raw) return JSON.parse(raw); } catch {}
    // Seed default super admin user
    const superRole = this.ensureSystemRoles();
    const superUser: AppUser = {
      id: 1, // Number ID
      name: 'Super Admin',
      email: 'mahmoud.frikha@gmail.com',
      roles: [superRole.name] // Use role name instead of ID
    };
    localStorage.setItem(this.USERS_KEY, JSON.stringify([superUser]));
    return [superUser];
  }
  private readRoles(): Role[] {
    try { const raw = localStorage.getItem(this.ROLES_KEY); if (raw) return JSON.parse(raw); } catch {}
    // Seed system roles
    const seeded: Role[] = SYSTEM_ROLES.map((r: any, index: number) => ({ id: index + 1, ...r }));
    localStorage.setItem(this.ROLES_KEY, JSON.stringify(seeded));
    return seeded;
  }
  private ensureSystemRoles(): Role {
    const roles = this.readRoles();
    const superRole = roles.find(r => r.name === 'SUPER_ADMIN')!;
    return superRole;
  }
  private persistCurrentUser(user: AppUser){
    localStorage.setItem(this.KEY, JSON.stringify(user));
    this._currentUser.set(user);
    this.logged.set(true);
  }
  private saveUsers(){ localStorage.setItem(this.USERS_KEY, JSON.stringify(this._users())); }
  private saveRoles(){ localStorage.setItem(this.ROLES_KEY, JSON.stringify(this._roles())); }
  private recomputeAllUserPermissions(){
    // Simplified - no permissions computation needed for compatibility
    this.saveUsers();
  }
}
