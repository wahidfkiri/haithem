import { Router, Routes, UrlTree } from '@angular/router';
import { TanksBoardPageComponent } from './pages/tanks-board/tanks-board';
import { BoxDetailPageComponent } from './pages/box-detail/box-detail';
import { RackDetailComponent } from './pages/rack-detail/rack-detail.component';
import { AccountComponent } from './pages/account/account';
import { AdministrationPageComponent } from './pages/administration/administration.page';
import { LoginPageComponent } from './pages/login/login.page';
import { inject } from '@angular/core';
import { AuthBackendService } from './core/services/auth-backend.service';
import { PermissionService } from './core/services/permission.service';
import { CellSearchPageComponent } from './pages/cell-search/cell-search.page';
// explicit relative path for notifications page component
import { NotificationsPageComponent } from './pages/notifications/notifications.page';
import { AboutPageComponent } from './pages/about/about.page';
import { TutorialPageComponent } from './pages/tutorial/tutorial.page';
import { ContactPageComponent } from './pages/contact/contact.page';
import { toObservable } from '@angular/core/rxjs-interop';
import { Observable, map } from 'rxjs';
import { TankApiService } from './core/services/tank-api.service';

const authGuard = (): Observable<boolean | UrlTree> => {
  const auth = inject(AuthBackendService);
  const router = inject(Router);

  return toObservable(auth.isLoggedIn).pipe(
    map(isLoggedIn => isLoggedIn ? true : router.createUrlTree(['/login']))
  );
};

const rootRedirectGuard = () => {
  const tankService = inject(TankApiService);
  const router = inject(Router);

  return tankService.getAll().pipe(
    map(tanks => {
      if (tanks && tanks.length > 0) {
        return router.createUrlTree(['/tanks', tanks[0].tankId]);
      }
      // If no tanks, redirect to account page
      return router.createUrlTree(['/compte']);
    })
  );
};

const viewRackGuard = () => {
  const perm = inject(PermissionService);
  return perm.hasPermission('VIEW_RACK') ? true : ['/'];
};

const viewBoxGuard = () => {
  const perm = inject(PermissionService);
  return perm.hasPermission('VIEW_BOX') ? true : ['/'];
};

const viewCellGuard = () => {
  const perm = inject(PermissionService);
  return perm.hasPermission('VIEW_CELL') ? true : ['/'];
};

const viewAdminGuard = () => {
  const perm = inject(PermissionService);
  return perm.hasAnyOfPermissions(['VIEW_USER','VIEW_ROLE']) ? true : ['/'];
};

export const routes: Routes = [
  { path: '', redirectTo: 'tanks/1', pathMatch: 'full' },
  { path: '', canActivate: [authGuard, rootRedirectGuard], children: [] },
  { path: 'tanks/:tankId', canActivate: [authGuard], component: TanksBoardPageComponent },
  { path: 'login', component: LoginPageComponent },
  { 
    path: 'tanks/:tankId/racks/:rackId/boites', 
    canActivate: [authGuard, viewRackGuard, viewBoxGuard],
    component: RackDetailComponent 
  },
  { 
    path: 'tanks/:tankId/racks/:rackId/boxes/:boxId', 
    canActivate: [authGuard, viewRackGuard, viewBoxGuard, viewCellGuard],
    component: BoxDetailPageComponent
  },
  { path: 'compte', canActivate: [authGuard], component: AccountComponent },
  { path: 'administration', canActivate: [authGuard, viewAdminGuard], component: AdministrationPageComponent },
  { path: 'recherche-avancee', canActivate: [authGuard, viewCellGuard], component: CellSearchPageComponent },
  { path: 'notifications', canActivate: [authGuard], component: NotificationsPageComponent },
  { path: 'about', canActivate: [authGuard], component: AboutPageComponent },
  { path: 'tutorial', canActivate: [authGuard], component: TutorialPageComponent },
  { path: 'contact', canActivate: [authGuard], component: ContactPageComponent },
    { path: '**', redirectTo: 'tanks/1', pathMatch: 'full' },
  { path: '**', redirectTo: '', pathMatch: 'full' }
];
