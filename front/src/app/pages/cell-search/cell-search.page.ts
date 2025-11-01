import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators, FormGroup } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import * as XLSX from 'xlsx';
import { IntegratedTankService } from '../../domain/integrated-tank.service';
import { Tank } from '../../domain/models';
import { CellApiService } from '../../core/services/cell-api.service';
import { CellDetailApiService } from '../../core/services/cell-detail-api.service';
import { CellTypeApiService } from '../../core/services/cell-type-api.service';
import { CellDetailResponse, CellTypeResponse, CellState, CellResponse } from '../../core/models/api.models';
import { PopupService } from '../../shared/popup';

interface CellSearchFilters {
  identifiant?: string;
  boite?: string;
  nomCellule?: string; // nouveau filtre pour rechercher par nom de cellule
  cellules?: string[]; // A1,B3,...
  typeCellulaire?: string; // type cellulaire sélectionné dans la liste déroulante
  minNb?: number | null;
  maxNb?: number | null;
  dateFrom?: string | null;
  dateTo?: string | null;
  motsCles?: string[];
  proprietaire?: string;
  reservePar?: string;
  reservePour?: string;
}

@Component({
  selector: 'app-cell-search-page',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './cell-search.page.html',
  styleUrls: ['./cell-search.page.scss']
})
export class CellSearchPageComponent {
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private tankService = inject(IntegratedTankService);
  private cellApi = inject(CellApiService);
  private cellDetailApi = inject(CellDetailApiService);
  private cellTypeApi = inject(CellTypeApiService);
  private popup = inject(PopupService);

  loading = signal(false);
  error = signal<string | null>(null);
  results = signal<any[]>([]); // rows for table
  total = signal(0);
  pageSize = signal(10);
  pageIndex = signal(0);

  form: FormGroup = this.fb.group({
    identifiant: [''],
    boite: [''],
    nomCellule: [''], // nouveau champ pour rechercher par nom de cellule
    celluleInput: [''], // input libre pour ajouter des chips
    typeCellulaire: [''], // liste déroulante pour le type cellulaire
    minNb: [null, [Validators.min(0)]],
    maxNb: [null, [Validators.min(0)]],
    dateFrom: [''], // format dd/mm/yyyy (texte)
    dateTo: [''],
    motsClesInput: [''],
    proprietaire: [''],
  reservePar: [''],
  reservePour: [''],
  });

  // Collections de chips
  cellulesChips = signal<string[]>([]);
  motsClesChips = signal<string[]>([]);

  // Types cellulaires pour la liste déroulante
  cellTypes = signal<CellTypeResponse[]>([]);

  private allLoadedTanks = signal<Tank[]>([]);
  private primed = signal(false);
  // Full rows cache (enriched with detail & type)
  private fullRows: any[] = [];
  private fullRowsLoaded = signal(false);
  private detailCache = new Map<number, CellDetailResponse>();
  private typeCache = new Map<number, CellTypeResponse>();
  // Jeu de résultats brut (sans filtre de statut) pour permettre de basculer entre
  // "disponibles", "supprimées" et "toutes" sans perdre les données.
  private baseResults: any[] = [];
  private filteredAll: any[] = [];

  constructor(){
    this.restoreFromQuery();
    this.form.valueChanges.subscribe(() => this.syncQueryParams());
    
    // Charger les types cellulaires
    this.cellTypeApi.getAll().subscribe(cellTypes => {
      this.cellTypes.set(cellTypes);
    });
    
    // Load hierarchy (tanks -> racks -> boxes) then we will lazily enrich with cell details
    this.tankService.getTanks().subscribe(tanks => {
      this.allLoadedTanks.set(tanks);
      this.primed.set(true);
      // Preload full rows immediately so first search is accurate
      this.buildFullRows();
    });
  // Auto-recherche: restaurer éventuels filtres locaux puis lancer la recherche (même vide -> toutes les cellules)
  setTimeout(()=>{ this.restoreLocal(); this.submit(); },0);
  }

  // Filtre statut affichage résultats: 'all' | 'available' | 'deleted'
  statusFilter: 'all' | 'available' | 'deleted' = 'all';

  setStatusFilter(kind: 'all'|'available'|'deleted'){
    this.statusFilter = kind;
    this.applyStatusFilter();
  }

