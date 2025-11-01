import { Injectable, signal } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class FirstLoginService {
  private _showChangePasswordModal = signal(false);
  public showChangePasswordModal = this._showChangePasswordModal.asReadonly();

  constructor() {
    // Vérifier si l'utilisateur doit changer son mot de passe au démarrage
    this.checkFirstLoginStatus();
  }

  private checkFirstLoginStatus() {
    // Vérifier différents indicateurs de premier login
    const needsPasswordChange = this.shouldShowPasswordModal();
    if (needsPasswordChange) {
      this._showChangePasswordModal.set(true);
    }
  }

  private shouldShowPasswordModal(): boolean {
    // Afficher la modal uniquement si le backend a explicitement marqué le token
    // avec `firstLogin === true` ou `mustChangePassword === true`.
    const token = localStorage.getItem('auth_token');
    if (!token) return false;

    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      const isFlagTrue = (v: any) => v === true || v === 'true' || v === 1 || v === '1';
      return isFlagTrue(payload.firstLogin) || isFlagTrue(payload.mustChangePassword);
    } catch (e) {
      console.warn('Impossible de parser le token JWT:', e);
      return false;
    }
  }

  private isAuthenticated(): boolean {
    return !!localStorage.getItem('auth_token');
  }

  // Déclencher manuellement la modal
  triggerPasswordChange() {
    this._showChangePasswordModal.set(true);
  }

  // Fermer la modal après changement réussi
  closePasswordModal() {
    this._showChangePasswordModal.set(false);
    // Nettoyer les flags
    localStorage.removeItem('new_account_created');
    localStorage.setItem('password_changed', 'true');
  }

  // Marquer qu'un nouveau compte a été créé
  markNewAccountCreated() {
    localStorage.setItem('new_account_created', 'true');
  }

  // Forcer l'affichage de la modal (pour debug ou cas spéciaux)
  forceShowModal() {
    this._showChangePasswordModal.set(true);
  }
}