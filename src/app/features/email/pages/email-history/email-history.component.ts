import { Component, OnInit, inject, signal, DestroyRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { debounceTime, distinctUntilChanged } from 'rxjs';
import { EmailAdminService, EmailLogItem } from '../../services/email-admin.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { AuthService } from '../../../../core/services/auth.service';
import { CustomerNamePipe } from '../../../../core/pipes/customer-name.pipe';

@Component({
  selector: 'app-email-history',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, MatPaginatorModule, CustomerNamePipe],
  template: `
    <div class="space-y-6">
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 class="text-xl font-bold text-gray-900">Email History</h2>
          <p class="text-xs text-gray-500 mt-1">Track dispatch, reminder, and other customer notification emails.</p>
        </div>
        <a *ngIf="canManageSettings()" routerLink="/email-settings"
           class="px-4 py-2.5 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-all self-start">
          Email Settings
        </a>
      </div>

      <div class="p-6 rounded-2xl bg-white border border-gray-200 shadow-sm space-y-4" [formGroup]="filters">
        <div class="grid grid-cols-1 md:grid-cols-4 gap-3">
          <input type="text" formControlName="search"
                 class="px-4 py-3 rounded-xl bg-white border border-gray-200 text-sm outline-none focus:border-emerald-500"
                 placeholder="Search recipient or subject…" />
          <select formControlName="email_type"
                  class="px-4 py-3 rounded-xl bg-white border border-gray-200 text-sm outline-none focus:border-emerald-500">
            <option value="">All types</option>
            <option *ngFor="let t of emailTypes" [value]="t">{{ t }}</option>
          </select>
          <select formControlName="delivery_status"
                  class="px-4 py-3 rounded-xl bg-white border border-gray-200 text-sm outline-none focus:border-emerald-500">
            <option value="">All statuses</option>
            <option value="Sent">Sent</option>
            <option value="Failed">Failed</option>
            <option value="Pending">Pending</option>
          </select>
          <button type="button" (click)="loadEmails()"
                  class="px-4 py-3 rounded-xl bg-gray-900 text-white text-xs font-semibold hover:bg-gray-800 transition-all">
            Refresh
          </button>
        </div>

        <div class="overflow-x-auto">
          <table class="w-full text-left text-xs border-collapse">
            <thead>
              <tr class="text-gray-500 border-b border-gray-200">
                <th class="py-3 px-3">Sent</th>
                <th class="py-3 px-3">Type</th>
                <th class="py-3 px-3">Customer</th>
                <th class="py-3 px-3">Job / Invoice</th>
                <th class="py-3 px-3">Recipient</th>
                <th class="py-3 px-3">Subject</th>
                <th class="py-3 px-3">Status</th>
                <th class="py-3 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let email of emails()" class="border-b border-gray-200 hover:bg-gray-50/50 transition-all align-top">
                <td class="py-4 px-3 text-gray-600 whitespace-nowrap">
                  {{ (email.sent_at || email.created_at) | date:'dd MMM yyyy, HH:mm' }}
                </td>
                <td class="py-4 px-3">
                  <span class="inline-flex px-2 py-1 rounded-lg bg-slate-100 text-slate-700 font-semibold">{{ email.email_type }}</span>
                  <div *ngIf="email.reminder_day" class="text-[10px] text-gray-400 mt-1">Day {{ email.reminder_day }}</div>
                </td>
                <td class="py-4 px-3 font-semibold text-gray-900">
                  {{ (email.customer?.company_name || email.customer?.name || '—') | customerName }}
                </td>
                <td class="py-4 px-3 text-gray-700">
                  <div>{{ email.jobCard?.job_number || '—' }}</div>
                  <div class="text-gray-400">{{ email.invoice?.invoice_number || '' }}</div>
                </td>
                <td class="py-4 px-3 text-emerald-700 font-mono">{{ email.recipient_email }}</td>
                <td class="py-4 px-3 text-gray-700 max-w-[220px]">
                  <div class="truncate" [title]="email.subject">{{ email.subject }}</div>
                  <div *ngIf="email.error_message" class="text-rose-500 mt-1 truncate" [title]="email.error_message">{{ email.error_message }}</div>
                </td>
                <td class="py-4 px-3">
                  <span class="inline-flex px-2 py-1 rounded-lg font-semibold"
                        [class.bg-emerald-50]="email.delivery_status === 'Sent'"
                        [class.text-emerald-700]="email.delivery_status === 'Sent'"
                        [class.bg-rose-50]="email.delivery_status === 'Failed'"
                        [class.text-rose-700]="email.delivery_status === 'Failed'"
                        [class.bg-amber-50]="email.delivery_status === 'Pending'"
                        [class.text-amber-700]="email.delivery_status === 'Pending'">
                    {{ email.delivery_status }}
                  </span>
                  <div class="text-[10px] text-gray-400 mt-1">Retries: {{ email.retry_count }}</div>
                </td>
                <td class="py-4 px-3 text-right">
                  <button *ngIf="canResend() && email.delivery_status === 'Failed'"
                          type="button"
                          (click)="resend(email)"
                          [disabled]="resendingId() === email.id"
                          class="px-3 py-1.5 bg-amber-500/10 hover:bg-amber-500 text-amber-600 hover:text-white rounded-lg font-semibold transition-all disabled:opacity-50">
                    {{ resendingId() === email.id ? 'Sending…' : 'Resend' }}
                  </button>
                </td>
              </tr>
              <tr *ngIf="!loading() && !emails().length">
                <td colspan="8" class="text-center py-8 text-gray-500">No emails found.</td>
              </tr>
              <tr *ngIf="loading()">
                <td colspan="8" class="text-center py-8 text-gray-500">Loading email history…</td>
              </tr>
            </tbody>
          </table>
        </div>

        <mat-paginator
          [length]="total()"
          [pageIndex]="pageIndex()"
          [pageSize]="pageSize()"
          [pageSizeOptions]="[10, 20, 50]"
          (page)="onPageChange($event)">
        </mat-paginator>
      </div>
    </div>
  `,
})
export class EmailHistoryComponent implements OnInit {
  private readonly emailService = inject(EmailAdminService);
  private readonly notification = inject(NotificationService);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);

  readonly emailTypes = [
    'Dispatch',
    'Reminder',
    'Invoice',
    'Quotation',
    'PurchaseOrder',
    'ProductionCompletion',
    'JobStatus',
    'Welcome',
    'PasswordReset',
    'CustomerRegistration',
    'Other',
  ];

  readonly emails = signal<EmailLogItem[]>([]);
  readonly loading = signal(false);
  readonly total = signal(0);
  readonly pageIndex = signal(0);
  readonly pageSize = signal(20);
  readonly resendingId = signal<number | null>(null);

  readonly filters = new FormGroup({
    search: new FormControl('', { nonNullable: true }),
    email_type: new FormControl('', { nonNullable: true }),
    delivery_status: new FormControl('', { nonNullable: true }),
  });

  ngOnInit(): void {
    this.filters.valueChanges
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.pageIndex.set(0);
        this.loadEmails();
      });

    this.loadEmails();
  }

  canManageSettings(): boolean {
    return this.auth.hasPermission('email.settings.manage');
  }

  canResend(): boolean {
    return this.auth.hasPermission('email.history.resend');
  }

  onPageChange(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
    this.loadEmails();
  }

  loadEmails(): void {
    this.loading.set(true);

    const params: Record<string, string | number> = {
      page: this.pageIndex() + 1,
      limit: this.pageSize(),
      sortBy: 'created_at',
      sortOrder: 'DESC',
    };

    const search = this.filters.controls.search.value.trim();
    const emailType = this.filters.controls.email_type.value;
    const deliveryStatus = this.filters.controls.delivery_status.value;

    if (search) params['search'] = search;
    if (emailType) params['email_type'] = emailType;
    if (deliveryStatus) params['delivery_status'] = deliveryStatus;

    this.emailService.getHistory(params).subscribe({
      next: (res) => {
        this.emails.set(res.emails);
        this.total.set(res.total);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.notification.error(this.emailService.extractErrorMessage(err, 'Failed to load email history'));
      },
    });
  }

  resend(email: EmailLogItem): void {
    this.resendingId.set(email.id);
    this.emailService.resend(email.id).subscribe({
      next: (res) => {
        this.resendingId.set(null);
        if (res.success) {
          this.notification.success('Email resent successfully');
        } else {
          this.notification.error(res.error || 'Resend failed');
        }
        this.loadEmails();
      },
      error: (err) => {
        this.resendingId.set(null);
        this.notification.error(this.emailService.extractErrorMessage(err, 'Failed to resend email'));
        this.loadEmails();
      },
    });
  }
}