  private applyStatusFilter(){
    const base = this.baseResults.length ? this.baseResults : this.results();
    let filtered = base;
    if (this.statusFilter==='available') {
      // Only cells that are full or reserved (exclude empty) and not deleted
      filtered = base.filter(r => !r.deleted && r.cellule !== 'vide');
    } else if (this.statusFilter==='deleted') {
      // Only deleted cells (they are inherently non-empty for our use-case)
      filtered = base.filter(r => r.deleted);
    } else {
      // 'all': include full, reserved, and deleted; exclude empty
      filtered = base.filter(r => r.cellule !== 'vide');
    }
  this.filteredAll = filtered;
  this.updatePagedResults(filtered);
  }

  private updatePagedResults(filtered: any[]) {
    this.total.set(filtered.length);
    const size = Math.max(1, this.pageSize());
    const totalPages = Math.max(1, Math.ceil(filtered.length / size));
    const current = this.pageIndex();
    const clamped = Math.min(Math.max(0, current), totalPages - 1);
    if (clamped !== current) this.pageIndex.set(clamped);
    const start = clamped * size;
    const end = start + size;
    this.results.set(filtered.slice(start, end));
  }

  totalPages(): number { const n=this.total(); const s=Math.max(1,this.pageSize()); return Math.max(1, Math.ceil(n/s)); }
  pagesArray(): number[] { const tp=this.totalPages(); return Array.from({length: tp}, (_,i)=>i); }
  prevPage(){ if(this.pageIndex()>0){ this.pageIndex.update(i=>i-1); this.applyStatusFilter(); } }
  nextPage(){ if(this.pageIndex()<this.totalPages()-1){ this.pageIndex.update(i=>i+1); this.applyStatusFilter(); } }

  private restoreFromQuery(){
    this.route.queryParamMap.subscribe(q => {
      if(!q.keys.length) return;
      const cellVals = q.get('cellules');
      const typeVals = q.get('types');
      const mots = q.get('motsCles');
    const patch: any = {};
  ['identifiant','boite','nomCellule','typeCellulaire','minNb','maxNb','dateFrom','dateTo','proprietaire','reservePar','reservePour'].forEach(k => { const v = q.get(k); if(v!==null) patch[k] = v; });
      this.form.patchValue(patch, { emitEvent:false });
      if(cellVals) this.cellulesChips.set(cellVals.split(',').map(c=>this.norm(c)!.toUpperCase()));
      if(mots) this.motsClesChips.set(mots.split(',').map(m=>this.norm(m)!).filter(Boolean));
    });
  }

  private syncQueryParams(){
    const qp: any = {};
    const v = this.form.value;
    if(v.identifiant) qp.identifiant = v.identifiant;
    if(v.boite) qp.boite = v.boite;
    if(v.nomCellule) qp.nomCellule = v.nomCellule;
    if(v.typeCellulaire) qp.typeCellulaire = v.typeCellulaire;
    if(this.cellulesChips().length) qp.cellules = this.cellulesChips().join(',');
    if(this.motsClesChips().length) qp.motsCles = this.motsClesChips().join(',');
    if(v.minNb!=null) qp.minNb = v.minNb;
    if(v.maxNb!=null) qp.maxNb = v.maxNb;
    if(v.dateFrom) qp.dateFrom = v.dateFrom;
    if(v.dateTo) qp.dateTo = v.dateTo;
    if(v.proprietaire) qp.proprietaire = v.proprietaire;
    if(v.reservePar) qp.reservePar = v.reservePar;
    if(v.reservePour) qp.reservePour = v.reservePour;
    this.router.navigate([], { relativeTo: this.route, queryParams: qp, replaceUrl: true });
  }

  // Helpers chips
  addCelluleFromInput(){
    const raw = this.form.value.celluleInput?.toString()||'';
    if(!raw) return;
    raw.split(',').forEach((token: string) => {
      const rawTok = token.trim(); if(!rawTok) return;
      const lower = rawTok.toLowerCase();
      // Detect status synonyms
      const statusMap: Record<string,string> = {
        'vide':'vide','empty':'vide',
        'plein':'plein','pleine':'plein','full':'plein',
        'reserve':'reserve','reserver':'reserve','reservee':'reserve','réservée':'reserve','reser':'reserve','réservee':'reserve'
      };
      if(statusMap[lower]){
        const code = statusMap[lower];
        if(!this.cellulesChips().includes(code.toUpperCase())) this.cellulesChips.set([...this.cellulesChips(), code.toUpperCase()]);
        return;
      }
      const clean = rawTok.toUpperCase();
      // Accept legacy A1 and new numeric "1..N"
      if(!/^([A-Z]{1}\d{1,2}|\d{1,3})$/.test(clean)) return;
      if(!this.cellulesChips().includes(clean)) this.cellulesChips.set([...this.cellulesChips(), clean]);
    });
    this.form.patchValue({ celluleInput: '' });
  }
  removeCellule(c: string){ this.cellulesChips.set(this.cellulesChips().filter(x=>x!==c)); }

