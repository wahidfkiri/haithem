import { Component, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { QuillModule } from 'ngx-quill';
import { AuthBackendService } from '../../core/services/auth-backend.service';

interface MediaItem { type: 'image' | 'video'; data: string; file?: File; }

@Component({
  standalone: true,
  selector: 'app-tutorial-page',
  imports: [CommonModule, FormsModule, QuillModule],
  templateUrl: './tutorial.page.html',
  styleUrls: ['./tutorial.page.scss']
})
export class TutorialPageComponent {
  content = signal<string>('');
  initialContent = '';
  media = signal<MediaItem[]>([]);
  editing = signal<boolean>(false); // vue simple par défaut

  quillModules = {
    toolbar: [
      ['bold', 'italic', 'underline', 'strike'],
      [{ header: 1 }, { header: 2 }],
      [{ list: 'ordered' }, { list: 'bullet' }],
      [{ align: [] }],
      ['link', 'image', 'clean'] // native image button (we'll override insertion)
    ]
  };

  private auth = inject(AuthBackendService);

  // reactive current user signal kept in sync with the auth service
  currentUser = signal<any | null>(this.auth.getCurrentUser());
  constructor(){
    // subscribe to BehaviorSubject to keep signal up to date
      this.auth.currentUser$.subscribe(u => {
        this.currentUser.set(u);
        console.log('[Tutorial] currentUser updated ->', u);
        console.log('[Tutorial] isSuperAdmin ->', this.isSuperAdmin());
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

  private insertHtml(html: string){
    const quill: any = (document.querySelector('quill-editor') as any)?.quill;
    if(!quill) return;
    const range = quill.getSelection(true) || { index: quill.getLength(), length: 0 };
    quill.clipboard.dangerouslyPasteHTML(range.index, html);
  }

  onAddImages(ev: Event){
    const files = Array.from((ev.target as HTMLInputElement).files || []);
    files.forEach(f => {
      const reader = new FileReader();
      reader.onload = () => {
        const base64 = reader.result as string;
    const current = this.media();
    this.media.set([...current, { type: 'image', data: base64, file: f }]);
        this.insertHtml(`<img src="${base64}" alt="image" style="max-width:100%;" />`);
      };
      reader.readAsDataURL(f);
    });
    (ev.target as HTMLInputElement).value = '';
  }

  onAddVideos(ev: Event){
    const files = Array.from((ev.target as HTMLInputElement).files || []);
    files.forEach(f => {
      const reader = new FileReader();
      reader.onload = () => {
        const base64 = reader.result as string;
    const current = this.media();
    this.media.set([...current, { type: 'video', data: base64, file: f }]);
        this.insertHtml(`<video controls style="max-width:100%;"><source src="${base64}"></video>`);
      };
      reader.readAsDataURL(f);
    });
    (ev.target as HTMLInputElement).value = '';
  }

  insertDivider(){
    this.insertHtml('<hr />');
  }

  removeMedia(idx: number){
    const copy = [...this.media()];
    copy.splice(idx,1);
    this.media.set(copy);
  }

  reset(){
  this.content.set(this.initialContent);
    this.media.set([]);
  this.editing.set(false);
  }

  exportHtml(){
    const blob = new Blob([this.content()], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'tutoriel.html'; a.click();
    setTimeout(()=> URL.revokeObjectURL(url), 2000);
  }

  enableEdit(){ this.editing.set(true); }
  save(){ this.initialContent = this.content(); this.editing.set(false); }
}
