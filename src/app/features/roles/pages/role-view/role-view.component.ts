import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { RoleService } from '../../services/role.service';
import { Role } from '../../models/role.interface';
import { roleStatusClass } from '../../models/role.model';
import { NotificationService } from '../../../../core/services/notification.service';
import { AuthService } from '../../../../core/services/auth.service';
import { BreadcrumbComponent } from '../../../../shared/components/breadcrumb/breadcrumb.component';
import { PageBackNavComponent } from '../../../../shared/components/page-back-nav/page-back-nav.component';

@Component({
  selector: 'app-role-view',
  standalone: true,
  imports: [CommonModule, RouterLink, BreadcrumbComponent, PageBackNavComponent],
  templateUrl: './role-view.component.html',
  styleUrl: './role-view.component.scss',
})
export class RoleViewComponent implements OnInit {
  private readonly roleService = inject(RoleService);
  private readonly auth = inject(AuthService);
  private readonly notification = inject(NotificationService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly roleStatusClass = roleStatusClass;
  readonly loading = signal(true);
  readonly role = signal<Role | null>(null);

  readonly breadcrumbs = [
    { label: 'Dashboard', link: '/dashboard' },
    { label: 'Role Management', link: '/roles' },
    { label: 'View Role' },
  ];

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (!id) {
      this.notification.error('Invalid role ID');
      this.router.navigate(['/roles']);
      return;
    }

    this.roleService.getRoleById(id).subscribe({
      next: (role) => {
        this.role.set(role);
        this.loading.set(false);
      },
      error: (err) => {
        this.notification.error(this.roleService.extractErrorMessage(err, 'Failed to load role'));
        this.router.navigate(['/roles']);
      },
    });
  }

  canManagePermissions(): boolean {
    return this.auth.hasPermission('roles.manage_permissions');
  }
}