  addMotCleFromInput(){
    const raw = this.form.value.motsClesInput?.toString()||'';
    if(!raw) return;
  raw.split(',').forEach((token: string) => {
      const clean = this.norm(token); if(!clean) return;
      if(this.motsClesChips().length>=10) return;
      if(!this.motsClesChips().includes(clean)) this.motsClesChips.set([...this.motsClesChips(), clean]);
    });
    this.form.patchValue({ motsClesInput: '' });
  }
  removeMotCle(m: string){ this.motsClesChips.set(this.motsClesChips().filter(x=>x!==m)); }

  handleChipKey(ev: KeyboardEvent, kind: 'cellule'|'mot'){
    if(ev.key==='Enter' || ev.key===','){
      ev.preventDefault();
      if(kind==='cellule') this.addCelluleFromInput();
      else this.addMotCleFromInput();
    }
  }

  private hasAnyFilter(): boolean {
    const v = this.form.value;
  return !!(v.identifiant || v.boite || v.nomCellule || v.typeCellulaire || v.minNb!=null || v.maxNb!=null || v.dateFrom || v.dateTo || v.proprietaire || v.reservePar || v.reservePour || this.cellulesChips().length || this.motsClesChips().length);
  }

  submit(){
  // Auto-intégrer la saisie cellule si présente (statut ou position) sans obliger Enter
  const rawCellInput = this.form.value.celluleInput?.toString().trim();
  if(rawCellInput){ this.addCelluleFromInput(); }
  if(!this.validateLogicalRanges()) return;
    // Si l'utilisateur a saisi des mots clés mais n'a pas validé (pas de chips), on convertit à la volée
    const rawMotCle = this.form.value.motsClesInput?.toString().trim();
    if(rawMotCle && !this.motsClesChips().length){
      rawMotCle.split(/[ ,;]+/).forEach((token: string) => {
        const clean = this.norm(token); if(!clean) return;
        if(!this.motsClesChips().includes(clean)) this.motsClesChips.set([...this.motsClesChips(), clean]);
      });
    }
  // Si l'utilisateur souhaite voir uniquement les cellules supprimées, on force un rechargement depuis l'API
  const forceReload = this.statusFilter === 'deleted';
    this.pageIndex.set(0);
  this.executeSearch(forceReload);
  }
  
  private clearAllFields(){
    // Réinitialiser le formulaire
    this.form.reset({});
    // Vider les chips
    this.cellulesChips.set([]);
    this.motsClesChips.set([]);
    // Nettoyer les query params
    this.router.navigate([], { relativeTo: this.route, queryParams: {}, replaceUrl: true });
    // Supprimer la sauvegarde locale
    localStorage.removeItem('cellSearchFilters');
  }

