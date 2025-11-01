import { Injectable, signal, inject, ApplicationRef, ComponentRef, createComponent, EnvironmentInjector } from '@angular/core';
import { PopupComponent } from './popup.component';

export interface PopupData {
  type: 'alert' | 'confirm' | 'prompt';
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  inputPlaceholder?: string;
  inputValue?: string;
  inputType?: 'text' | 'email' | 'password';
  isDanger?: boolean;
  /** Valeur attendue pour activer le bouton de confirmation (utilisé pour les suppressions définitives) */
  expectedValue?: string;
  /** Si false, comparaison insensible à la casse */
  expectedValueCaseSensitive?: boolean;
}

export interface PopupResult {
  confirmed: boolean;
  value?: string;
}

@Injectable({
  providedIn: 'root'
})
export class PopupService {
  private appRef = inject(ApplicationRef);
  private injector = inject(EnvironmentInjector);
  private activePopups: ComponentRef<PopupComponent>[] = [];

  /**
   * Affiche une popup d'alerte personnalisée
   */
  alert(message: string, title: string = 'Information'): Promise<void> {
    return new Promise((resolve) => {
      const data: PopupData = {
        type: 'alert',
        title,
        message,
        confirmText: 'OK'
      };

      this.showPopup(data).then(() => {
        resolve();
      });
    });
  }

  /**
   * Affiche une popup de confirmation personnalisée
   */
  confirm(message: string, title: string = 'Confirmation', isDanger: boolean = false): Promise<boolean> {
    return new Promise((resolve) => {
      const data: PopupData = {
        type: 'confirm',
        title,
        message,
        confirmText: isDanger ? 'Supprimer' : 'OK',
        cancelText: 'Annuler',
        isDanger
      };

      this.showPopup(data).then((result) => {
        resolve(result.confirmed);
      });
    });
  }

  /**
   * Affiche une popup de saisie personnalisée
   */
  prompt(
    message: string, 
    title: string = 'Saisie', 
    placeholder: string = '', 
    defaultValue: string = '',
    inputType: 'text' | 'email' | 'password' = 'text'
  ): Promise<string | null> {
    return new Promise((resolve) => {
      const data: PopupData = {
        type: 'prompt',
        title,
        message,
        confirmText: 'OK',
        cancelText: 'Annuler',
        inputPlaceholder: placeholder,
        inputValue: defaultValue,
        inputType
      };

      this.showPopup(data).then((result) => {
        resolve(result.confirmed ? (result.value || '') : null);
      });
    });
  }

  /**
   * Confirmation destructive avec saisie d'un mot-clé (ex: SUPPRIMER)
   */
  confirmDangerWithText(
    message: string,
    expected: string = 'SUPPRIMER',
    title: string = 'Confirmation de suppression',
    confirmText: string = 'Supprimer définitivement'
  ): Promise<boolean> {
    return new Promise(resolve => {
      const data: PopupData = {
        type: 'prompt',
        title,
        message,
        confirmText,
        cancelText: 'Annuler',
        inputPlaceholder: `Tapez ${expected} pour confirmer`,
        inputValue: '',
        inputType: 'text',
        isDanger: true,
        expectedValue: expected,
        expectedValueCaseSensitive: true
      };
      this.showPopup(data).then(result => {
        const value = result.value ?? '';
        resolve(result.confirmed && value === expected);
      });
    });
  }

  /**
   * Crée et affiche une popup
   */
  private showPopup(data: PopupData): Promise<PopupResult> {
    return new Promise((resolve) => {
      // Créer le composant popup
      const componentRef = createComponent(PopupComponent, {
        environmentInjector: this.injector
      });

      // Configurer la popup
      componentRef.instance.data = data;
      
      // Écouter la fermeture
      componentRef.instance.result.subscribe((result: PopupResult) => {
        this.destroyPopup(componentRef);
        resolve(result);
      });

      // Ajouter au DOM
      this.appRef.attachView(componentRef.hostView);
      document.body.appendChild(componentRef.location.nativeElement);

      // Garder une référence
      this.activePopups.push(componentRef);
    });
  }

  /**
   * Détruit une popup
   */
  private destroyPopup(componentRef: ComponentRef<PopupComponent>): void {
    const index = this.activePopups.indexOf(componentRef);
    if (index > -1) {
      this.activePopups.splice(index, 1);
    }

    this.appRef.detachView(componentRef.hostView);
    componentRef.destroy();
  }

  /**
   * Ferme toutes les popups actives
   */
  closeAll(): void {
    this.activePopups.forEach(popup => this.destroyPopup(popup));
    this.activePopups = [];
  }
}


