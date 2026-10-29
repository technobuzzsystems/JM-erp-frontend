import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { UserService } from '../../services/user.service';
import { User } from '../../models/user.interface';
import { displayUserRole, userStatusClass } from '../../models/user.model';
import { NotificationService } from '../../../../core/services/notification.service';
import { BreadcrumbComponent } from '../../../../shared/components/breadcrumb/breadcrumb.component';
import { PageBackNavComponent } from '../../../../shared/components/page-back-nav/page-back-nav.component';

@Component({
  selector: 'app-user-view',
  standalone: true,
  imports: [CommonModule, RouterLink, BreadcrumbComponent, PageBackNavComponent],
  templateUrl: './user-view.component.html',
  styleUrl: './user-view.component.scss',
})
export class UserViewComponent implements OnInit {
  private readonly userService = inject(UserService);
  private readonly notification = inject(NotificationService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly userStatusClass = userStatusClass;
  readonly displayUserRole = displayUserRole;
  readonly loading = signal(true);
  readonly user = signal<User | null>(null);

  readonly breadcrumbs = [
    { label: 'Dashboard', link: '/dashboard' },
    { label: 'User Management', link: '/users' },
    { label: 'View User' },
  ];

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (!id) {
      this.notification.error('Invalid user ID');
      this.router.navigate(['/users']);
      return;
    }

    this.userService.getUserById(id).subscribe({
      next: (loadedUser) => {
        this.user.set(loadedUser);
        this.loading.set(false);
      },
      error: (err) => {
        this.notification.error(this.userService.extractErrorMessage(err, 'Failed to load user'));
        this.router.navigate(['/users']);
      },
    });
  }
}
