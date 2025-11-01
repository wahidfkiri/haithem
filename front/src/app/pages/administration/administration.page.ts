import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { RoleMultiSelectComponent } from '../../shared/role-select/role-multi-select.component';
import { AuthBackendService } from '../../core/services/auth-backend.service';
import { RoleBackendService } from '../../core/services/role-backend.service';
import { UserDto, Role, Permission, RoleRequest } from '../../core/models/auth.models';
import { PopupService } from '../../shared/popup';
import { PermissionService } from '../../core/services/permission.service';

@Component({
  selector: 'app-administration',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatButtonModule,
    MatInputModule,
    MatFormFieldModule,
    MatIconModule,
    RoleMultiSelectComponent
  ],
  templateUrl: './administration.page.html',
  styleUrl: './administration.page.scss'
})
export class AdministrationPageComponent {
  private fb = inject(FormBuilder);
  private auth = inject(AuthBackendService);
  private roleService = inject(RoleBackendService);
  private popup = inject(PopupService);
  private permissionService = inject(PermissionService);

  tab = signal<'users' | 'roles'>('users');
  
  // Formulaires
  userForm: FormGroup;
  roleForm: FormGroup;
  
  // États
  editingUserId = signal<number | null>(null);
  editingRoleId = signal<number | null>(null);
  
  // Données
  allUsers = signal<UserDto[]>([]);
  allRoles = signal<Role[]>([]);

  constructor() {
    this.userForm = this.fb.group({
      name: ['', Validators.required],
      email: ['', [Validators.required, Validators.email]],
      roles: [[], Validators.required]
    });

    this.roleForm = this.fb.group({
      name: ['', Validators.required],
      label: ['', Validators.required],
      permissions: [[]]
    });

    this.loadData();
  }

  // Permission getters
  get canViewUsers(): boolean { return this.permissionService.hasPermission('VIEW_USER'); }
  get canCreateUser(): boolean { return this.permissionService.hasPermission('CREATE_USER'); }
  get canUpdateUser(): boolean { return this.permissionService.hasPermission('UPDATE_USER'); }
  get canDeleteUser(): boolean { return this.permissionService.hasPermission('DELETE_USER'); }

  get canViewRoles(): boolean { return this.permissionService.hasPermission('VIEW_ROLE'); }
  get canCreateRole(): boolean { return this.permissionService.hasPermission('CREATE_ROLE'); }
  get canUpdateRole(): boolean { return this.permissionService.hasPermission('UPDATE_ROLE'); }
  get canDeleteRole(): boolean { return this.permissionService.hasPermission('DELETE_ROLE'); }

  selectTab(tabName: 'users' | 'roles') {
    this.tab.set(tabName);
  }

  loadData() {
    // Charger les utilisateurs et rôles
    this.loadUsers();
    this.loadRoles();
  }

  loadUsers() {
  if (!this.canViewUsers) return;
    console.log('🔄 Loading users...');
    this.auth.getAllUsers().subscribe({
      next: (users) => {
        console.log('✅ Users reçus dans le composant:', users);
        console.log('📊 Nombre d\'utilisateurs:', users.length);
        this.allUsers.set(users);
        console.log('📦 Signal allUsers mis à jour:', this.allUsers());
      },
      error: (err: any) => console.error('Error loading users:', err)
    });
  }

  loadRoles() {
  if (!this.canViewRoles) return;
    console.log('🔄 Loading roles...');
    this.roleService.getAllRoles().subscribe({
      next: (roles) => {
        console.log('✅ Roles reçus dans le composant:', roles);
        console.log('📊 Nombre de rôles:', roles.length);
        this.allRoles.set(roles);
        console.log('📦 Signal allRoles mis à jour:', this.allRoles());
      },
      error: (err: any) => console.error('Error loading roles:', err)
    });
  }

