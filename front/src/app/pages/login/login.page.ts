import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { FormsModule, ReactiveFormsModule, FormBuilder, Validators, FormGroup } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { AuthBackendService } from '../../core/services/auth-backend.service';
import { FirstLoginService } from '../../core/services/first-login.service';
import { PopupService } from '../../shared/popup';
import { LoginRequest } from '../../core/models/auth.models';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, MatIconModule],
  templateUrl: './login.page.html',
  styleUrls: ['./login.page.scss']
})
export class LoginPageComponent {
  loading = signal(false);
  error = signal<string | null>(null);
  form!: FormGroup;

  constructor(private fb: FormBuilder, private router: Router, private auth: AuthBackendService, private firstLoginService: FirstLoginService, private popup: PopupService) {
    this.form = this.fb.group({
      email: this.fb.control('', [Validators.required, Validators.email]),
      password: this.fb.control('', [Validators.required, Validators.minLength(6)]),
      remember: this.fb.control(true)
    });
  }

  get email() { return this.form.get('email'); }
  get password() { return this.form.get('password'); }

  submit() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.error.set(null);
    
    const { email, password } = this.form.value;
    const loginRequest: LoginRequest = { email, password };
    
    this.auth.login(loginRequest).subscribe({
      next: (response: any) => {

        this.loading.set(false);
        
        // Valider la réponse
        if (!response || !response.token) {

          this.error.set('Erreur: Réponse invalide du serveur. Pas de token reçu.');
          return;
        }
        
        // Décoder le token pour récupérer l'email et l'id si fournis et stocker un currentUser minimal
        try {
          let payload: any = null;
          if (response?.token) {
            payload = JSON.parse(atob(response.token.split('.')[1]));

            
            const minimalUser: any = {
              id: payload.sub ? Number(payload.sub) : 0,
              name: payload.name || payload.username || payload.sub || '',
              email: payload.email || this.form.get('email')?.value || ''
            };
            
            // Appeler setCurrentUser si disponible
            try {
              this.auth.setCurrentUser(minimalUser);

            } catch (e) {
          
              // Fallback: stocker directement dans localStorage
              localStorage.setItem('auth_current_user', JSON.stringify(minimalUser));
            }
          }

          // Vérifier explicitement le flag mustChangePassword dans le token ou dans la réponse
          const isFlagTrue = (v: any) => v === true || v === 'true' || v === 1 || v === '1';
          const tokenFlag = payload ? isFlagTrue(payload.mustChangePassword) || isFlagTrue(payload.firstLogin) : false;
          const responseFlag = isFlagTrue(response?.mustChangePassword) || isFlagTrue(response?.firstLogin);
          
          if (tokenFlag || responseFlag || this.isFirstLogin(response)) {
          
            // Déclencher la modal de changement de mot de passe
            this.firstLoginService.triggerPasswordChange();
            // Rediriger vers l'accueil mais la modal s'affichera par-dessus
            this.router.navigate(['/']);
            return;
          }

 
          this.router.navigate(['/']);

        } catch (e) {

          this.router.navigate(['/']);
        }
      },
      error: (error: any) => {
        this.loading.set(false);
        // Afficher un message d'erreur plus détaillé
        let displayMessage = 'Erreur de connexion. ';
        this.error.set(displayMessage);
      }
    });
  }

  // Détecter si c'est un premier login
  private isFirstLogin(authResponse: any): boolean {
    try {
      const token = authResponse?.token;
      if (!token) {
        return false;
      }
      
      const payload = JSON.parse(atob(token.split('.')[1]));
      const isFlagTrue = (v: any) => v === true || v === 'true' || v === 1 || v === '1';
      const result = isFlagTrue(payload.firstLogin) || isFlagTrue(payload.mustChangePassword);
      return result;
      
    } catch (e) {
    
      return false;
    }
  }

  goHome() {
    this.router.navigate(['/']);
  }

  // Handle forgotten password flow: ask for email and call backend
  async onForgotPassword(event: Event) {
    event.preventDefault();
    const email = this.form.get('email')?.value || '';
    const provided = await this.popup.prompt(
      'Entrez votre adresse email pour réinitialiser le mot de passe:',
      'Réinitialisation du mot de passe',
      'Adresse email',
      email,
      'email'
    );
    if (!provided) return;

    const request = { email: provided } as any;
    this.loading.set(true);
    this.auth.forgotPassword(request).subscribe({
      next: () => {
        this.loading.set(false);
        this.popup.alert('Si l\'email existe, un lien de réinitialisation vous a été envoyé. Vérifiez votre boîte.', 'Email envoyé');
      },
      error: (err: any) => {
        this.loading.set(false);
        this.popup.alert(err?.error?.message || 'Impossible d\'envoyer la demande de réinitialisation.', 'Erreur');
      }
    });
  }
}
