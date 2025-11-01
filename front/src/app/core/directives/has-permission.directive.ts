import { Directive, Input, TemplateRef, ViewContainerRef, OnInit, OnDestroy, inject } from '@angular/core';
import { AuthBackendService } from '../services/auth-backend.service';
import { Permission } from '../models/auth.models';
import { Subscription } from 'rxjs';
import { PermissionService } from '../services/permission.service';

@Directive({
  selector: '[appHasPermission]',
  standalone: true
})
export class HasPermissionDirective implements OnInit, OnDestroy {
  private auth = inject(AuthBackendService); // still used to react to user changes
  private permissionService = inject(PermissionService);
  private vcr = inject(ViewContainerRef);
  private tpl = inject(TemplateRef<any>);
  private required: Permission | Permission[] | null = null;
  private subscription?: Subscription;

  @Input('appHasPermission') set setPermission(value: Permission | Permission[]){
    this.required = value;
    this.update();
  }

  ngOnInit() {
    this.subscription = this.auth.currentUser$.subscribe(() => {
      this.update();
    });
  }

  ngOnDestroy() {
    this.subscription?.unsubscribe();
  }

  private update(){
    if(!this.required){ this.show(false); return; }
    
    let hasPermission = false;
    if(Array.isArray(this.required)){
      hasPermission = this.required.some(p => this.permissionService.hasPermission(p)); // OR logic
    } else {
      hasPermission = this.permissionService.hasPermission(this.required);
    }
    this.show(hasPermission);
  }

  private viewCreated = false;
  private show(flag: boolean){
    if(flag && !this.viewCreated){
      this.vcr.createEmbeddedView(this.tpl);
      this.viewCreated = true;
    }
    else if(!flag && this.viewCreated){
      this.vcr.clear();
      this.viewCreated = false;
    }
  }
}