  submitUser() {
  if (!this.canCreateUser && !this.editingUserId()) { return; }
  if (this.editingUserId() && !this.canUpdateUser) { return; }
    if (this.userForm.valid) {
      const userData = this.userForm.value;
      if (this.editingUserId()) {
        // Mode édition - mettre à jour l'utilisateur existant
        const updateData = { name: userData.name!, email: userData.email!, roles: userData.roles! };
        this.auth.updateUser(this.editingUserId()!, updateData).subscribe({
          next: () => {
            console.log('✅ Utilisateur mis à jour avec succès');
            this.loadUsers();
            this.cancelEditUser();
          },
          error: (err: any) => {
            console.error('❌ Error updating user:', err);
            // En cas d'erreur, réactiver le champ email
            this.userForm.get('email')?.enable();
          }
        });
      } else {
        // Mode création - créer un nouvel utilisateur
        console.log('🔄 Création d\'un nouvel utilisateur...');
        const registerRequest = {
          name: userData.name!,
          email: userData.email!,
          roles: userData.roles! || []
        };
        
        console.log('📝 Données de registration:', registerRequest);
        
        this.auth.register(registerRequest).subscribe({
          next: (response) => {
            console.log('✅ Utilisateur créé avec succès:', response);
            console.log('🔑 Mot de passe temporaire:', response.password);
            
            // Afficher le mot de passe temporaire à l'utilisateur
            this.popup.alert(
              `Utilisateur créé avec succès !\n\nEmail: ${response.email}\nMot de passe temporaire: ${response.password}\n\nL'utilisateur devra changer son mot de passe à la première connexion.`,
              'Utilisateur créé'
            );
            
            this.loadUsers();
            this.userForm.reset();
          },
          error: (err: any) => {
            console.error('❌ Error creating user:', err);
            this.popup.alert('Erreur lors de la création de l\'utilisateur. Vérifiez la console pour plus de détails.', 'Erreur');
          }
        });
      }
    }
  }

  submitRole() {
  if (!this.canCreateRole && !this.editingRoleId()) { return; }
  if (this.editingRoleId() && !this.canUpdateRole) { return; }
    if (this.roleForm.valid) {
      const roleData = this.roleForm.value;
      if (this.editingRoleId()) {
        // Mettre à jour le rôle existant
        this.roleService.updateRole(this.editingRoleId()!, roleData.name!, roleData.label!).subscribe({
          next: () => {
            console.log('✅ Rôle mis à jour avec succès');
            this.loadRoles();
            this.cancelEditRole();
          },
          error: (err: any) => console.error('❌ Error updating role:', err)
        });
      } else {
        // Créer un nouveau rôle
        const roleRequest = {
          name: roleData.name!,
          description: roleData.label!,
          permissions: roleData.permissions!
        };
        
        this.roleService.createRole(roleRequest).subscribe({
          next: () => {
            console.log('✅ Rôle créé avec succès');
            this.loadRoles();
            this.roleForm.reset();
          },
          error: (err: any) => console.error('❌ Error creating role:', err)
        });
      }
    }
  }

  startEditUser(user: UserDto) {
  if (!this.canUpdateUser) return;
    this.editingUserId.set(user.id);
    this.userForm.patchValue({
      name: user.name,
      email: user.email,
      roles: user.roles
    });
    
    // Désactiver le champ email en mode édition
    this.userForm.get('email')?.disable();
  }

  startEditRole(role: Role) {
  if (!this.canUpdateRole) return;
    this.editingRoleId.set(role.id);
    this.roleForm.patchValue({
      name: role.name,
      label: role.description,
      permissions: role.permissions
    });
  }

  cancelEditUser() {
    this.editingUserId.set(null);
    this.userForm.reset();
    
    // Réactiver le champ email
    this.userForm.get('email')?.enable();
  }

  cancelEditRole() {
    this.editingRoleId.set(null);
    this.roleForm.reset();
  }

  deleteUser(userId: number) {
  if (!this.canDeleteUser) return;
    this.popup.confirm('Êtes-vous sûr de vouloir supprimer cet utilisateur ?', 'Confirmation de suppression', true).then((confirmed) => {
      if (confirmed) {
        this.auth.deleteUser(userId).subscribe({
          next: () => {
            console.log('✅ Utilisateur supprimé avec succès');
            this.loadUsers();
          },
          error: (err: any) => console.error('❌ Error deleting user:', err)
        });
      }
    });
  }

  deleteRole(roleId: number) {
  if (!this.canDeleteRole) return;
    this.popup.confirm('Êtes-vous sûr de vouloir supprimer ce rôle ?', 'Confirmation de suppression', true).then((confirmed) => {
      if (confirmed) {
        this.roleService.deleteRole(roleId).subscribe({
          next: () => {
            console.log('✅ Rôle supprimé avec succès');
            this.loadRoles();
          },
          error: (err: any) => console.error('❌ Error deleting role:', err)
        });
      }
    });
  }

  togglePerm(permission: Permission) {
    const currentPerms = this.roleForm.get('permissions')?.value || [];
    const index = currentPerms.indexOf(permission);
    
    if (index > -1) {
      currentPerms.splice(index, 1);
    } else {
      currentPerms.push(permission);
    }
    
    this.roleForm.patchValue({ permissions: currentPerms });
  }
}
