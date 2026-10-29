import { Component, OnInit, inject, signal, computed, DestroyRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { debounceTime, distinctUntilChanged } from 'rxjs';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';

import { UserService } from '../../services/user.service';
import { User, ActiveRoleOption } from '../../models/user.interface';
import {
  canDeleteUser,
  canToggleUserStatus,
  DEFAULT_USER_PAGE_SIZE,
  displayUserRole,
  USER_PAGE_SIZE_OPTIONS,
  USER_STATUSES,
  userStatusClass,
} from '../../models/user.model';
import { NotificationService } from '../../../../core/services/notification.service';
import { AuthService } from '../../../../core/services/auth.service';
import { DialogService } from '../../../../core/services/dialog.service';
import { HasPermissionDirective } from '../../../../core/directives/has-permission.directive';
import { BreadcrumbComponent } from '../../../../shared/components/breadcrumb/breadcrumb.component';
import { PageBackNavComponent } from '../../../../shared/components/page-back-nav/page-back-nav.component';
import { ConfirmDialogData } from '../../../../shared/components/confirm-dialog/confirm-dialog.component';

@Component({
  selector: 'app-user-list',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterLink,
    MatPaginatorModule,
    HasPermissionDirective,
  ],
  templateUrl: './user-list.component.html',
  styleUrl: './user-list.component.scss',
})
export class UserListComponent implements OnInit {
  private readonly userService = inject(UserService);
  private readonly auth = inject(AuthService);
  private readonly notification = inject(NotificationService);
  private readonly dialogs = inject(DialogService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly userStatuses = USER_STATUSES;
  readonly pageSizeOptions = USER_PAGE_SIZE_OPTIONS;
  readonly userStatusClass = userStatusClass;
  readonly canDeleteUser = canDeleteUser;
  readonly canToggleUserStatus = canToggleUserStatus;
  readonly displayUserRole = displayUserRole;

  readonly users = signal<User[]>([]);
  readonly activeRoles = signal<ActiveRoleOption[]>([]);
  readonly loading = signal(false);
  readonly total = signal(0);
  readonly pageIndex = signal(0);
  readonly pageSize = signal(DEFAULT_USER_PAGE_SIZE);
  readonly sortBy = signal<'full_name' | 'username' | 'email' | 'created_at'>('full_name');
  readonly sortOrder = signal<'ASC' | 'DESC'>('ASC');

  readonly breadcrumbs = [
    { label: 'Dashboard', link: '/dashboard' },
    { label: 'User Management' },
  ];

  readonly filters = new FormGroup({
    search: new FormControl('', { nonNullable: true }),
    status: new FormControl<'' | 'Active' | 'Inactive'>('', { nonNullable: true }),
    role_id: new FormControl<'' | number>('', { nonNullable: true }),
  });

  onPageChange(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
    this.loadUsers();
  }

  ngOnInit(): void {
    this.loadActiveRoles();

    this.filters.valueChanges
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.pageIndex.set(0);
        this.loadUsers();
      });

    this.loadUsers();
  }

  loadActiveRoles(): void {
    this.userService.getActiveRoles().subscribe({
      next: (res) => this.activeRoles.set(res.roles),
      error: (err) =>
        this.notification.error(this.userService.extractErrorMessage(err, 'Failed to load roles')),
    });
  }

  loadUsers(): void {
    this.loading.set(true);

    const roleId = this.filters.controls.role_id.value;

    this.userService
      .getUsers({
        search: this.filters.controls.search.value,
        status: this.filters.controls.status.value,
        role_id: roleId === '' ? undefined : Number(roleId),
        page: this.pageIndex() + 1,
        limit: this.pageSize(),
        sortBy: this.sortBy(),
        sortOrder: this.sortOrder(),
      })
      .subscribe({
        next: (res) => {
          this.users.set(res.users);
          this.total.set(res.total);
          this.loading.set(false);
        },
        error: (err) => {
          this.loading.set(false);
          this.notification.error(this.userService.extractErrorMessage(err, 'Failed to load users'));
        },
      });
  }

  // Sorting logic removed as per HTML template

  viewUser(user: User): void {
    this.router.navigate(['/users/view', user.id]);
  }

  canCreateUser(): boolean {
    return this.auth.hasPermission('users.create');
  }

  canEditUser(): boolean {
    return this.auth.hasPermission('users.edit');
  }

  canDeleteUserRecord(user: User): boolean {
    return this.auth.hasPermission('users.delete') && canDeleteUser(user);
  }

  canToggleUserRecord(user: User): boolean {
    return this.auth.hasPermission('users.edit') && canToggleUserStatus(user);
  }

  editUser(user: User): void {
    this.router.navigate(['/users/edit', user.id]);
  }

  deleteUser(user: User): void {
    if (!canDeleteUser(user)) {
      this.notification.error('Default administrator account cannot be deleted');
      return;
    }

    this.openConfirm({
      title: 'Delete User',
      message: `Are you sure you want to delete "${user.full_name}"?`,
      confirmText: 'Delete',
      tone: 'danger',
    }).subscribe((confirmed) => {
      if (!confirmed) return;

      this.userService.deleteUser(user.id).subscribe({
        next: () => {
          this.notification.success('User deleted successfully');
          this.loadUsers();
        },
        error: (err) =>
          this.notification.error(this.userService.extractErrorMessage(err, 'Failed to delete user')),
      });
    });
  }

  toggleStatus(user: User): void {
    if (!canToggleUserStatus(user)) {
      this.notification.error('Default administrator account cannot be deactivated');
      return;
    }

    const activating = user.status === 'Inactive';
    const action = activating ? 'activate' : 'deactivate';

    this.openConfirm({
      title: activating ? 'Activate User' : 'Deactivate User',
      message: `Are you sure you want to ${action} "${user.full_name}"?`,
      confirmText: activating ? 'Activate' : 'Deactivate',
      tone: activating ? 'primary' : 'danger',
    }).subscribe((confirmed) => {
      if (!confirmed) return;

      const request$ = activating
        ? this.userService.activateUser(user.id)
        : this.userService.deactivateUser(user.id);

      request$.subscribe({
        next: () => {
          this.notification.success(`User ${action}d successfully`);
          this.loadUsers();
        },
        error: (err) =>
          this.notification.error(this.userService.extractErrorMessage(err, `Failed to ${action} user`)),
      });
    });
  }

  private openConfirm(data: ConfirmDialogData) {
    return this.dialogs.confirm(data);
  }
}
