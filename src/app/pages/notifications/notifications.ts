import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { AdminNotificationService, AdminNotification } from '../../core/services/admin-notification.service';
import { AuthService } from '../../core/services/auth.service';
import { isAdminRole } from '../../core/constants/role.constants';
import { presentAlertNotification, relativeTimeLabel } from '../../core/utils/alert-notification';
import { CustomerPrivacyService } from '../../core/services/customer-privacy.service';

@Component({
  selector: 'app-notifications',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="max-w-3xl mx-auto space-y-5">
      <div class="flex items-center justify-between gap-3">
        <div>
          <h1 class="text-2xl font-bold tracking-tight text-gray-900">Notifications</h1>
          <p class="text-sm text-gray-500 mt-1">Important alerts that need attention or confirm a status change.</p>
        </div>
        @if (unreadCount() > 0) {
          <button type="button"
                  (click)="adminNotifications.markAllAsRead()"
                  class="px-3 py-2 rounded-xl text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100">
            Mark all as read
          </button>
        }
      </div>

      <div class="bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden">
        @if (adminNotifications.loading() && !notifications().length) {
          <div class="px-5 py-12 text-center text-sm text-gray-500">Loading notifications…</div>
        } @else if (!notifications().length) {
          <div class="px-5 py-16 text-center text-gray-400">
            <span class="material-symbols-outlined text-4xl mb-2 text-gray-300">notifications_off</span>
            <p class="text-sm font-medium text-gray-500">No alerts yet</p>
          </div>
        } @else {
          @for (n of notifications(); track n.id) {
            <button type="button"
                    (click)="openNotification(n)"
                    class="w-full text-left px-5 py-3.5 border-b border-gray-50 last:border-b-0 hover:bg-gray-50 transition-colors flex gap-3"
                    [class.bg-emerald-50/40]="!n.is_read">
              <span class="text-lg leading-none mt-0.5 shrink-0">{{ present(n).icon }}</span>
              <div class="min-w-0 flex-1">
                <div class="flex items-start justify-between gap-2">
                  <p class="text-sm font-bold text-gray-900">{{ present(n).title }}</p>
                  @if (!n.is_read) {
                    <span class="mt-1.5 w-2 h-2 rounded-full bg-emerald-500 shrink-0"></span>
                  }
                </div>
                <p class="text-[13px] text-gray-600 mt-0.5">{{ present(n).message }}</p>
                <p class="text-[11px] text-gray-400 mt-1">{{ relativeTime(n.created_at) }}</p>
              </div>
            </button>
          }
        }
      </div>
    </div>
  `,
})
export class NotificationsPageComponent implements OnInit {
  readonly adminNotifications = inject(AdminNotificationService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly privacy = inject(CustomerPrivacyService);

  notifications = this.adminNotifications.notifications;
  unreadCount = this.adminNotifications.unreadCount;

  ngOnInit(): void {
    if (!isAdminRole(this.auth.currentUser())) {
      this.router.navigate(['/dashboard']);
      return;
    }
    this.adminNotifications.load();
  }

  present(notification: AdminNotification) {
    return presentAlertNotification(notification, (value) => this.privacy.label(value));
  }

  relativeTime(value?: string | null): string {
    return relativeTimeLabel(value);
  }

  openNotification(notification: AdminNotification): void {
    if (!notification.is_read) {
      this.adminNotifications.markAsRead(notification.id);
    }

    if (notification.link_type === 'job_card' && notification.link_id) {
      this.router.navigate(['/job-cards', notification.link_id]);
      return;
    }
    if (notification.link_type === 'customer' && notification.link_id) {
      this.router.navigate(['/customers', notification.link_id]);
      return;
    }
    if (notification.link_type === 'sheet_stock') {
      this.router.navigate(['/sheet-inventory']);
    }
  }
}