  private executeSearch(forceReload = false){
    this.loading.set(true); this.error.set(null);
    const run = () => {
      const filters = this.buildFilters();
      const f = filters;
  const noFilterActive = !this.hasAnyFilter();
      const norm = (s: any) => s?.toString().toLowerCase();
      // Strip accents without Unicode property escapes for legacy browser targets
      const stripAcc = (s: string) => s
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '') // combining marks
        .replace(/[\u00C0-\u00C5]/g, 'A')
        .replace(/[\u00E0-\u00E5]/g, 'a')
        .replace(/[\u00C8-\u00CB]/g, 'E')
        .replace(/[\u00E8-\u00EB]/g, 'e')
        .replace(/[\u00CC-\u00CF]/g, 'I')
        .replace(/[\u00EC-\u00EF]/g, 'i')
        .replace(/[\u00D2-\u00D6]/g, 'O')
        .replace(/[\u00F2-\u00F6]/g, 'o')
        .replace(/[\u00D9-\u00DC]/g, 'U')
        .replace(/[\u00F9-\u00FC]/g, 'u')
        .replace(/[\u00C7]/g, 'C')
        .replace(/[\u00E7]/g, 'c')
        .replace(/[\u00D1]/g, 'N')
        .replace(/[\u00F1]/g, 'n');
      const includes = (value: any, target: string | undefined) => {
        if(!target) return true; if(value==null) return false; return stripAcc(norm(value)).includes(target);
      };
      const anyTagMatch = (tags: string[]|undefined, wanted: string[]|undefined) => {
        if(!wanted?.length) return true; if(!tags?.length) return false; const base = tags.map(t=>norm(t)); return wanted.some(w=> base.some(bt=> bt?.includes(w))); };
      // --- Robust date parsing & comparison (accept dd/MM/yyyy and yyyy-MM-dd) ---
      const toKey = (yyyy: number, mm: number, dd: number) => yyyy*10000 + mm*100 + dd;
      const parseInputDateToKey = (str: string|undefined|null): number|null => {
        if(!str) return null;
        // Try dd/MM/yyyy
        let m = str.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
        if(m){ const dd=+m[1], mm=+m[2], yyyy=+m[3]; return toKey(yyyy, mm, dd); }
        // Try yyyy-MM-dd (HTML input type=date value)
        m = str.match(/^(\d{4})-(\d{2})-(\d{2})$/);
        if(m){ const yyyy=+m[1], mm=+m[2], dd=+m[3]; return toKey(yyyy, mm, dd); }
        return null;
      };
      const dateKeyFromRaw = (raw: string|undefined|null): number|null => {
        if(!raw) return null;
        // Prefer first 10 chars if ISO
        const iso = raw.substring(0,10);
        let m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
        if(m){ const yyyy=+m[1], mm=+m[2], dd=+m[3]; return toKey(yyyy, mm, dd); }
        // Fallback: use Date but read UTC parts to avoid TZ issues
        const d = new Date(raw);
        if(isNaN(d.getTime())) return null;
        return toKey(d.getUTCFullYear(), d.getUTCMonth()+1, d.getUTCDate());
      };
      const dateFromKey = parseInputDateToKey(f.dateFrom||undefined);
      const dateToKey = parseInputDateToKey(f.dateTo||undefined);
      const rows: any[] = [];
  // Multi-value owners / reserveurs (comma separated)
  const ownerTargets = f.proprietaire ? f.proprietaire.split(',').map((s:string)=>norm(s.trim())).filter(Boolean) : [];
  const reserveTargets = f.reservePar ? f.reservePar.split(',').map((s:string)=>norm(s.trim())).filter(Boolean) : [];
  const reserveForTargets = f.reservePour ? f.reservePour.split(',').map((s:string)=>norm(s.trim())).filter(Boolean) : [];
  // Multi-value box tokens: split on comma or underscore (fares,mahmoud or fares_mahmoud)
  const boxTargets = f.boite ? f.boite.split(/[,_]+/).map((s:string)=>norm(s.trim())).filter(Boolean) : [];
      this.fullRows.forEach(row => {
  // Si aucun filtre utilisateur, pousser directement la ligne
  if(noFilterActive){ rows.push(row); return; }
        // Filters - Identifiant: maintenant correspondance par préfixe (startsWith) uniquement
        // Ex: saisie "A" => identifiants commençant par A, pas ceux contenant juste un A ailleurs.
        // Multi-valeurs séparées par ',' ou '-'.
        if(f.identifiant){
          const identifiantTargets = f.identifiant.split(/[,-]+/).map((s:string)=>norm(s.trim())).filter(Boolean);
          if(identifiantTargets.length && row.identifiant && row.identifiant !== '—'){
            const candIdentifiant = norm(row.identifiant);
            if(!identifiantTargets.some(it => candIdentifiant && candIdentifiant.startsWith(it))) return;
          } else if(identifiantTargets.length && (!row.identifiant || row.identifiant === '—')){
            // Pas d'identifiant stocké -> pas de match
            return;
          }
        }
        if(boxTargets.length){
          const candName = norm(row.boxName);
          const candId = norm(row.box);
          // Match only when the candidate starts with the token
          if(!boxTargets.some(bt => (candName && candName.startsWith(bt)) || (candId && candId.startsWith(bt)))) return;
        }
        // Filtre par nom de cellule (avec support de séparation par virgule)
        if(f.nomCellule){
          const cellNameTargets = f.nomCellule.split(',').map((s:string)=>norm(s.trim())).filter(Boolean);
          if(cellNameTargets.length && row.nomCellule){
            const candCellName = norm(row.nomCellule);
            if(!cellNameTargets.some(ct => candCellName && candCellName.startsWith(ct))) return;
          } else if(cellNameTargets.length && !row.nomCellule){
            // Si on cherche un nom mais que la cellule n'en a pas, on l'exclut
            return;
          }
        }
        if(f.cellules?.length){
          // Separate status tokens and position tokens
          const statusTokens = f.cellules.filter(c => ['VIDE','PLEIN','RESERVE'].includes(c));
          const posTokens = f.cellules.filter(c => !['VIDE','PLEIN','RESERVE'].includes(c));
          if(statusTokens.length){
            // row.cellule is already vide|reserve|plein (lowercase), compare upper
            if(!statusTokens.includes(row.cellule.toUpperCase())) return;
          }
          if(posTokens.length){
            if(!posTokens.some(cel => cel.toUpperCase() === row.position.toUpperCase())) return;
          }
        }
        if(f.typeCellulaire){
          if(!row.typeCellulaire) return;
          const typeLower = norm(row.typeCellulaire);
          if(!typeLower?.startsWith(f.typeCellulaire)) return;
        }
        if(f.minNb!=null){
          if(row.nbCellules==null || row.nbCellules < f.minNb) return;
        }
        if(f.maxNb!=null){
          if(row.nbCellules==null || row.nbCellules > f.maxNb) return;
        }
        if(f.motsCles?.length){
          if(!anyTagMatch(row.motsCles, f.motsCles)) return;
        }
        if(ownerTargets.length){
          if(!row.proprietaire) return; const rv = norm(row.proprietaire);
          if(!ownerTargets.some(o => rv?.startsWith(o))) return;
        }
        if(reserveTargets.length){
          if(!row.reservePar) return; const rr = norm(row.reservePar);
          if(!reserveTargets.some(o => rr?.startsWith(o))) return;
        }
        if(reserveForTargets.length){
          // "Réservée pour" correspond à la personne (reserverName) stockée dans row.reservePar
          if(!row.reservePar) return; const rfor = norm(row.reservePar);
          if(!reserveForTargets.some(o => rfor?.startsWith(o))) return;
        }
        // Note: "Saisi par" n'est plus un filtre actif (supprimé de la recherche avancée)
        if(dateFromKey || dateToKey){
          if(!row.dateConge) return; // impossible de comparer
          const rk = dateKeyFromRaw(row.dateConge);
          if(rk==null) return; // pas de comparaison possible
          if(dateFromKey!=null && rk < dateFromKey) return;
          if(dateToKey!=null && rk > dateToKey) return;
        }
        rows.push(row);
      });
  this.baseResults = rows; // stocker le set complet
  this.results.set(rows);
  this.applyStatusFilter(); // applique le filtre courant (all/available/deleted)
  // total déjà mis à jour dans applyStatusFilter
      this.persistLocal();
      this.loading.set(false);
      const anchor = document.getElementById('results-anchor');
      if(anchor) anchor.scrollIntoView({ behavior:'smooth', block:'start' });
    };
    // Forcer un rebuild complet (et donc les appels API) quand on filtre sur "supprimées"
    if(forceReload){
      this.fullRowsLoaded.set(false);
    }
    if(!this.fullRowsLoaded()){
      this.buildFullRows(run);
    } else {
      run();
    }
  }

  // Build enriched rows (one-time unless hierarchy changes)
  private buildFullRows(then?: () => void){
    if(!this.primed()) { if(then) then(); return; }
    const tankData = this.allLoadedTanks();
    const loadAvailable$ = this.cellApi.getAll();
  // Toujours charger supprimées + actives pour permettre switch immédiat sans rebuild
  const needDeleted = true;
  const after = (cells: CellResponse[], deletedCells: CellResponse[] = []) => {
    const merged = [...cells, ...deletedCells];
        // Build a quick per-box max columns map from actual cells (used when hierarchy lacks cols)
        const maxColsByBox = new Map<number, number>();
        merged.forEach(c => {
          const prev = maxColsByBox.get(c.boxId) || 0;
          if (c.col && c.col > prev) maxColsByBox.set(c.boxId, c.col);
        });

        // Build synthetic box/rack mapping from hierarchy
        const byBox = new Map<number, { tankName: string; rackName: string; boxId: string; boxName?: string; cols?: number }>();
        tankData.forEach(t => t.racks.forEach(r => r.boxes.forEach(b => {
          const numeric = parseInt(b.id,10); if(isNaN(numeric)) return;
          const meta = { tankName: t.name, rackName: r.name, boxId: b.id, boxName: (b as any).name, cols: (b as any).cols } as { tankName:string; rackName:string; boxId:string; boxName?:string; cols?:number };
          // If cols missing from hierarchy, infer from observed cells in the same box
          if (!meta.cols || meta.cols <= 0) {
            const inferred = maxColsByBox.get(numeric);
            if (inferred && inferred > 0) meta.cols = inferred;
          }
          byBox.set(numeric, meta);
        })));
        // Collect detail/type ids for enrichment
        const detailIds = Array.from(new Set(merged.filter(c => !!c.cellDetailId).map(c => c.cellDetailId!)));
        const typeIds = Array.from(new Set(merged.filter(c => !!c.cellTypeId).map(c => c.cellTypeId!)));

        // Helper to finalize rows once caches populated
        const finalize = () => {
          const allCells: { meta: { tankName: string; rackName: string; boxId: string; boxName?: string; cols?: number }; cell: any }[] = [];
          merged.forEach(c => { const meta = byBox.get(c.boxId); if(!meta) return; allCells.push({ meta, cell: c }); });
          this.fullRows = allCells.map(entry => this.composeRow(entry.meta, entry.cell));
          this.fullRowsLoaded.set(true);
          if(then) then();
        };

        if(!detailIds.length && !typeIds.length){
          finalize();
          return;
        }

        import('rxjs').then(rx => {
          const detailObs = detailIds.length ? rx.forkJoin(detailIds.map(id => this.cellDetailApi.getById(id))) : rx.of([]);
          const typeObs = typeIds.length ? rx.forkJoin(typeIds.map(id => this.cellTypeApi.getById(id))) : rx.of([]);
          rx.forkJoin([detailObs, typeObs]).subscribe({
            next: ([details, types]: any[]) => {
              (details||[]).forEach((d: any) => { if(d?.cellDetailId!=null) this.detailCache.set(d.cellDetailId, d); });
              (types||[]).forEach((t: any) => { if(t?.cellTypeId!=null) this.typeCache.set(t.cellTypeId, t); });
              finalize();
            },
            error: () => finalize()
          });
        });
    };
    if(needDeleted){
      import('rxjs').then(rx => {
        rx.forkJoin([loadAvailable$, this.cellApi.getAllDeleted()]).subscribe({
          next: ([avail, deleted]) => after(avail, deleted.map(d=>({...d, deleted:true}))),
          error: () => { after([],[]); }
        });
      });
    } else {
      loadAvailable$.subscribe({ next: cells => after(cells), error: () => after([]) });
    }
  }

  private composeRow(meta: { tankName: string; rackName: string; boxId: string; boxName?: string; cols?: number }, cell: CellResponse){
    const position = this.generateCellPosition(cell.row, cell.col, meta.cols);
    const detail = cell.cellDetailId ? this.detailCache.get(cell.cellDetailId) : undefined;
    const type = cell.cellTypeId ? this.typeCache.get(cell.cellTypeId) : undefined;
    
    // Utiliser identifiant réel du détail si la cellule est occupée, sinon '—'.
    // Ne plus retomber sur la position numérique (contrairement à avant) pour correspondre à l'affichage de la page boîte.
  const identifiant = cell.state === CellState.EMPTY ? '—' : (detail?.identifiant || '—');
  const deleted = (cell as any).deleted === true;
    
    const chemin = `${meta.tankName} / ${meta.rackName} / ${meta.boxName || meta.boxId}`;
    return {
      rack: meta.rackName,
      box: meta.boxId,
      boxName: meta.boxName,
      tankName: meta.tankName,
      chemin,
      identifiant,
      position,
      nomCellule: cell.name || '—', // Nom de la cellule depuis l'attribut name, sinon identifiant, sinon —
      cellule: this.legacyStatus(cell.state),
      typeCellulaire: type?.name,
      nbCellules: (detail as any)?.nombreCell, // 'nombreCell' si renvoyé dans detail
      nbEchantillons: detail?.nbEchantillons,
      tauxDeViabilite: (cell as any)?.tauxDeViabilite ?? null,
      motsCles: detail?.motCle ? detail.motCle.split(',').map(s=>s.trim().toLowerCase()).filter(Boolean) : [],
      dateConge: detail?.dateFrozen,
      dateExpiration: detail?.expiryDate,
      proprietaire: detail?.proprietaire,
  // Afficher les informations de réservation si présentes, même pour les cellules supprimées
  reservePar: (cell as any).reserverName || undefined, // "Personne ayant effectué la réservation"
  reserveBy: (cell as any).reservedBy ?? undefined,    // "Réservé pour"
  createBy: (cell as any).createBy || undefined,
      commentaire: detail?.description || undefined,
      deleted
    };
  }

  private generateCellPosition(row: number, col: number, cols?: number): string {
    // Toujours retourner la position numérique séquentielle (1, 2, 3...)
    if (cols && cols > 0) {
      const idx = (row - 1) * cols + col;
      return String(idx);
    }
    // Fallback conservateur: si on ne connaît pas le nombre de colonnes, éviter une valeur fausse.
    // On affiche au minimum la colonne pour la 1ère ligne, sinon un label "row-col".
    if (row === 1) return String(col);
    return `${row}-${col}`;
  }
  private legacyStatus(state: CellState): string {
    switch(state){
      case CellState.EMPTY: return 'vide';
      case CellState.RESERVED: return 'reserve';
      case CellState.FULL: return 'plein';
  case CellState.DELETED: return 'supprimée';
  default: return 'vide';
    }
  }

  reset(){
  this.form.reset({});
  this.cellulesChips.set([]); this.motsClesChips.set([]);
  this.results.set([]); this.total.set(0); this.error.set(null);
  this.router.navigate([], { queryParams: {} });
  localStorage.removeItem('cellSearchFilters');
  }

  changePage(page: number){ this.pageIndex.set(page); this.applyStatusFilter(); }
  changePageSize(size: number | string){ const n = typeof size==='string'? parseInt(size,10) : size; this.pageSize.set(n); this.pageIndex.set(0); this.applyStatusFilter(); }

  private buildFilters(): CellSearchFilters {
    const v = this.form.value;
    return {
  identifiant: this.norm(v.identifiant),
  // Box: allow partial, accent-insensitive; backend currently exposes only numeric/string id
  boite: this.norm(v.boite),
  nomCellule: this.norm(v.nomCellule), // nouveau filtre pour le nom de cellule
  cellules: this.cellulesChips(),
  typeCellulaire: this.norm(v.typeCellulaire), // type cellulaire sélectionné
  minNb: v.minNb,
  maxNb: v.maxNb,
  dateFrom: v.dateFrom || null,
  dateTo: v.dateTo || null,
  motsCles: this.motsClesChips().length ? this.motsClesChips() : (v.motsClesInput ? v.motsClesInput.split(/[ ,;]+/).map((s: string)=>this.norm(s)!).filter(Boolean) : []),
  proprietaire: this.norm(v.proprietaire),
  reservePar: this.norm(v.reservePar),
  reservePour: this.norm(v.reservePour),
  // createBy supprimé des filtres
    };
  }
  private norm(s: any): string | undefined { if(s==null) return undefined; const t = s.toString().trim(); return t? t.toLowerCase(): undefined; }
  private cap(s: any): string { return s? s.toString().trim().replace(/\s+/g,' ').replace(/^([a-zA-Z])/, (m: string)=> m.toUpperCase()) : ''; }

  private validateLogicalRanges(): boolean {
    const v = this.form.value; let ok = true;
    // min/max
    if(v.minNb!=null && v.maxNb!=null && v.minNb>v.maxNb){ this.error.set('Min supérieur à Max'); ok=false; }
    // dates (dd/mm/yyyy)
    if(v.dateFrom && v.dateTo){ const d1=this.parseDate(v.dateFrom); const d2=this.parseDate(v.dateTo); if(d1 && d2 && d1>d2){ this.error.set('Date de début après la date de fin'); ok=false; } }
    // cellules motif (accept A1 or purely numeric)
    const invalidCell = this.cellulesChips().find(c=>{
      if(['VIDE','PLEIN','RESERVE'].includes(c)) return false; // statuts autorisés
      return !/^([A-Z]{1}\d{1,2}|\d{1,3})$/.test(c);
    });
    if(invalidCell){ this.error.set('Cellule invalide: '+invalidCell); ok=false; }
    return ok;
  }
  private parseDate(str: string): Date | null {
    // Accept dd/MM/yyyy or yyyy-MM-dd
    let m = str.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if(m){ const [_,dd,mm,yyyy]=m; return new Date(+yyyy, +mm-1, +dd); }
    m = str.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if(m){ const [_,yyyy,mm,dd]=m; return new Date(+yyyy, +mm-1, +dd); }
    return null;
  }

  private persistLocal(){
    const payload = { ...this.form.value, cellules: this.cellulesChips(), motsCles: this.motsClesChips() };
    localStorage.setItem('cellSearchFilters', JSON.stringify(payload));
  }
  private restoreLocal(){
    try { const raw = localStorage.getItem('cellSearchFilters'); if(!raw) return; const data = JSON.parse(raw);
      this.form.patchValue(data, { emitEvent:false });
      if(data.cellules) this.cellulesChips.set(data.cellules);
      if(data.motsCles) this.motsClesChips.set(data.motsCles);
    } catch{}
  }

  counterLabel(){ const n=this.total(); return n===0? '0 résultat' : n===1? '1 résultat' : `${n} résultats`; }



  // === Export Excel (current filtered set, all columns in table order) ===
  exportMenu = signal(false);
  toggleExportMenu(){ this.exportMenu.set(!this.exportMenu()); }

  exportExcelCurrent(){
    this.exportMenu.set(false);
    // Use the full filtered set (not just current page)
    const source = (this.filteredAll && this.filteredAll.length) ? this.filteredAll : this.results();
    if(!source.length){
      this.popup.alert('Aucune donnée à exporter', 'Export');
      return;
    }

    // Data mapping in the exact order of table headers
    const data = source.map(r => ({
      'Identifiant': r.identifiant || '',
      'Chemin du cellule': r.chemin || (r.tankName && r.rack && (r.boxName || r.box) ? (r.tankName + ' / ' + r.rack + ' / ' + (r.boxName || r.box)) : ''),
      'Position': r.position,
      'Nom de cellule': r.nomCellule || '',
      'État de la case': this.getCellStatus(r.cellule),
      'Type cellulaire': r.typeCellulaire || '',
      'Nombre de cellules (10^6)': r.nbCellules ?? '',
      "Nombre d'échantillons / patient": r.nbEchantillons ?? '',
      'Taux de viabilité': this.displayViability(r.tauxDeViabilite),
      'Mots clés': (r.motsCles || []).join('|'),
      'Date de congélation': this.displayDate(r.dateConge),
      "Date d'expiration": this.displayDate(r.dateExpiration),
      'Propriétaire': r.proprietaire || '',
      'Réservée par': r.reserveBy || '',
      'Réservée pour': r.reservePar || '',
      'Utilisateur': r.createBy || '',
      'Commentaire': r.commentaire || ''
    }));

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(data);

    // Auto-size columns
    const colWidths = Object.keys(data[0] || {}).map(key => ({ wch: Math.max(key.length, 18) }));
    ws['!cols'] = colWidths;

    // Sheet name and filename depending on status filter
    const view = this.statusFilter === 'deleted' ? 'Supprimées' : (this.statusFilter === 'available' ? 'Disponibles' : 'Toutes');
    XLSX.utils.book_append_sheet(wb, ws, `Export ${view}`);
    const filename = `export_${view.toLowerCase()}.xlsx`;
    XLSX.writeFile(wb, filename);
  }

  // Convertir le statut de cellule en français
  getCellStatus(status: string | undefined): string {
    if (!status) return '—';
    switch (status.toLowerCase()) {
      case 'vide':
        return 'Vide';
      case 'plein':
        return 'Pleine';
      case 'reserve':
        return 'Réservée';
      case 'supprimée':
      case 'supprimee':
        return 'Supprimée';
      default:
        return status;
    }
  }

  // Format date string (ISO or yyyy-mm-dd) to only date part (dd/MM/yyyy)
  displayDate(raw: string | undefined): string {
    if(!raw) return '—';
    try {
      // Accept both ISO (contains 'T') and simple date
      const d = new Date(raw);
      if(!isNaN(d.getTime())){
        const dd = String(d.getDate()).padStart(2,'0');
        const mm = String(d.getMonth()+1).padStart(2,'0');
        const yyyy = d.getFullYear();
        return `${dd}/${mm}/${yyyy}`;
      }
      return raw.substring(0,10);
    } catch { return raw.substring(0,10); }
  }

  // Affichage du taux de viabilité (0-100) en float avec jusqu'à 2 décimales (sans zéros inutiles), sinon —
  displayViability(rate: number | null | undefined): string {
    if (rate === null || rate === undefined) return '—';
    const n = Number(rate);
    if (isNaN(n)) return '—';
    const clamped = Math.max(0, Math.min(100, n));
    // Arrondir à 2 décimales pour l'affichage, puis retirer les zéros superflus
    const rounded = Math.round(clamped * 100) / 100; // précision 2 décimales
    const formatted = rounded.toFixed(2).replace(/\.00$/, '').replace(/(\.\d?)0$/, '$1');
    return `${formatted} %`;
  }
}
