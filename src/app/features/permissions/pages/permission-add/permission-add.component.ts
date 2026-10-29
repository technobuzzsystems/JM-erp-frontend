import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { PermissionService } from '../../services/permission.service';
import {
  createEmptyPermissionPayload,
  normalizePermissionCode,
  PERMISSION_STATUSES,
  permissionCodeValidator,
} from '../../models/permission.model';
import { PermissionStatus } from '../../models/permission.interface';
import { NotificationService } from '../../../../core/services/notification.service';
import { BreadcrumbComponent } from '../../../../shared/components/breadcrumb/breadcrumb.component';
import { PageBackNavComponent } from '../../../../shared/components/page-back-nav/page-back-nav.component';

@Component({
  selector: 'app-permission-add',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatProgressSpinnerModule,
    BreadcrumbComponent,
    PageBackNavComponent,
  ],
  templateUrl: './permission-add.component.html',
  styleUrl: './permission-add.component.scss',
})
export class PermissionAddComponent {
  private readonly permissionService = inject(PermissionService);
  private readonly notification = inject(NotificationService);
  private readonly router = inject(Router);

  readonly permissionStatuses = PERMISSION_STATUSES;
  readonly submitting = signal(false);
  readonly backendError = signal<string | null>(null);

  readonly breadcrumbs = [
    { label: 'Dashboard', link: '/dashboard' },
    { label: 'Permission Management', link: '/permissions' },
    { label: 'Add Permission' },
  ];

  readonly form = new FormGroup({
    module: new FormControl(createEmptyPermissionPayload().module, {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(100)],
    }),
    name: new FormControl(createEmptyPermissionPayload().name, {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(100)],
    }),
    permission_code: new FormControl(createEmptyPermissionPayload().permission_code, {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(100), permissionCodeValidator()],
    }),
    description: new FormControl(createEmptyPermissionPayload().description ?? '', {
      nonNullable: true,
      validators: [Validators.maxLength(500)],
    }),
    status: new FormControl<PermissionStatus>(createEmptyPermissionPayload().status ?? 'Active', {
      nonNullable: true,
      validators: [Validators.required],
    }),
  });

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

    this.submitting.set(true);

    const { module, name, permission_code, description, status } = this.form.getRawValue();

    this.permissionService
      .createPermission({
        module: module.trim(),
        name: name.trim(),
        permission_code: normalizePermissionCode(permission_code),
        description: description.trim() || null,
        status,
      })
      .subscribe({
        next: () => {
          this.notification.success('Permission created successfully');
          this.router.navigate(['/permissions']);
        },
        error: (err) => {
          const message = this.permissionService.extractErrorMessage(err, 'Failed to create permission');
          this.backendError.set(message);
          this.notification.error(message);
          this.submitting.set(false);
        },
      });
  }

  onCancel(): void {
    this.router.navigate(['/permissions']);
  }
}
