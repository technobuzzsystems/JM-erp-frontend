import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { PermissionService } from '../../services/permission.service';
import {
  normalizePermissionCode,
  PERMISSION_STATUSES,
  permissionCodeValidator,
} from '../../models/permission.model';
import { PermissionStatus } from '../../models/permission.interface';
import { NotificationService } from '../../../../core/services/notification.service';
import { DialogService } from '../../../../core/services/dialog.service';
import { BreadcrumbComponent } from '../../../../shared/components/breadcrumb/breadcrumb.component';
import { PageBackNavComponent } from '../../../../shared/components/page-back-nav/page-back-nav.component';
import { ConfirmDialogData } from '../../../../shared/components/confirm-dialog/confirm-dialog.component';

@Component({
  selector: 'app-permission-edit',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatProgressSpinnerModule,
    BreadcrumbComponent,
    PageBackNavComponent,
  ],
  templateUrl: './permission-edit.component.html',
  styleUrl: './permission-edit.component.scss',
})
export class PermissionEditComponent implements OnInit {
  private readonly permissionService = inject(PermissionService);
  private readonly notification = inject(NotificationService);
  private readonly dialogs = inject(DialogService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly permissionStatuses = PERMISSION_STATUSES;
  readonly loading = signal(true);
  readonly submitting = signal(false);
  readonly backendError = signal<string | null>(null);
  readonly permissionId = signal<number | null>(null);
  readonly isSystemPermission = signal(false);

  readonly breadcrumbs = [
    { label: 'Dashboard', link: '/dashboard' },
    { label: 'Permission Management', link: '/permissions' },
    { label: 'Edit Permission' },
  ];

  readonly form = new FormGroup({
    module: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(100)],
    }),
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(100)],
    }),
    permission_code: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(100), permissionCodeValidator()],
    }),
    description: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(500)],
    }),
    status: new FormControl<PermissionStatus>('Active', {
      nonNullable: true,
      validators: [Validators.required],
    }),
  });

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (!id) {
      this.notification.error('Invalid permission ID');
      this.router.navigate(['/permissions']);
      return;
    }

    this.permissionId.set(id);
    this.loadPermission(id);
  }

  isInvalid(controlName: 'module' | 'name' | 'permission_code' | 'description' | 'status'): boolean {
    const control = this.form.controls[controlName];
    return control.invalid && (control.dirty || control.touched);
  }

  onSubmit(): void {
    this.backendError.set(null);

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const id = this.permissionId();
    if (!id) return;

    this.openConfirm({
      title: 'Save Changes',
      message: 'Are you sure you want to update this permission?',
      confirmText: 'Save',
      tone: 'primary',
    }).subscribe((confirmed) => {
      if (!confirmed) return;
      this.savePermission(id);
    });
  }

  onCancel(): void {
    this.router.navigate(['/permissions']);
  }

  private loadPermission(id: number): void {
    this.permissionService.getPermissionById(id).subscribe({
      next: (permission) => {
        this.isSystemPermission.set(permission.is_system_permission);
        this.form.patchValue({
          module: permission.module,
          name: permission.name,
          permission_code: permission.permission_code,
          description: permission.description ?? '',
          status: permission.status,
        });

        if (permission.is_system_permission) {
          this.form.controls.permission_code.disable();
        }

        this.loading.set(false);
      },
      error: (err) => {
        this.notification.error(
          this.permissionService.extractErrorMessage(err, 'Failed to load permission')
        );
        this.router.navigate(['/permissions']);
      },
    });
  }

  private savePermission(id: number): void {
    this.submitting.set(true);
    const raw = this.form.getRawValue();

    this.permissionService
      .updatePermission(id, {
        module: raw.module.trim(),
        name: raw.name.trim(),
        permission_code: normalizePermissionCode(raw.permission_code),
        description: raw.description.trim() || null,
        status: raw.status,
      })
      .subscribe({
        next: () => {
          this.notification.success('Permission updated successfully');
          this.router.navigate(['/permissions']);
        },
        error: (err) => {
          const message = this.permissionService.extractErrorMessage(err, 'Failed to update permission');
          this.backendError.set(message);
          this.notification.error(message);
          this.submitting.set(false);
        },
      });
  }

  private openConfirm(data: ConfirmDialogData) {
    return this.dialogs.confirm(data);
  }
}
