import { Injectable, inject, signal } from '@angular/core';
import { ApiService } from './api.service';

export interface AdminNotification {
  id: number;
  title: string;
  message: string;
  type: string;
  link_type: string | null;
  link_id: number | null;
  is_read: boolean;
  created_at: string;
}

export interface AdminNotificationResponse {
  notifications: AdminNotification[];
  total: number;
  unreadCount: number;
}

@Injectable({ providedIn: 'root' })
export class AdminNotificationService {
  private readonly api = inject(ApiService);
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private ignoreUnreadUntil = 0;

  readonly notifications = signal<AdminNotification[]>([]);
  readonly unreadCount = signal(0);
  readonly loading = signal(false);

  load(): void {
    this.api.get<AdminNotificationResponse>('admin-notifications?limit=50').subscribe({
      next: (res) => {
        const list = res.notifications || [];
        const unreadFromList = list.filter((n) => !n.is_read).length;
        const unread = Number(res.unreadCount) || unreadFromList;

        if (Date.now() < this.ignoreUnreadUntil) {
          this.notifications.set(list.map((n) => ({ ...n, is_read: true })));
          this.unreadCount.set(0);
          this.loading.set(false);
          return;
        }

        this.notifications.set(list);
        this.unreadCount.set(unread);
        this.loading.set(false);
      },
      error: (err) => {
        console.error('Failed to load admin notifications', err);
        this.loading.set(false);
      },
    });
  }

  startPolling(): void {
    this.load();
    if (this.pollTimer) return;
    this.pollTimer = setInterval(() => this.load(), 15000);
  }

  stopPolling(): void {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
  }

  markAsRead(id: number): void {
    const current = this.notifications().find(n => n.id === id);
    if (!current || current.is_read) return;

    this.notifications.update(list => list.map(n => n.id === id ? { ...n, is_read: true } : n));
    this.unreadCount.update(c => Math.max(0, c - 1));

    this.api.put(`admin-notifications/${id}/read`, {}).subscribe({
      error: () => this.load(),
    });
  }

  markAllAsRead(): void {
    if (this.unreadCount() === 0 && this.notifications().every((n) => n.is_read)) return;

    this.ignoreUnreadUntil = Date.now() + 4000;
    this.notifications.update(list => list.map(n => ({ ...n, is_read: true })));
    this.unreadCount.set(0);

    this.api.put('admin-notifications/mark-all-read', {}).subscribe({
      error: () => this.load(),
    });
  }
}
