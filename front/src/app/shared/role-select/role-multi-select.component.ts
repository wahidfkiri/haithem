import { Component, Input, forwardRef, ChangeDetectionStrategy, ElementRef, ViewChild, HostListener, OnChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormControl, NG_VALUE_ACCESSOR, ControlValueAccessor } from '@angular/forms';
import { RoleResponse } from '../../core/models/auth.models';

@Component({
  selector: 'app-role-multi-select',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <div class="rs-container" [class.open]="isOpen" #host>
      <div class="rs-control" [class.disabled]="disabled" (click)="focusInput()">
        <div class="rs-chips" *ngIf="selected.length>0">
          <span class="chip" *ngFor="let s of selected">
            {{displayName(s)}}
            <button type="button" class="chip-remove" (click)="remove(s, $event)">×</button>
          </span>
        </div>

        <input
          class="rs-input"
          type="text"
          placeholder="{{ placeholder }}"
          [formControl]="searchControl"
          (focus)="open()"
          (input)="onInput()"
          [attr.aria-expanded]="isOpen"
          [disabled]="disabled"
        />

        <button type="button" class="rs-arrow" (click)="toggle($event)" aria-label="Toggle" [disabled]="disabled">
          <span [class.rotated]="isOpen">▾</span>
        </button>
      </div>

      <ul *ngIf="isOpen" class="rs-list" role="listbox">
        <li *ngIf="filteredOptions.length === 0" class="rs-empty">Aucun résultat</li>
        <li
          *ngFor="let o of filteredOptions; let i = index"
          class="rs-item"
          (click)="toggleOption(o)"
          role="option"
          [attr.data-index]="i"
          [class.selected]="isSelected(o.name)">
          <div class="item-main">{{ o.name }}</div>
          <div class="item-sub">{{ o.description }}</div>
        </li>
      </ul>
    </div>
  `,
  styles: [`
    :host { display:block; }
    .rs-container { position: relative; width: 100%; font-family: inherit; }
    .rs-control {
      display:flex; align-items:center; gap:8px; flex-wrap:nowrap;
      border: 1px solid #e6e9ef; background:#fff;
      border-radius:10px; padding:6px 10px; min-height:44px; box-sizing:border-box;
    }
    .rs-control.disabled { opacity:0.6; pointer-events:none; }
    .rs-chips { display:flex; gap:6px; align-items:center; flex-wrap:wrap; margin-right:6px; }
    .chip { background:#f1f5f9; border-radius:999px; padding:6px 8px; font-size:13px; display:inline-flex; align-items:center; gap:6px; }
    .chip-remove { background:transparent; border:none; cursor:pointer; font-weight:700; padding:0 4px; }
    .rs-input { border: none; outline: none; flex:1 1 auto; font-size:14px; background: transparent; padding:4px 0; min-width:120px; }
    .rs-arrow { border: none; background: transparent; cursor: pointer; padding:4px 6px; display:flex; align-items:center; font-size:14px; color:#6b6f76; }
    .rs-arrow:disabled { cursor: default; }
    .rs-arrow span { transition: transform .15s ease; display:inline-block; }
    .rs-arrow span.rotated { transform: rotate(180deg); }
    .rs-list { position: absolute; left:0; right:0; z-index:50; margin-top:6px; background:#fff; border:1px solid #e6e9ef; border-radius:8px; max-height:220px; overflow:auto; padding:6px 0; box-shadow: 0 8px 24px rgba(17,24,39,0.08); }
    .rs-item { padding:8px 12px; cursor:pointer; font-size:14px; color:#111827; display:flex; flex-direction:column; }
    .rs-item.selected { background:#eef2ff; }
    .rs-item:hover { background:#f3f4f6; }
    .rs-empty { padding:8px 12px; color:#9ca3af; font-style:italic; }
    .item-main { font-weight:600; }
    .item-sub { font-size:12px; color:#6b7280; }
  `],
  providers: [{
    provide: NG_VALUE_ACCESSOR,
    useExisting: forwardRef(() => RoleMultiSelectComponent),
    multi: true
  }],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class RoleMultiSelectComponent implements ControlValueAccessor, OnChanges {
  @Input() options: RoleResponse[] = [];
  @Input() placeholder = 'Rechercher ou sélectionner des rôles.';
  @ViewChild('host', { static: true }) host!: ElementRef;

  searchControl = new FormControl('');
  filteredOptions: RoleResponse[] = [];
  selected: string[] = [];
  isOpen = false;
  disabled = false;

  private onChange: (v:any)=>void = ()=>{};
  private onTouched: ()=>void = ()=>{};

  constructor(private el: ElementRef) {
  this.filteredOptions = [...(this.options || [])];
  this.searchControl.valueChanges.subscribe(q => this.applyFilter((q || '') as string));
  }

  ngOnChanges() { this.applyFilter(this.searchControl.value || ''); }

  writeValue(obj: any): void {
    this.selected = Array.isArray(obj) ? [...obj] : [];
  }
  registerOnChange(fn: any): void { this.onChange = fn; }
  registerOnTouched(fn: any): void { this.onTouched = fn; }
  setDisabledState?(isDisabled: boolean): void { this.disabled = isDisabled; }

  toggle(evt?: Event) {
    if (evt) { evt.stopPropagation(); evt.preventDefault(); }
    if (this.disabled) return;
    this.isOpen = !this.isOpen;
    if (this.isOpen) this.applyFilter(this.searchControl.value || '');
    else this.onTouched();
  }
  open() { if (!this.disabled) { this.isOpen = true; this.applyFilter(this.searchControl.value || ''); } }
  close() { this.isOpen = false; this.onTouched(); }

  focusInput(){ const input = this.el.nativeElement.querySelector('.rs-input'); if(input) input.focus(); }

  onInput(){ this.open(); }

  toggleOption(role: RoleResponse){
    const name = role.name;
    if(this.selected.includes(name)){
      this.selected = this.selected.filter(s => s !== name);
    } else {
      this.selected = [...this.selected, name];
    }
    this.onChange(this.selected);
  }

  isSelected(name: string){ return this.selected.includes(name); }

  remove(name: string, ev?: Event){ if(ev){ ev.stopPropagation(); ev.preventDefault(); } this.selected = this.selected.filter(s => s !== name); this.onChange(this.selected); }

  displayName(name: string){ const r = this.options.find(o => o.name === name); return r ? r.name : name; }

  private applyFilter(q: string){
    const term = (q || '').toLowerCase().trim();
    if(!term){ this.filteredOptions = [...this.options]; return; }
    this.filteredOptions = this.options.filter(o => o.name.toLowerCase().includes(term) || (o.description||'').toLowerCase().includes(term));
  }

  @HostListener('document:click', ['$event'])
  handleOutsideClick(ev: Event) {
    if (!this.el.nativeElement.contains(ev.target)) {
      if (this.isOpen) this.close();
    }
  }
}
