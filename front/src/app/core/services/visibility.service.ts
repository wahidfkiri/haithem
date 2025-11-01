import { Injectable } from '@angular/core';
import { fromEvent, map, startWith, distinctUntilChanged, Observable } from 'rxjs';

@Injectable({ 
  providedIn: 'root' 
})
export class VisibilityService {
  
  // true si l'onglet est visible, false sinon
  readonly isVisible$: Observable<boolean> = fromEvent(document, 'visibilitychange').pipe(
    map(() => !document.hidden),
    startWith(!document.hidden),
    distinctUntilChanged()
  );
}
