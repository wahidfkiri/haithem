import { Component, EventEmitter, Output, OnInit, inject, signal } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatBadgeModule } from '@angular/material/badge';
import { MatMenuModule } from '@angular/material/menu';
import { BreakpointObserver } from '@angular/cdk/layout';
import { CommonModule } from '@angular/common';
import { NotificationsService } from '../services/notifications.service';
import { HistoryApiService } from '../services/history-api.service';
import { HistoryActionItem } from '../models/historique.models';
import { AuthBackendService } from '../services/auth-backend.service';
import { PermissionService } from '../services/permission.service';
import { IntegratedTankService } from '../../domain/integrated-tank.service';

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule, 
    RouterLink,
    MatToolbarModule, 
    MatButtonModule, 
    MatIconModule, 
    MatInputModule, 
    MatFormFieldModule,
    MatBadgeModule,
    MatMenuModule
  ],
  templateUrl: './header.html',
  styleUrl: './header.scss'
})
export class HeaderComponent implements OnInit {
  // Champ de recherche supprimé
  isDarkMode = false;
  isDesktop = true;
  notificationCount = 0;
  showNotifPanel = signal(false);
  topExpiring = signal<any[]>([]);
  // History actions
  showHistoryPanel = signal(false);
  latestActions = signal<HistoryActionItem[]>([]);
  allActions = signal<HistoryActionItem[]>([]);
  showHistoryModal = signal(false);
  today = new Date();
  
  @Output() toggleSidenav = new EventEmitter<void>();

  private router = inject(Router);
  private breakpointObserver = inject(BreakpointObserver);
  private notif = inject(NotificationsService);
  private history = inject(HistoryApiService);
  private auth = inject(AuthBackendService);
  private permissionService = inject(PermissionService);
  private tankService = inject(IntegratedTankService);

  ngOnInit() {
    // Load theme preference from localStorage
    const savedTheme = localStorage.getItem('pref-theme');
    this.isDarkMode = savedTheme === 'dark';
    this.applyTheme();

    // Monitor desktop breakpoint (≥1024px)
    this.breakpointObserver.observe(['(min-width: 1024px)']).subscribe(result => {
      this.isDesktop = result.matches;
    });

  // Charger notifications d'expiration
  this.loadNotifications();

    // Charger dernières actions (create/update/delete)
    this.loadLatestActions();
  }

  loadNotifications() {
    this.notif.refresh();
    const check = setInterval(() => {
      if (!this.notif.loading()) {
        // Compter seulement les notifications importantes pour le badge
        this.notificationCount = this.notif.getImportantCount();
        // Précharger la hiérarchie en mode "lite" pour construire le Path comme dans Historique
        this.tankService.getTanks({ lite: true }).subscribe({
          next: tanks => {
            // Construire un map boxId -> { tankName, rackName, boxName }
            const boxInfo = new Map<number, { tankName: string; rackName: string; boxName: string }>();
            tanks.forEach(t => t.racks.forEach(r => r.boxes.forEach(b => {
              const boxIdNum = parseInt(b.id, 10);
              if (!isNaN(boxIdNum)) {
                boxInfo.set(boxIdNum, { tankName: t.name, rackName: r.name, boxName: b.name || ('Box ' + b.id) });
              }
            })));

            const important = this.notif.getImportantNotifications(3).map(n => {
              const names = boxInfo.get(n.boxId);
              const position = n.colsPerRow ? ((n.row - 1) * n.colsPerRow + n.col) : `${n.row}-${n.col}`;
              const path = names ? `${names.tankName} / ${names.rackName} / ${names.boxName} / position ${position}`
                                 : `Boîte ${n.boxName || n.boxId} - ${position}`;
              return { ...n, path, position };
            });

            // Récupérer seulement les notifications importantes pour l'affichage (enrichies)
            this.topExpiring.set(important);
          },
          error: _ => {
            // En cas d'erreur hiérarchie, fallback sur liste simple
            this.topExpiring.set(this.notif.getImportantNotifications(3));
          }
        });
        clearInterval(check);
      }
    }, 200);
  }

  loadLatestActions() {
    this.history.getLatestActions(3).subscribe({
      next: actions => this.latestActions.set(actions),
      error: err => console.error('Erreur chargement historique:', err)
    });
  }

  toggleTheme() {
    this.isDarkMode = !this.isDarkMode;
    this.applyTheme();
    localStorage.setItem('pref-theme', this.isDarkMode ? 'dark' : 'light');
  }

  private applyTheme() {
    if (this.isDarkMode) {
      document.body.classList.add('theme-dark');
    } else {
      document.body.classList.remove('theme-dark');
    }
  }

  // Méthode de recherche supprimée (champ retiré de l'en-tête)
  doSearch() {
    // Navigation simple vers la page de recherche avancée (sans paramètre car champ supprimé)
    this.router.navigate(['/recherche-avancee']);
  }

  go(path: string) {
    this.router.navigate([path]);
  }

  // Getters pour les permissions et rôles
  get userRoles(): string[] {
    return this.permissionService.roles();
  }

  get userPermissions(): string[] {
    return this.permissionService.permissions();
  }

  get isAdmin(): boolean {
    return this.permissionService.isAdmin();
  }

  get canCreate(): boolean {
    return this.permissionService.canCreate();
  }

  get canUpdate(): boolean {
    return this.permissionService.canUpdate();
  }

  get canDelete(): boolean {
    return this.permissionService.canDelete();
  }

  get canView(): boolean {
    return this.permissionService.canView();
  }

  // Méthodes de navigation
  goToAccountDetails(): void {
    this.router.navigate(['/compte']);
  }

  goToAdministration(): void {
    this.router.navigate(['/administration']);
  }

  logout(): void {
    this.auth.logout().subscribe({
      next: () => {
        console.log('✅ Déconnexion réussie');
        this.router.navigate(['/login']);
      },
      error: (err) => {
        console.error('❌ Erreur lors de la déconnexion:', err);
        // Forcer la déconnexion même en cas d'erreur
        this.router.navigate(['/login']);
      }
    });
  }

  get isAuthenticated(): boolean {
    return this.auth.isAuthenticated();
  }

  toggleNotifPanel() {
    this.showNotifPanel.set(!this.showNotifPanel());
    if (this.showNotifPanel()) {
      this.loadNotifications();
    }
  }

  toggleHistoryPanel() {
    this.showHistoryPanel.set(!this.showHistoryPanel());
    if (this.showHistoryPanel()) {
      this.loadLatestActions();
    }
  }

  openHistoryModal() {
    this.history.getAllActionsFlattened().subscribe({
      next: list => {
        this.allActions.set(list);
        this.showHistoryModal.set(true);
      },
      error: err => {
        console.error('Erreur chargement historique (complet):', err);
        this.showHistoryModal.set(true);
      }
    });
  }
  closeHistoryModal() {
    this.showHistoryModal.set(false);
  }

  actionFr(a: HistoryActionItem): string {
    return a.type === 'create' ? 'ajouté' : a.type === 'update' ? 'modifié' : 'supprimé';
  }

  onToggleSidenav() {
    this.toggleSidenav.emit();
  }

  // Getter pour obtenir l'utilisateur actuel
  get currentUser() {
    return this.auth.getCurrentUser();
  }
}
