import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { AuthBackendService } from '../../core/services/auth-backend.service';
import { FirstLoginService } from '../../core/services/first-login.service';
import { Router } from '@angular/router';
import { PopupService } from '../popup';

@Component({
  selector: 'app-change-password-modal',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <div class="modal-overlay" (click)="onOverlayClick($event)">
      <div class="modal-content" (click)="$event.stopPropagation()">
        <div class="modal-header">
          <h2>🔐 Changement de mot de passe obligatoire</h2>
          <p>Ceci est votre première connexion. Vous devez changer votre mot de passe temporaire.</p>
        </div>
        
        <form [formGroup]="changePasswordForm" (ngSubmit)="changePassword()" class="modal-body">
          <div class="form-group">
            <label for="currentPassword">Mot de passe actuel (temporaire) :</label>
            <input 
              type="password" 
              id="currentPassword"
              formControlName="currentPassword"
              placeholder="Mot de passe temporaire reçu par email"
              [class.error]="changePasswordForm.get('currentPassword')?.invalid && changePasswordForm.get('currentPassword')?.touched"
            />
            <div class="error-msg" *ngIf="changePasswordForm.get('currentPassword')?.invalid && changePasswordForm.get('currentPassword')?.touched">
              Le mot de passe actuel est requis
            </div>
          </div>

          <div class="form-group">
            <label for="newPassword">Nouveau mot de passe :</label>
            <input 
              type="password" 
              id="newPassword"
              formControlName="newPassword"
              placeholder="Minimum 8 caractères"
              [class.error]="changePasswordForm.get('newPassword')?.invalid && changePasswordForm.get('newPassword')?.touched"
            />
            <div class="error-msg" *ngIf="changePasswordForm.get('newPassword')?.invalid && changePasswordForm.get('newPassword')?.touched">
              <div *ngIf="changePasswordForm.get('newPassword')?.errors?.['required']">Le nouveau mot de passe est requis</div>
              <div *ngIf="changePasswordForm.get('newPassword')?.errors?.['minlength']">Le mot de passe doit contenir au moins 8 caractères</div>
            </div>
          </div>

          <div class="form-group">
            <label for="confirmPassword">Confirmer le nouveau mot de passe :</label>
            <input 
              type="password" 
              id="confirmPassword"
              formControlName="confirmPassword"
              placeholder="Répétez le nouveau mot de passe"
              [class.error]="changePasswordForm.get('confirmPassword')?.invalid && changePasswordForm.get('confirmPassword')?.touched"
            />
            <div class="error-msg" *ngIf="changePasswordForm.get('confirmPassword')?.invalid && changePasswordForm.get('confirmPassword')?.touched">
              <div *ngIf="changePasswordForm.get('confirmPassword')?.errors?.['required']">La confirmation est requise</div>
              <div *ngIf="changePasswordForm.get('confirmPassword')?.errors?.['passwordMismatch']">Les mots de passe ne correspondent pas</div>
            </div>
          </div>

          <div class="error-msg" *ngIf="errorMessage()">
            {{ errorMessage() }}
            <div *ngIf="errorMessage().includes('utilisateur non trouvé')" class="reconnect-suggestion">
              <button type="button" class="btn-secondary" (click)="reconnect()">
                🔄 Se reconnecter
              </button>
            </div>
          </div>

          <div class="modal-footer">
            <button 
              type="submit" 
              [disabled]="changePasswordForm.invalid || isLoading()"
              class="btn-primary">
              {{ isLoading() ? '⏳ Changement...' : '✅ Changer le mot de passe' }}
            </button>
          </div>
        </form>
        
        <div class="modal-note">
          <small>⚠️ Cette fenêtre ne peut pas être fermée tant que vous n'avez pas changé votre mot de passe.</small>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .modal-overlay {
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background-color: rgba(0, 0, 0, 0.7);
      display: flex;
      justify-content: center;
      align-items: center;
      z-index: 10000;
    }

    .modal-content {
      background: white;
      border-radius: 12px;
      padding: 0;
      max-width: 500px;
      width: 90%;
      max-height: 90vh;
      overflow-y: auto;
      box-shadow: 0 10px 25px rgba(0,0,0,0.3);
    }

    .modal-header {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
      padding: 20px;
      text-align: center;
      border-radius: 12px 12px 0 0;
    }

    .modal-header h2 {
      margin: 0 0 10px 0;
      font-size: 1.4em;
    }

    .modal-header p {
      margin: 0;
      opacity: 0.9;
      font-size: 0.95em;
    }

    .modal-body {
      padding: 20px;
    }

    .form-group {
      margin-bottom: 20px;
    }

    .form-group label {
      display: block;
      margin-bottom: 8px;
      font-weight: 600;
      color: #333;
    }

    .form-group input {
      width: 100%;
      padding: 12px;
      border: 2px solid #e0e0e0;
      border-radius: 8px;
      font-size: 16px;
      transition: border-color 0.3s;
      box-sizing: border-box;
    }

    .form-group input:focus {
      outline: none;
      border-color: #667eea;
    }

    .form-group input.error {
      border-color: #e74c3c;
    }

    .error-msg {
      color: #e74c3c;
      font-size: 0.85em;
      margin-top: 5px;
    }

    .reconnect-suggestion {
      margin-top: 10px;
      text-align: center;
    }

    .btn-secondary {
      background: #6c757d;
      color: white;
      border: none;
      padding: 8px 16px;
      border-radius: 6px;
      font-size: 14px;
      cursor: pointer;
      transition: background-color 0.3s;
    }

    .btn-secondary:hover {
      background: #5a6268;
    }

    .modal-footer {
      text-align: center;
      margin-top: 20px;
    }

    .btn-primary {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
      border: none;
      padding: 12px 30px;
      border-radius: 8px;
      font-size: 16px;
      font-weight: 600;
      cursor: pointer;
      transition: transform 0.2s, opacity 0.3s;
    }

    .btn-primary:hover:not(:disabled) {
      transform: translateY(-2px);
    }

    .btn-primary:disabled {
      opacity: 0.6;
      cursor: not-allowed;
      transform: none;
    }

    .modal-note {
      background: #fff3cd;
      border: 1px solid #ffeaa7;
      padding: 15px;
      margin: 0 20px 20px;
      border-radius: 8px;
      text-align: center;
    }

    .modal-note small {
      color: #856404;
      font-size: 0.85em;
    }
  `]
})
export class ChangePasswordModalComponent {
  private fb = inject(FormBuilder);
  private auth = inject(AuthBackendService);
  private router = inject(Router);
  private firstLoginService = inject(FirstLoginService);
  private popup = inject(PopupService);

  isLoading = signal(false);
  errorMessage = signal('');

  changePasswordForm = this.fb.group({
    currentPassword: ['', [Validators.required]],
    newPassword: ['', [Validators.required, Validators.minLength(8)]],
    confirmPassword: ['', [Validators.required]]
  }, {
    validators: this.passwordMatchValidator
  });

  // Empêcher la fermeture par clic sur l'overlay (modal obligatoire)
  onOverlayClick(event: Event) {
    // Ne rien faire - modal obligatoire
    event.preventDefault();
  }

  passwordMatchValidator(form: any) {
    const newPassword = form.get('newPassword');
    const confirmPassword = form.get('confirmPassword');
    
    if (newPassword && confirmPassword && newPassword.value !== confirmPassword.value) {
      confirmPassword.setErrors({ passwordMismatch: true });
    } else {
      const errors = confirmPassword?.errors;
      if (errors) {
        delete errors['passwordMismatch'];
        if (Object.keys(errors).length === 0) {
          confirmPassword.setErrors(null);
        }
      }
    }
    return null;
  }

  changePassword() {
    if (this.changePasswordForm.invalid) {
      this.changePasswordForm.markAllAsTouched();
      return;
    }

    const currentUser = this.auth.getCurrentUser();
    console.log('🔍 Utilisateur actuel récupéré:', currentUser);
    console.log('🔍 Token présent:', !!this.auth.getToken());
    console.log('🔍 LocalStorage USER_KEY:', localStorage.getItem('auth_current_user'));
    
    if (!currentUser?.email) {
      console.error('❌ Utilisateur non trouvé ou email manquant:', currentUser);
      this.errorMessage.set('Erreur: utilisateur non trouvé. Veuillez vous reconnecter.');
      return;
    }

    this.isLoading.set(true);
    this.errorMessage.set('');

    const formValue = this.changePasswordForm.value;
    const changePasswordRequest = {
      email: currentUser.email,
      oldPassword: formValue.currentPassword!,
      newPassword: formValue.newPassword!,
      confirmPassword: formValue.confirmPassword!
    };
    console.log('📤 Requête envoyée:', { ...changePasswordRequest, oldPassword: '***', newPassword: '***', confirmPassword: '***' });

    this.auth.changePassword(changePasswordRequest).subscribe({
      next: () => {
        console.log('✅ Mot de passe changé avec succès');
        this.isLoading.set(false);
        // Fermer la modal via le service et rediriger
        try {
          this.firstLoginService.closePasswordModal();
        } catch (e) {
          console.warn('Impossible d\'appeler closePasswordModal:', e);
        }

        // Afficher un message de succès et rediriger
        this.popup.alert(
          '✅ Mot de passe changé avec succès !\n\nVous allez être redirigé vers la page d\'accueil.',
          'Succès'
        ).then(() => {
          // Rediriger vers l'accueil après fermeture de la popup
          this.router.navigate(['/']);
        });
      },
      error: (err) => {
        console.error('❌ Erreur changement mot de passe:', err);
        this.isLoading.set(false);
        
        if (err.status === 400) {
          this.errorMessage.set('Mot de passe actuel incorrect ou nouveau mot de passe invalide');
        } else if (err.status === 404) {
          this.errorMessage.set('Utilisateur non trouvé');
        } else {
          this.errorMessage.set('Erreur lors du changement de mot de passe. Veuillez réessayer.');
        }
      }
    });
  }

  reconnect() {
    this.router.navigate(['/login']);
    this.firstLoginService.closePasswordModal();
  }
}