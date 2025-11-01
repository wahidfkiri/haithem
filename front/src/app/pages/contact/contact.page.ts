import { Component, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { QuillModule } from 'ngx-quill';
import { AuthBackendService } from '../../core/services/auth-backend.service';

// Stockage local uniquement (pas de backend modifié)
const STORAGE_KEY = 'contact_page_content_v1';
const STORAGE_DATE_KEY = 'contact_page_updated_v1';

@Component({
  standalone: true,
  selector: 'app-contact-page',
  imports: [CommonModule, FormsModule, QuillModule],
  templateUrl: './contact.page.html',
  styleUrls: ['./contact.page.scss']
})
export class ContactPageComponent {
  content = signal<string>('');
  initialContent = '';
  lastUpdated = signal<string | null>(null);
  loading = signal<boolean>(false);
  saving = signal<boolean>(false);
  editing = signal<boolean>(false); // vue simple par défaut

  quillModules = {
    toolbar: [
      ['bold', 'italic', 'underline', 'strike'],
      [{ header: 1 }, { header: 2 }],
      [{ list: 'ordered' }, { list: 'bullet' }],
      [{ align: [] }],
      ['link', 'clean']
    ]
  };

  private auth = inject(AuthBackendService);
  currentUser = signal<any | null>(this.auth.getCurrentUser());
  constructor(){
    this.auth.currentUser$.subscribe(u => {
      this.currentUser.set(u);
      console.log('[Contact] currentUser updated ->', u);
      console.log('[Contact] isSuperAdmin ->', this.isSuperAdmin());
    });
  }

  isSuperAdmin(): boolean {
    const u = this.currentUser();
    if (!u || !u.roles) return false;

    const normalize = (r: any) => {
      if (!r) return '';
      const raw = typeof r === 'string' ? r : (r && (r.name || r.role || r.authority)) ? (r.name || r.role || r.authority) : '';
      return String(raw).toLowerCase().replace(/^role[_-]?/, '').replace(/[^a-z0-9]/g, '');
    };

    const roleNames = (u.roles || []).map(normalize).filter((v: string) => !!v);
    return roleNames.some((rn: string) => rn.includes('super') && rn.includes('admin'));
  }

  ngOnInit(){
    this.loading.set(true);
    // Charger depuis localStorage
    const stored = localStorage.getItem(STORAGE_KEY);
    const date = localStorage.getItem(STORAGE_DATE_KEY);
    if(stored){ this.content.set(stored); this.initialContent = stored; }
    if(date){ this.lastUpdated.set(date); }
    this.loading.set(false);
  }

  save(){
    this.saving.set(true);
    setTimeout(()=>{ // simulation courte
      localStorage.setItem(STORAGE_KEY, this.content());
      const now = new Date().toISOString();
      localStorage.setItem(STORAGE_DATE_KEY, now);
      this.lastUpdated.set(now);
      this.initialContent = this.content();
      this.saving.set(false);
  this.editing.set(false);
    }, 300);
  }

  reset(){
    this.content.set(this.initialContent);
    this.editing.set(false);
  }

  enableEdit(){ this.editing.set(true); }
}
