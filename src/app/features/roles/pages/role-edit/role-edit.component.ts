import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { RoleService } from '../../services/role.service';
import { ROLE_STATUSES } from '../../models/role.model';
import { RoleStatus } from '../../models/role.interface';
import { NotificationService } from '../../../../core/services/notification.service';
import { AuthService } from '../../../../core/services/auth.service';
import { DialogService } from '../../../../core/services/dialog.service';
import { BreadcrumbComponent } from '../../../../shared/components/breadcrumb/breadcrumb.component';
import { PageBackNavComponent } from '../../../../shared/components/page-back-nav/page-back-nav.component';
import { ConfirmDialogData } from '../../../../shared/components/confirm-dialog/confirm-dialog.component';

@Component({
  selector: 'app-role-edit',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatProgressSpinnerModule,
    BreadcrumbComponent,
    PageBackNavComponent,
  ],
  templateUrl: './role-edit.component.html',
  styleUrl: './role-edit.component.scss',
})
export class RoleEditComponent implements OnInit {
  private readonly roleService = inject(RoleService);
  private readonly auth = inject(AuthService);
  private readonly notification = inject(NotificationService);
  private readonly dialogs = inject(DialogService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly roleStatuses = ROLE_STATUSES;
  readonly loading = signal(true);
  readonly submitting = signal(false);
  readonly backendError = signal<string | null>(null);
  readonly roleId = signal<number | null>(null);
  readonly isSystemRole = signal(false);

  readonly breadcrumbs = [
    { label: 'Dashboard', link: '/dashboard' },
    { label: 'Role Management', link: '/roles' },
    { label: 'Edit Role' },
  ];

  readonly form = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(100)],
    }),
    description: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(500)],
    }),
    status: new FormControl<RoleStatus>('Active', {
      nonNullable: true,
      validators: [Validators.required],
    }),
  });

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (!id) {
      this.notification.error('Invalid role ID');
      this.router.navigate(['/roles']);
      return;
    }

    this.roleId.set(id);
    this.loadRole(id);
  }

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

    const id = this.roleId();
    if (!id) return;

    this.openConfirm({
      title: 'Save Changes',
      message: 'Are you sure you want to update this role?',
      confirmText: 'Save',
      tone: 'primary',
    }).subscribe((confirmed) => {
      if (!confirmed) return;
      this.saveRole(id);
    });
  }

  onCancel(): void {
    this.router.navigate(['/roles']);
  }

  managePermissions(): void {
    const id = this.roleId();
    if (id) {
      this.router.navigate(['/roles', id, 'permissions']);
    }
  }

  canManagePermissions(): boolean {
    return this.auth.hasPermission('roles.manage_permissions');
  }

  private loadRole(id: number): void {
    this.roleService.getRoleById(id).subscribe({
      next: (role) => {
        this.isSystemRole.set(role.is_system_role);
        this.form.patchValue({
          name: role.name,
          description: role.description ?? '',
          status: role.status,
        });
        this.loading.set(false);
      },
      error: (err) => {
        this.notification.error(this.roleService.extractErrorMessage(err, 'Failed to load role'));
        this.router.navigate(['/roles']);
      },
    });
  }

  private saveRole(id: number): void {
    this.submitting.set(true);
    const { name, description, status } = this.form.getRawValue();

    this.roleService
      .updateRole(id, {
        name: name.trim(),
        description: description.trim() || null,
        status,
      })
      .subscribe({
        next: () => {
          this.notification.success('Role updated successfully');
          this.router.navigate(['/roles']);
        },
        error: (err) => {
          const message = this.roleService.extractErrorMessage(err, 'Failed to update role');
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
