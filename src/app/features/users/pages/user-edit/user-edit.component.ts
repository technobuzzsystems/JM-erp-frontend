import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { UserService } from '../../services/user.service';
import {
  PASSWORD_POLICY,
  PROTECTED_USERNAMES,
  USER_STATUSES,
  USERNAME_PATTERN,
} from '../../models/user.model';
import { ActiveRoleOption, UserStatus } from '../../models/user.interface';
import { NotificationService } from '../../../../core/services/notification.service';
import { DialogService } from '../../../../core/services/dialog.service';
import { BreadcrumbComponent } from '../../../../shared/components/breadcrumb/breadcrumb.component';
import { PageBackNavComponent } from '../../../../shared/components/page-back-nav/page-back-nav.component';
import { ConfirmDialogData } from '../../../../shared/components/confirm-dialog/confirm-dialog.component';

type UserEditControlName =
  | 'full_name'
  | 'username'
  | 'email'
  | 'mobile'
  | 'new_password'
  | 'role_id'
  | 'status';

@Component({
  selector: 'app-user-edit',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatProgressSpinnerModule,
    BreadcrumbComponent,
    PageBackNavComponent,
  ],
  templateUrl: './user-edit.component.html',
  styleUrl: './user-edit.component.scss',
})
export class UserEditComponent implements OnInit {
  private readonly userService = inject(UserService);
  private readonly notification = inject(NotificationService);
  private readonly dialogs = inject(DialogService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly userStatuses = USER_STATUSES;
  readonly passwordHint = PASSWORD_POLICY.hint;
  readonly loading = signal(true);
  readonly submitting = signal(false);
  readonly resettingPassword = signal(false);
  readonly backendError = signal<string | null>(null);
  readonly userId = signal<number | null>(null);
  readonly userCode = signal('');
  readonly isProtectedAdmin = signal(false);
  readonly roleOptions = signal<ActiveRoleOption[]>([]);
  readonly showPassword = signal(false);

  readonly breadcrumbs = [
    { label: 'Dashboard', link: '/dashboard' },
    { label: 'User Management', link: '/users' },
    { label: 'Edit User' },
  ];

  readonly form = new FormGroup({
    full_name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(150)],
    }),
    username: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(USERNAME_PATTERN)],
    }),
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email, Validators.maxLength(255)],
    }),
    mobile: new FormControl('', { nonNullable: true }),
    new_password: new FormControl('', { nonNullable: true }),
    role_id: new FormControl<number | ''>('', {
      validators: [Validators.required],
    }),
    status: new FormControl<UserStatus>('Active', {
      nonNullable: true,
      validators: [Validators.required],
    }),
  });

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (!id) {
      this.notification.error('Invalid user ID');
      this.router.navigate(['/users']);
      return;
    }

    this.userId.set(id);
    this.loadUser(id);
  }

  isInvalid(controlName: UserEditControlName): boolean {
    const control = this.form.controls[controlName];
    return control.invalid && (control.dirty || control.touched);
  }

  togglePasswordVisibility(): void {
    this.showPassword.update((visible) => !visible);
  }

  onSubmit(): void {
    this.backendError.set(null);
    this.clearPasswordValidatorsIfEmpty();

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const id = this.userId();
    if (!id) return;

    this.openConfirm({
      title: 'Save Changes',
      message: 'Are you sure you want to update this user?',
      confirmText: 'Save',
      tone: 'primary',
    }).subscribe((confirmed) => {
      if (!confirmed) return;
      this.saveUser(id);
    });
  }

  onResetPassword(): void {
    this.backendError.set(null);
    const password = this.form.controls.new_password.value.trim();

    if (!password) {
      this.form.controls.new_password.markAsTouched();
      this.notification.error('Enter a new password before resetting');
      return;
    }

    this.applyPasswordValidators();
    if (this.form.controls.new_password.invalid) {
      this.form.controls.new_password.markAsTouched();
      return;
    }

    const id = this.userId();
    if (!id) return;

    this.openConfirm({
      title: 'Reset Password',
      message: 'This will reset the user password and invalidate active sessions. Continue?',
      confirmText: 'Reset Password',
      tone: 'danger',
    }).subscribe((confirmed) => {
      if (!confirmed) return;

      this.resettingPassword.set(true);
      this.userService.resetPassword(id, { new_password: password }).subscribe({
        next: () => {
          this.notification.success('Password reset successfully');
          this.form.controls.new_password.reset('');
          this.resettingPassword.set(false);
        },
        error: (err) => {
          const message = this.userService.extractErrorMessage(err, 'Failed to reset password');
          this.backendError.set(message);
          this.notification.error(message);
          this.resettingPassword.set(false);
        },
      });
    });
  }

  onCancel(): void {
    this.router.navigate(['/users']);
  }

  private loadUser(id: number): void {
    this.userService.getUserById(id).subscribe({
      next: (user) => {
        this.userCode.set(user.user_code);
        this.isProtectedAdmin.set(PROTECTED_USERNAMES.includes(user.username.toLowerCase()));

        this.form.patchValue({
          full_name: user.full_name,
          username: user.username,
          email: user.email,
          mobile: user.mobile || '',
          role_id: user.role_id,
          status: user.status,
        });

        if (this.isProtectedAdmin()) {
          this.form.controls.status.disable();
        }

        this.loadRoleOptions(user.role_id, user.role, user.role_code ?? undefined);
      },
      error: (err) => {
        this.notification.error(this.userService.extractErrorMessage(err, 'Failed to load user'));
        this.router.navigate(['/users']);
      },
    });
  }

  private loadRoleOptions(currentRoleId: number, currentRoleName: string, currentRoleCode?: string): void {
    this.userService.getActiveRoles().subscribe({
      next: (res) => {
        const roles = res.roles.filter((role) => role.role_code !== 'ADMIN' || role.id === currentRoleId);
        const hasCurrent = roles.some((role) => role.id === currentRoleId);

        if (!hasCurrent && currentRoleId) {
          roles.unshift({
            id: currentRoleId,
            name: currentRoleName,
            role_code: currentRoleCode || 'CURRENT',
            status: 'Inactive',
          });
        }

        this.roleOptions.set(roles);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.notification.error(this.userService.extractErrorMessage(err, 'Failed to load roles'));
      },
    });
  }

  private saveUser(id: number): void {
    this.submitting.set(true);

    const { full_name, username, email, mobile, new_password, role_id, status } = this.form.getRawValue();
    if (!role_id) {
      this.form.controls.role_id.markAsTouched();
      this.submitting.set(false);
      return;
    }

    const payload: Record<string, unknown> = {
      full_name: full_name.trim(),
      username: username.trim(),
      email: email.trim().toLowerCase(),
      mobile: mobile.trim(),
      role_id: Number(role_id),
      status,
    };

    if (new_password.trim()) {
      payload['password'] = new_password;
    }

    this.userService.updateUser(id, payload).subscribe({
      next: () => {
        this.notification.success('User updated successfully');
        this.router.navigate(['/users']);
      },
      error: (err) => {
        const message = this.userService.extractErrorMessage(err, 'Failed to update user');
        this.backendError.set(message);
        this.notification.error(message);
        this.submitting.set(false);
      },
    });
  }

  private clearPasswordValidatorsIfEmpty(): void {
    const control = this.form.controls.new_password;
    if (!control.value.trim()) {
      control.clearValidators();
      control.updateValueAndValidity({ emitEvent: false });
    } else {
      this.applyPasswordValidators();
    }
  }

  private applyPasswordValidators(): void {
    const control = this.form.controls.new_password;
    control.setValidators([
      Validators.minLength(PASSWORD_POLICY.minLength),
      Validators.maxLength(PASSWORD_POLICY.maxLength),
      Validators.pattern(PASSWORD_POLICY.pattern),
    ]);
    control.updateValueAndValidity({ emitEvent: false });
  }

  private openConfirm(data: ConfirmDialogData) {
    return this.dialogs.confirm(data);
  }
}
