import { Component, OnInit, inject, signal, DestroyRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { debounceTime, distinctUntilChanged } from 'rxjs';
import { MatTableModule } from '@angular/material/table';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSortModule, Sort } from '@angular/material/sort';

import { PermissionService } from '../../services/permission.service';
import { Permission } from '../../models/permission.interface';
import {
  canDeletePermission,
  DEFAULT_PERMISSION_PAGE_SIZE,
  PERMISSION_PAGE_SIZE_OPTIONS,
  PERMISSION_STATUSES,
  permissionStatusClass,
} from '../../models/permission.model';
import { AuthService } from '../../../../core/services/auth.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { DialogService } from '../../../../core/services/dialog.service';
import { HasPermissionDirective } from '../../../../core/directives/has-permission.directive';
import { ConfirmDialogData } from '../../../../shared/components/confirm-dialog/confirm-dialog.component';

@Component({
  selector: 'app-permission-list',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterLink,
    MatTableModule,
    MatPaginatorModule,
    MatSortModule,
  ],
  templateUrl: './permission-list.component.html',
  styleUrl: './permission-list.component.scss',
})
export class PermissionListComponent implements OnInit {
  private readonly permissionService = inject(PermissionService);
  private readonly auth = inject(AuthService);
  private readonly notification = inject(NotificationService);
  private readonly dialogs = inject(DialogService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly permissionStatuses = PERMISSION_STATUSES;
  readonly pageSizeOptions = PERMISSION_PAGE_SIZE_OPTIONS;
  readonly permissionStatusClass = permissionStatusClass;
  readonly canDeletePermission = canDeletePermission;

  readonly displayedColumns = [
    'module',
    'name',
    'permission_code',
    'description',
    'status',
    'actions',
  ];

  readonly permissions = signal<Permission[]>([]);
  readonly loading = signal(false);
  readonly total = signal(0);
  readonly pageIndex = signal(0);
  readonly pageSize = signal(DEFAULT_PERMISSION_PAGE_SIZE);
  readonly sortBy = signal<'module' | 'name' | 'permission_code' | 'created_at'>('module');
  readonly sortOrder = signal<'ASC' | 'DESC'>('ASC');

  readonly breadcrumbs = [
    { label: 'Dashboard', link: '/dashboard' },
    { label: 'Permission Management' },
  ];

  readonly filters = new FormGroup({
    search: new FormControl('', { nonNullable: true }),
    module: new FormControl('', { nonNullable: true }),
    status: new FormControl<'' | 'Active' | 'Inactive'>('', { nonNullable: true }),
  });

  ngOnInit(): void {
    this.filters.valueChanges
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.pageIndex.set(0);
        this.loadPermissions();
      });

    this.loadPermissions();
  }

  canCreate(): boolean {
    return this.auth.hasPermission('permissions.create');
  }

  canEdit(): boolean {
    return this.auth.hasPermission('permissions.edit');
  }

  canDelete(): boolean {
    return this.auth.hasPermission('permissions.delete');
  }

  loadPermissions(): void {
    this.loading.set(true);

    this.permissionService
      .getPermissions({
        search: this.filters.controls.search.value,
        module: this.filters.controls.module.value,
        status: this.filters.controls.status.value,
        page: this.pageIndex() + 1,
        limit: this.pageSize(),
        sortBy: this.sortBy(),
        sortOrder: this.sortOrder(),
      })
      .subscribe({
        next: (res) => {
          this.permissions.set(res.permissions);
          this.total.set(res.total);
          this.loading.set(false);
        },
        error: (err) => {
          this.loading.set(false);
          this.notification.error(
            this.permissionService.extractErrorMessage(err, 'Failed to load permissions')
          );
        },
      });
  }

  onPageChange(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
    this.loadPermissions();
  }

  onSortChange(sort: Sort): void {
    if (!sort.active || sort.direction === '') {
      this.sortBy.set('module');
      this.sortOrder.set('ASC');
    } else {
      const allowed = ['module', 'name', 'permission_code', 'created_at'] as const;
      const active = allowed.includes(sort.active as typeof allowed[number])
        ? (sort.active as typeof allowed[number])
        : 'module';
      this.sortBy.set(active);
      this.sortOrder.set(sort.direction === 'desc' ? 'DESC' : 'ASC');
    }
    this.pageIndex.set(0);
    this.loadPermissions();
  }

  editPermission(permission: Permission): void {
    this.router.navigate(['/permissions/edit', permission.id]);
  }

  deletePermission(permission: Permission): void {
    if (!canDeletePermission(permission)) {
      this.notification.error('System permissions cannot be deleted');
      return;
    }

    this.openConfirm({
      title: 'Delete Permission',
      message: `Are you sure you want to delete "${permission.permission_code}"?`,
      confirmText: 'Delete',
      tone: 'danger',
    }).subscribe((confirmed) => {
      if (!confirmed) return;

      this.permissionService.deletePermission(permission.id).subscribe({
        next: () => {
          this.notification.success('Permission deleted successfully');
          this.loadPermissions();
        },
        error: (err) =>
          this.notification.error(
            this.permissionService.extractErrorMessage(err, 'Failed to delete permission')
          ),
      });
    });
  }

  private openConfirm(data: ConfirmDialogData) {
    return this.dialogs.confirm(data);
  }
}
