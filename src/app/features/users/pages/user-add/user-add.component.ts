import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { UserService } from '../../services/user.service';
import {
  createEmptyUserPayload,
  PASSWORD_POLICY,
  USER_STATUSES,
  USERNAME_PATTERN,
} from '../../models/user.model';
import { ActiveRoleOption, UserStatus } from '../../models/user.interface';
import { NotificationService } from '../../../../core/services/notification.service';
import { BreadcrumbComponent } from '../../../../shared/components/breadcrumb/breadcrumb.component';
import { PageBackNavComponent } from '../../../../shared/components/page-back-nav/page-back-nav.component';

type UserAddControlName = 'full_name' | 'username' | 'email' | 'mobile' | 'password' | 'role_id' | 'status';

@Component({
  selector: 'app-user-add',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatProgressSpinnerModule,
    BreadcrumbComponent,
    PageBackNavComponent,
  ],
  templateUrl: './user-add.component.html',
  styleUrl: './user-add.component.scss',
})
export class UserAddComponent implements OnInit {
  private readonly userService = inject(UserService);
  private readonly notification = inject(NotificationService);
  private readonly router = inject(Router);

  readonly userStatuses = USER_STATUSES;
  readonly passwordHint = PASSWORD_POLICY.hint;
  readonly submitting = signal(false);
  readonly loadingRoles = signal(true);
  readonly showPassword = signal(false);
  readonly backendError = signal<string | null>(null);
  readonly activeRoles = signal<ActiveRoleOption[]>([]);

  readonly breadcrumbs = [
    { label: 'Dashboard', link: '/dashboard' },
    { label: 'User Management', link: '/users' },
    { label: 'Add User' },
  ];

  readonly form = new FormGroup({
    full_name: new FormControl(createEmptyUserPayload().full_name, {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(150)],
    }),
    username: new FormControl(createEmptyUserPayload().username, {
      nonNullable: true,
      validators: [
        Validators.required,
        Validators.pattern(USERNAME_PATTERN),
      ],
    }),
    email: new FormControl(createEmptyUserPayload().email, {
      nonNullable: true,
      validators: [Validators.required, Validators.email, Validators.maxLength(255)],
    }),
    mobile: new FormControl('', {
      nonNullable: true,
      validators: [Validators.pattern(/^$|^[+0-9\s-]{10,16}$/)],
    }),
    password: new FormControl(createEmptyUserPayload().password, {
      nonNullable: true,
      validators: [
        Validators.required,
        Validators.minLength(PASSWORD_POLICY.minLength),
        Validators.maxLength(PASSWORD_POLICY.maxLength),
        Validators.pattern(PASSWORD_POLICY.pattern),
      ],
    }),
    role_id: new FormControl<number | ''>('', {
      validators: [Validators.required],
    }),
    status: new FormControl<UserStatus>(createEmptyUserPayload().status ?? 'Active', {
      nonNullable: true,
      validators: [Validators.required],
    }),
  });

  ngOnInit(): void {
    this.loadActiveRoles();
  }

  isInvalid(controlName: UserAddControlName): boolean {
    const control = this.form.controls[controlName];
    return control.invalid && (control.dirty || control.touched);
  }

  togglePasswordVisibility(): void {
    this.showPassword.update((visible) => !visible);
  }

  onSubmit(): void {
    this.backendError.set(null);

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const { full_name, username, email, mobile, password, role_id, status } = this.form.getRawValue();
    if (!role_id) {
      this.form.controls.role_id.markAsTouched();
      return;
    }

    this.submitting.set(true);

    this.userService
      .createUser({
        full_name: full_name.trim(),
        username: username.trim(),
        email: email.trim().toLowerCase(),
        mobile: mobile.trim() || null,
        password,
        role_id: Number(role_id),
        status,
      })
      .subscribe({
        next: () => {
          this.notification.success('User created successfully');
          this.router.navigate(['/users']);
        },
        error: (err) => {
          const message = this.userService.extractErrorMessage(err, 'Failed to create user');
          this.backendError.set(message);
          this.notification.error(message);
          this.submitting.set(false);
        },
      });
  }

  onCancel(): void {
    this.router.navigate(['/users']);
  }

  private loadActiveRoles(): void {
    this.userService.getActiveRoles().subscribe({
      next: (res) => {
        this.activeRoles.set(res.roles.filter((role) => role.role_code !== 'ADMIN'));
        this.loadingRoles.set(false);
      },
      error: (err) => {
        this.loadingRoles.set(false);
        this.notification.error(this.userService.extractErrorMessage(err, 'Failed to load roles'));
      },
    });
  }
}
