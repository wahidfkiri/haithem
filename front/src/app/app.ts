import { Component, inject, signal } from '@angular/core';
import { LayoutComponent } from './core/layout/layout';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { LoginPageComponent } from './pages/login/login.page';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, LayoutComponent, LoginPageComponent],
  template: `
    <ng-container *ngIf="isLogin(); else mainApp">
      <app-login />
    </ng-container>
    <ng-template #mainApp>
      <app-layout />
    </ng-template>
  `,
  styles: []
})
export class App {
  private router = inject(Router);
  isLogin = signal<boolean>(this.router.url.startsWith('/login'));
  constructor(){
    // Listen route changes to recompute
    this.router.events.subscribe(() => this.isLogin.set(this.router.url.startsWith('/login')));
  }
}
