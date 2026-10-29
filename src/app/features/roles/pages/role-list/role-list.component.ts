import { Component, OnInit, inject, signal, computed, DestroyRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { debounceTime, distinctUntilChanged } from 'rxjs';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';

import { RoleService } from '../../services/role.service';
import { Role } from '../../models/role.interface';
import {
  canDeleteRole,
  canToggleRoleStatus,
  DEFAULT_ROLE_PAGE_SIZE,
  ROLE_PAGE_SIZE_OPTIONS,
  ROLE_STATUSES,
  roleStatusClass,
} from '../../models/role.model';
import { NotificationService } from '../../../../core/services/notification.service';
import { AuthService } from '../../../../core/services/auth.service';
import { DialogService } from '../../../../core/services/dialog.service';
import { HasPermissionDirective } from '../../../../core/directives/has-permission.directive';
import { ConfirmDialogData } from '../../../../shared/components/confirm-dialog/confirm-dialog.component';

@Component({
  selector: 'app-role-list',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterLink,
    MatPaginatorModule,
    HasPermissionDirective,
  ],
  templateUrl: './role-list.component.html',
  styleUrl: './role-list.component.scss',
})
export class RoleListComponent implements OnInit {
  private readonly roleService = inject(RoleService);
  private readonly auth = inject(AuthService);
  private readonly notification = inject(NotificationService);
  private readonly dialogs = inject(DialogService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly roleStatuses = ROLE_STATUSES;
  readonly pageSizeOptions = ROLE_PAGE_SIZE_OPTIONS;
  readonly roleStatusClass = roleStatusClass;
  readonly canDeleteRole = canDeleteRole;
  readonly canToggleRoleStatus = canToggleRoleStatus;

  readonly displayedColumns = [
    'role_code',
    'name',
    'description',
    'status',
    'actions',
  ];

  readonly roles = signal<Role[]>([]);
  readonly loading = signal(false);
  readonly total = signal(0);
  readonly pageIndex = signal(0);
  readonly pageSize = signal(DEFAULT_ROLE_PAGE_SIZE);
  readonly sortBy = signal<'name' | 'created_at'>('name');
  readonly sortOrder = signal<'ASC' | 'DESC'>('ASC');

  readonly breadcrumbs = [
    { label: 'Dashboard', link: '/dashboard' },
    { label: 'Role Management' },
  ];

  readonly filters = new FormGroup({
    search: new FormControl('', { nonNullable: true }),
    status: new FormControl<'' | 'Active' | 'Inactive'>('', { nonNullable: true }),
  });

  onPageChange(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
    this.loadRoles();
  }

  ngOnInit(): void {
    this.filters.valueChanges
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.pageIndex.set(0);
        this.loadRoles();
      });

    this.loadRoles();
  }

  loadRoles(): void {
    this.loading.set(true);

    this.roleService
      .getRoles({
        search: this.filters.controls.search.value,
        status: this.filters.controls.status.value,
        page: this.pageIndex() + 1,
        limit: this.pageSize(),
        sortBy: this.sortBy(),
        sortOrder: this.sortOrder(),
      })
      .subscribe({
        next: (res) => {
          this.roles.set(res.roles);
          this.total.set(res.total);
          this.loading.set(false);
        },
        error: (err) => {
          this.loading.set(false);
          this.notification.error(this.roleService.extractErrorMessage(err, 'Failed to load roles'));
        },
      });
  }

  viewRole(role: Role): void {
    this.router.navigate(['/roles/view', role.id]);
  }

  editRole(role: Role): void {
    this.router.navigate(['/roles/edit', role.id]);
  }

  managePermissions(role: Role): void {
    this.router.navigate(['/roles', role.id, 'permissions']);
  }

  canManagePermissions(): boolean {
    return this.auth.hasPermission('roles.manage_permissions');
  }

  canCreateRole(): boolean {
    return this.auth.hasPermission('roles.create');
  }

  canEditRole(): boolean {
    return this.auth.hasPermission('roles.edit');
  }

  canDeleteRoleRecord(role: Role): boolean {
    return this.auth.hasPermission('roles.delete') && canDeleteRole(role);
  }

  canToggleRoleRecord(role: Role): boolean {
    return this.auth.hasPermission('roles.edit') && canToggleRoleStatus(role);
  }

  deleteRole(role: Role): void {
    if (!canDeleteRole(role)) {
      this.notification.error('System roles cannot be deleted');
      return;
    }

    this.openConfirm({
      title: 'Delete Role',
      message: `Are you sure you want to delete "${role.name}"?`,
      confirmText: 'Delete',
      tone: 'danger',
    }).subscribe((confirmed) => {
      if (!confirmed) return;

      this.roleService.deleteRole(role.id).subscribe({
        next: () => {
          this.notification.success('Role deleted successfully');
          this.loadRoles();
        },
        error: (err) =>
          this.notification.error(this.roleService.extractErrorMessage(err, 'Failed to delete role')),
      });
    });
  }

  toggleStatus(role: Role): void {
    if (!canToggleRoleStatus(role)) {
      this.notification.error('System roles cannot be deactivated');
      return;
    }

    const activating = role.status === 'Inactive';
    const action = activating ? 'activate' : 'deactivate';

    this.openConfirm({
      title: activating ? 'Activate Role' : 'Deactivate Role',
      message: `Are you sure you want to ${action} "${role.name}"?`,
      confirmText: activating ? 'Activate' : 'Deactivate',
      tone: activating ? 'primary' : 'danger',
    }).subscribe((confirmed) => {
      if (!confirmed) return;

      const request$ = activating
        ? this.roleService.activateRole(role.id)
        : this.roleService.deactivateRole(role.id);

      request$.subscribe({
        next: () => {
          this.notification.success(`Role ${action}d successfully`);
          this.loadRoles();
        },
        error: (err) =>
          this.notification.error(this.roleService.extractErrorMessage(err, `Failed to ${action} role`)),
      });
    });
  }

  private openConfirm(data: ConfirmDialogData) {
    return this.dialogs.confirm(data);
  }
}
