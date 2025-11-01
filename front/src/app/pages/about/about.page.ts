import { Component, signal, inject, computed } from '@angular/core';
import { QuillModule } from 'ngx-quill';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AboutService, AboutResponse } from '../../core/services/about.service';
import { AuthBackendService } from '../../core/services/auth-backend.service';

@Component({
  standalone: true,
  selector: 'app-about-page',
  imports: [CommonModule, FormsModule, QuillModule],
  templateUrl: './about.page.html',
  styleUrls: ['./about.page.scss']
})
export class AboutPageComponent {
  private api: AboutService = inject(AboutService);
  private auth = inject(AuthBackendService);

  currentUser = signal<any | null>(this.auth.getCurrentUser());
  constructor(){
    this.auth.currentUser$.subscribe(u => {
      this.currentUser.set(u);
    console.log('[About] currentUser updated ->', u);
    console.log('[About] isSuperAdmin ->', this.isSuperAdmin());
    });
  }

  content = signal<string>('');
  lastUpdated = signal<string | null>(null);
  loading = signal<boolean>(false);
  error = signal<string | null>(null);
  editing = signal<boolean>(false); // false = vue simple, true = édition
  saving = signal<boolean>(false);
  initialContent = '';

  quillModules = {
    toolbar: [
      ['bold', 'italic', 'underline', 'strike'],
      [{ header: 1 }, { header: 2 }],
      [{ list: 'ordered' }, { list: 'bullet' }],
      [{ align: [] }],
      ['link', 'clean']
    ]
  };

  // Vérification permissive basée sur le rôle SUPER_ADMIN (supporte ROLE_SUPER_ADMIN, SUPER_ADMIN, super_admin, etc.)
  isSuperAdmin = computed(() => {
    const u = this.currentUser();
    if (!u || !u.roles) return false;

    const normalize = (r: any) => {
      if (!r) return '';
      const raw = typeof r === 'string' ? r : (r && (r.name || r.role || r.authority)) ? (r.name || r.role || r.authority) : '';
      return String(raw).toLowerCase().replace(/^role[_-]?/, '').replace(/[^a-z0-9]/g, '');
    };

    const roleNames = (u.roles || []).map(normalize).filter((v: string) => !!v);
    // accept variants that contain both 'super' and 'admin' (covers super_admin, superadmin, etc.)
    return roleNames.some((rn: string) => rn.includes('super') && rn.includes('admin'));
  });

  ngOnInit(){
    this.fetch();
  }

  fetch(){
    this.loading.set(true);
  (this.api.get()).subscribe({
      next: (res: AboutResponse) => { 
        this.content.set(res.content || ''); 
        this.initialContent = this.content();
        this.lastUpdated.set(res.updateAt || null); 
        this.loading.set(false); 
      },
      error: () => { this.error.set('Erreur chargement'); this.loading.set(false); }
    });
  }

  enableEdit(){ this.editing.set(true); }
  cancel(){
    this.content.set(this.initialContent);
    this.editing.set(false); // retour vue simple
  }
  save(){
    if(!this.isSuperAdmin()) return;
    this.saving.set(true);
    (this.api.update({ content: this.content() })).subscribe({
      next: (res: AboutResponse) => {
        this.content.set(res.content || '');
        this.lastUpdated.set(res.updateAt || null);
        this.saving.set(false);
        this.initialContent = this.content();
        this.editing.set(false); // revenir à la vue simple après sauvegarde
      },
      error: () => { this.error.set('Erreur sauvegarde'); this.saving.set(false); }
    });
  }

}
