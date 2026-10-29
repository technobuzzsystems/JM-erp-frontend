import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { RoleService } from '../../services/role.service';
import { createEmptyRolePayload, ROLE_STATUSES } from '../../models/role.model';
import { RoleStatus } from '../../models/role.interface';
import { NotificationService } from '../../../../core/services/notification.service';
import { BreadcrumbComponent } from '../../../../shared/components/breadcrumb/breadcrumb.component';
import { PageBackNavComponent } from '../../../../shared/components/page-back-nav/page-back-nav.component';

@Component({
  selector: 'app-role-add',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatProgressSpinnerModule,
    BreadcrumbComponent,
    PageBackNavComponent,
  ],
  templateUrl: './role-add.component.html',
  styleUrl: './role-add.component.scss',
})
export class RoleAddComponent {
  private readonly roleService = inject(RoleService);
  private readonly notification = inject(NotificationService);
  private readonly router = inject(Router);

  readonly roleStatuses = ROLE_STATUSES;
  readonly submitting = signal(false);
  readonly backendError = signal<string | null>(null);

  readonly breadcrumbs = [
    { label: 'Dashboard', link: '/dashboard' },
    { label: 'Role Management', link: '/roles' },
    { label: 'Add Role' },
  ];

  readonly form = new FormGroup({
    name: new FormControl(createEmptyRolePayload().name, {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(100)],
    }),
    description: new FormControl(createEmptyRolePayload().description ?? '', {
      nonNullable: true,
      validators: [Validators.maxLength(500)],
    }),
    status: new FormControl<RoleStatus>(createEmptyRolePayload().status ?? 'Active', {
      nonNullable: true,
      validators: [Validators.required],
    }),
  });

  isInvalid(controlName: 'name' | 'description' | 'status'): boolean {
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

    const { name, description, status } = this.form.getRawValue();

    this.roleService
      .createRole({
        name: name.trim(),
        description: description.trim() || null,
        status,
      })
      .subscribe({
        next: () => {
          this.notification.success('Role created successfully');
          this.router.navigate(['/roles']);
        },
        error: (err) => {
          const message = this.roleService.extractErrorMessage(err, 'Failed to create role');
          this.backendError.set(message);
          this.notification.error(message);
          this.submitting.set(false);
        },
      });
  }

  onCancel(): void {
    this.router.navigate(['/roles']);
  }
}
