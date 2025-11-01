// Backend-compatible Permission enum
export type Permission =
  // User permissions
  | 'CREATE_USER'
  | 'UPDATE_USER'
  | 'VIEW_USER'
  | 'DELETE_USER'
  // Tank permissions
  | 'CREATE_TANK'
  | 'VIEW_TANK'
  | 'DELETE_TANK'
  // Rack permissions
  | 'CREATE_RACK'
  | 'VIEW_RACK'
  | 'DELETE_RACK'
  // Box permissions
  | 'CREATE_BOX'
  | 'VIEW_BOX'
  | 'DELETE_BOX'
  // Cell permissions
  | 'CREATE_CELL'
  | 'UPDATE_CELL'
  | 'VIEW_CELL'
  | 'DELETE_CELL'
  // Role permissions
  | 'CREATE_ROLE'
  | 'UPDATE_ROLE'
  | 'VIEW_ROLE'
  | 'DELETE_ROLE';

// Backend-compatible Role interface
export interface Role {
  id: number;
  name: string;
  description: string;
  permissions: Permission[];
}

// Backend-compatible User interface
export interface AppUser {
  id: number;
  name: string;
  email: string;
  roles: string[]; // role names - JSON deserializes Set as array
}

// Authentication DTOs matching backend
export interface LoginRequest {
  email: string;
  password: string;
}

export interface AuthResponse {
  token: string;
  refreshToken: string;
  tokenType: string;
  expiresIn: number;
  firstLogin: boolean;
  roles: string[];
  permissions: Permission[];
  // Champs optionnels si le backend renvoie directement l'utilisateur
  id?: number;
  name?: string;
  email?: string;
}

export interface RegisterRequest {
  name: string;
  email: string;
  roles: string[];
}

export interface RegisterResponse {
  message: string;
  email: string;
  password: string;
}

export interface RefreshTokenRequest {
  refreshToken: string;
}

export interface RefreshTokenResponse {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresIn: number;
}

export interface ChangePasswordRequest {
  email: string;
  oldPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export interface ForgotPasswordRequest {
  email: string;
}

export interface ResetPasswordRequest {
  token: string;
  newPassword: string;
  confirmPassword: string;
}

// User DTO for API responses
export interface UserDto {
  id: number;
  name: string;
  email: string;
  roles: string[]; // JSON deserializes Java Set<String> as string[]
}

// Role DTOs
export interface RoleRequest {
  name: string;
  description: string;
  permissions: Permission[];
}

export interface RoleResponse {
  id: number;
  name: string;
  description: string;
  permissions: Permission[];
}

export const DEFAULT_PERMISSIONS: Permission[] = [
  'VIEW_USER', 'VIEW_TANK', 'VIEW_RACK', 'VIEW_BOX', 'VIEW_CELL', 'VIEW_ROLE'
];

export const ADMIN_PERMISSIONS: Permission[] = [
  'CREATE_USER', 'UPDATE_USER', 'VIEW_USER', 'DELETE_USER',
  'CREATE_TANK', 'VIEW_TANK', 'DELETE_TANK',
  'CREATE_RACK', 'VIEW_RACK', 'DELETE_RACK',
  'CREATE_BOX', 'VIEW_BOX', 'DELETE_BOX',
  'CREATE_CELL', 'UPDATE_CELL', 'VIEW_CELL', 'DELETE_CELL',
  'CREATE_ROLE', 'UPDATE_ROLE', 'VIEW_ROLE', 'DELETE_ROLE'
];

// Legacy compatibility exports for old auth service
export const SYSTEM_ROLES: Omit<Role,'id'>[] = [
  { name: 'SUPER_ADMIN', description: 'Super-utilisateur', permissions: [...ADMIN_PERMISSIONS] },
  { name: 'POWER_USER', description: 'Utilisateur avancé', permissions: [...DEFAULT_PERMISSIONS] },
  { name: 'VIEWER', description: 'Utilisateur lecture', permissions: ['VIEW_USER', 'VIEW_TANK', 'VIEW_RACK', 'VIEW_BOX', 'VIEW_CELL'] }
];

export function computePermissions(roles: Role[], roleNames: string[]): Permission[] {
  const set = new Set<Permission>();
  roleNames.forEach(name => {
    const r = roles.find(rr => rr.name === name);
    if(r) r.permissions.forEach(p => set.add(p));
  });
  return Array.from(set.values());
}
