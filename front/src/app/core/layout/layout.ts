import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { CommonModule } from '@angular/common';
import { HeaderComponent } from '../header/header';
import { FooterComponent } from '../footer/footer';
import { ChangePasswordModalComponent } from '../../shared/change-password-modal/change-password-modal.component';
import { FirstLoginService } from '../services/first-login.service';

@Component({
  selector: 'app-layout',
  standalone: true,
  imports: [
    CommonModule,
    RouterOutlet,
  HeaderComponent,
  FooterComponent,
    ChangePasswordModalComponent
  ],
  templateUrl: './layout.html',
  styleUrl: './layout.scss'
})
export class LayoutComponent {
  firstLoginService = inject(FirstLoginService);
}
