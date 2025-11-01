import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AuthBackendService } from '../../core/services/auth-backend.service';
import { FirstLoginService } from '../../core/services/first-login.service';
import { UserDto } from '../../core/models/auth.models';

@Component({
  selector: 'app-account',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './account.html',
  styleUrl: './account.scss'
})
export class AccountComponent {
  auth = inject(AuthBackendService);
  firstLoginService = inject(FirstLoginService);

  tab = signal<'profile'>('profile');


  current = computed(()=> this.auth.getCurrentUser());



  ngOnInit() {    
  this.ensureCurrentUser();
  // Charger l'utilisateur complet (nom + email) directement
  this.auth.loadCurrentUser().subscribe({});
  }

  // Assure que le profil (name / email) est chargé et complet
  loadCurrentUser() { this.ensureCurrentUser(); }

  private ensureCurrentUser() {
    const stored = this.auth.getCurrentUser();
    if (!stored) {
      if (!this.auth.isAuthenticated()) return; // pas connecté
      const payload = this.decodeTokenPayload();
      if (payload?.sub) {
        this.auth.getCurrentUserFromBackend(parseInt(payload.sub, 10)).subscribe({
      next: (u) => this.fetchNameIfNeeded(u),
      error: () => this.findCurrentUserInList()
        });
      }
      return;
    }
    // Si nom absent ou égal à email => tenter refresh backend pour récupérer le vrai nom
    if (!stored.name || stored.name.trim() === '' || stored.name === stored.email) {
    this.forceRefreshCurrentUser();
    // en parallèle tenter via liste par email (si permissions insuffisantes pour get by id)
    this.fetchNameIfNeeded(stored);
    }
  }

  // Nouvelle méthode pour forcer la récupération de l'utilisateur depuis le backend
  private forceRefreshCurrentUser() {
    const payload = this.decodeTokenPayload();
    const userId = payload?.sub;
  if (!userId || isNaN(parseInt(userId,10))) return; // pas d'id numérique exploitable
    this.auth.getCurrentUserFromBackend(parseInt(userId, 10)).subscribe({
      error: (err) => {
        console.error('❌ Erreur lors du refresh de l\'utilisateur:', err);
        this.findCurrentUserInList();
      }
    });
  }

  findCurrentUserInList() {
    this.auth.getAllUsers().subscribe({
      next: (users) => {
        const payload = this.decodeTokenPayload();
        const userEmail = payload?.email;
        if (userEmail) {
          const connectedUser = users.find(u => u.email === userEmail);
          if (connectedUser) {
            this.auth.setCurrentUser(connectedUser);
            return;
          }
        }
        const stored = this.auth.getCurrentUser();
        if (stored && stored.email && (!stored.name || stored.name === stored.email)) {
          // tenter de corriger le nom si utilisateur partiel présent
          const match = users.find(u => u.email === stored.email);
          if (match) {
            this.auth.setCurrentUser(match);
            return;
          }
        }
        const adminUser = users.find(u => u.roles.includes('SUPER_ADMIN')) || users[0];
        if (adminUser) {
          this.auth.setCurrentUser(adminUser);
        }
      },
      error: (err) => console.error('❌ Erreur fallback user:', err)
    });
  }
  
  selectTab(t: 'profile'){ this.tab.set(t); }

  // Méthode de test pour déclencher manuellement la modal de changement de mot de passe
  testPasswordModal() { this.firstLoginService.forceShowModal(); }

  private decodeTokenPayload(): any | null {
    const token = this.auth.getToken();
    if (!token) return null;
    try { return JSON.parse(atob(token.split('.')[1])); } catch { return null; }
  }

  // Cherche un vrai nom en base si le nom actuel est l'email
  private fetchNameIfNeeded(current: any) {
    if (!current || !current.email) return;
    if (current.name && current.name !== current.email) return; // déjà bon
    this.auth.getAllUsers().subscribe({
      next: users => {
        const match = users.find(u => u.email === current.email);
        if (match && match.name && match.name !== match.email) {
          this.auth.setCurrentUser(match);
        }
      },
      error: () => { /* silencieux */ }
    });
  }

  // Nom d'affichage: si le backend renvoie l'email comme nom, on formate la partie locale de l'email
  getDisplayName(u: UserDto | null | undefined): string {
  if (!u) return '';
  return u.name || '';
  }

  // plus de dérivation locale: on veut le vrai nom depuis la base


}
