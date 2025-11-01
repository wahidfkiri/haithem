import { Injectable, inject } from '@angular/core';
import { BreakpointObserver } from '@angular/cdk/layout';
import { map, shareReplay, distinctUntilChanged } from 'rxjs/operators';

@Injectable({ providedIn: 'root' })
export class DeviceService {
  private bo = inject(BreakpointObserver);
  readonly isMobile$ = this.bo.observe(['(max-width: 767.98px)'])
    .pipe(map(s => s.matches), distinctUntilChanged(), shareReplay(1));

  isMobileNow(): boolean {
    return typeof window !== 'undefined'
      ? window.matchMedia('(max-width: 767.98px)').matches
      : false;
  }
}