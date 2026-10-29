import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { EmailAdminService, EmailSettings } from '../../services/email-admin.service';
import { NotificationService } from '../../../../core/services/notification.service';

@Component({
  selector: 'app-email-settings',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="space-y-6">
      <div class="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <h2 class="text-xl font-bold text-gray-900">Email Settings</h2>
          <p class="text-xs text-gray-500 mt-1">Configure Hostinger SMTP notifications, reminders, and branding.</p>
        </div>
        <div class="flex flex-wrap gap-2">
          <a routerLink="/email-history"
             class="px-4 py-2.5 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-all">
            Email History
          </a>
          <button type="button" (click)="verifySmtp()" [disabled]="verifying()"
                  class="px-4 py-2.5 rounded-xl border border-emerald-200 bg-emerald-50 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 transition-all disabled:opacity-50">
            {{ verifying() ? 'Testing…' : 'Test SMTP' }}
          </button>
          <button type="button" (click)="runRemindersNow()" [disabled]="runningReminders()"
                  class="px-4 py-2.5 rounded-xl border border-amber-200 bg-amber-50 text-xs font-semibold text-amber-700 hover:bg-amber-100 transition-all disabled:opacity-50">
            {{ runningReminders() ? 'Running…' : 'Run Reminders Now' }}
          </button>
        </div>
      </div>

      <div *ngIf="loading()" class="p-8 rounded-2xl bg-white border border-gray-200 text-center text-sm text-gray-500">
        Loading settings…
      </div>

      <form *ngIf="!loading() && form" (ngSubmit)="save()" class="space-y-6">
        <section class="p-6 rounded-2xl bg-white border border-gray-200 shadow-sm space-y-4">
          <h3 class="text-sm font-bold text-gray-900 uppercase tracking-wide">Payment Reminders</h3>
          <label class="flex items-center gap-3 cursor-pointer">
            <input type="checkbox" [(ngModel)]="form.reminders_enabled" name="reminders_enabled"
                   class="w-4 h-4 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500" />
            <span class="text-sm text-gray-700">Enable automatic payment reminder emails</span>
          </label>
          <div>
            <label class="block text-xs font-semibold text-gray-500 mb-1.5">Reminder intervals (days after dispatch, comma-separated)</label>
            <input type="text" [(ngModel)]="reminderDaysInput" name="reminder_days"
                   class="w-full max-w-md px-4 py-3 rounded-xl bg-white border border-gray-200 text-sm outline-none focus:border-emerald-500"
                   placeholder="7, 15, 30" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-gray-500 mb-1.5">Reminder subject</label>
            <input type="text" [(ngModel)]="form.reminder_subject" name="reminder_subject"
                   class="w-full px-4 py-3 rounded-xl bg-white border border-gray-200 text-sm outline-none focus:border-emerald-500"
                   [placeholder]="reminderSubjectPlaceholder" />
            <p class="mt-1 text-[11px] text-gray-400">{{ reminderSubjectHelp }}</p>
          </div>
          <p class="text-xs text-gray-500">
            To send a reminder immediately, open the customer profile and use <strong>Send Payment Reminder</strong>.
          </p>
        </section>

        <section class="p-6 rounded-2xl bg-white border border-rose-200 shadow-sm space-y-4">
          <h3 class="text-sm font-bold text-gray-900 uppercase tracking-wide">Overdue Customer Block</h3>
          <label class="flex items-center gap-3 cursor-pointer">
            <input type="checkbox" [(ngModel)]="form.overdue_block_enabled" name="overdue_block_enabled"
                   class="w-4 h-4 rounded border-gray-300 text-rose-600 focus:ring-rose-500" />
            <span class="text-sm text-gray-700">Auto-block customers with unpaid invoices after the overdue days</span>
          </label>
          <div>
            <label class="block text-xs font-semibold text-gray-500 mb-1.5">Block after (days from invoice date)</label>
            <input type="number" min="1" max="3650" [(ngModel)]="form.overdue_block_days" name="overdue_block_days"
                   class="w-full max-w-xs px-4 py-3 rounded-xl bg-white border border-gray-200 text-sm outline-none focus:border-emerald-500"
                   placeholder="30" />
            <p class="mt-1 text-[11px] text-gray-400">
              Default 30. Only Admin can unblock a blocked customer from the customer profile.
            </p>
          </div>
        </section>

        <section class="p-6 rounded-2xl bg-white border border-gray-200 shadow-sm space-y-4">
          <h3 class="text-sm font-bold text-gray-900 uppercase tracking-wide">Dispatch Email</h3>
          <div>
            <label class="block text-xs font-semibold text-gray-500 mb-1.5">Dispatch subject</label>
            <input type="text" [(ngModel)]="form.dispatch_subject" name="dispatch_subject"
                   class="w-full px-4 py-3 rounded-xl bg-white border border-gray-200 text-sm outline-none focus:border-emerald-500" />
          </div>
        </section>

        <section class="p-6 rounded-2xl bg-white border border-gray-200 shadow-sm space-y-4">
          <h3 class="text-sm font-bold text-gray-900 uppercase tracking-wide">Company Branding &amp; Contact</h3>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label class="block text-xs font-semibold text-gray-500 mb-1.5">Logo URL (optional — leave blank to use embedded logo)</label>
              <input type="text" [(ngModel)]="form.company_logo_url" name="company_logo_url"
                     class="w-full px-4 py-3 rounded-xl bg-white border border-gray-200 text-sm outline-none focus:border-emerald-500" />
            </div>
            <div>
              <label class="block text-xs font-semibold text-gray-500 mb-1.5">Contact email</label>
              <input type="email" [(ngModel)]="form.contact_email" name="contact_email"
                     class="w-full px-4 py-3 rounded-xl bg-white border border-gray-200 text-sm outline-none focus:border-emerald-500" />
            </div>
            <div>
              <label class="block text-xs font-semibold text-gray-500 mb-1.5">Contact phone</label>
              <input type="text" [(ngModel)]="form.contact_phone" name="contact_phone"
                     class="w-full px-4 py-3 rounded-xl bg-white border border-gray-200 text-sm outline-none focus:border-emerald-500" />
            </div>
            <div>
              <label class="block text-xs font-semibold text-gray-500 mb-1.5">Website</label>
              <input type="text" [(ngModel)]="form.contact_website" name="contact_website"
                     class="w-full px-4 py-3 rounded-xl bg-white border border-gray-200 text-sm outline-none focus:border-emerald-500" />
            </div>
          </div>
          <div>
            <label class="block text-xs font-semibold text-gray-500 mb-1.5">Company address</label>
            <textarea [(ngModel)]="form.contact_address" name="contact_address" rows="2"
                      class="w-full px-4 py-3 rounded-xl bg-white border border-gray-200 text-sm outline-none focus:border-emerald-500"></textarea>
          </div>
          <div>
            <label class="block text-xs font-semibold text-gray-500 mb-1.5">Email signature</label>
            <textarea [(ngModel)]="form.company_signature" name="company_signature" rows="3"
                      class="w-full px-4 py-3 rounded-xl bg-white border border-gray-200 text-sm outline-none focus:border-emerald-500"></textarea>
          </div>
          <div>
            <label class="block text-xs font-semibold text-gray-500 mb-1.5">Company bank details</label>
            <textarea [(ngModel)]="form.bank_details" name="bank_details" rows="4"
                      class="w-full px-4 py-3 rounded-xl bg-white border border-gray-200 text-sm outline-none focus:border-emerald-500"
                      placeholder="Bank Name / Account No / IFSC / Branch"></textarea>
          </div>
        </section>

        <section class="p-6 rounded-2xl bg-white border border-gray-200 shadow-sm space-y-4">
          <h3 class="text-sm font-bold text-gray-900 uppercase tracking-wide">Custom HTML Templates (Optional)</h3>
          <p class="text-xs text-gray-500">Leave blank to use the built-in professional templates.</p>
          <div>
            <label class="block text-xs font-semibold text-gray-500 mb-1.5">Dispatch template override</label>
            <textarea [(ngModel)]="form.dispatch_template" name="dispatch_template" rows="5"
                      class="w-full px-4 py-3 rounded-xl bg-white border border-gray-200 text-xs font-mono outline-none focus:border-emerald-500"></textarea>
          </div>
          <div>
            <label class="block text-xs font-semibold text-gray-500 mb-1.5">Reminder template override</label>
            <textarea [(ngModel)]="form.reminder_template" name="reminder_template" rows="5"
                      class="w-full px-4 py-3 rounded-xl bg-white border border-gray-200 text-xs font-mono outline-none focus:border-emerald-500"></textarea>
          </div>
        </section>

        <div class="flex justify-end">
          <button type="submit" [disabled]="saving()"
                  class="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-bold text-xs text-white shadow-lg shadow-emerald-950/20 transition-all disabled:opacity-50">
            {{ saving() ? 'Saving…' : 'Save Settings' }}
          </button>
        </div>
      </form>
    </div>
  `,
})
export class EmailSettingsComponent implements OnInit {
  private readonly emailService = inject(EmailAdminService);
  private readonly notification = inject(NotificationService);

  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly verifying = signal(false);
  readonly runningReminders = signal(false);

  form: EmailSettings | null = null;
  reminderDaysInput = '7, 15, 30';
  readonly reminderSubjectPlaceholder = 'Payment Reminder | Invoice {{invoice_number}}';
  readonly reminderSubjectHelp = 'Placeholders: {{invoice_number}}, {{customer_name}}, {{outstanding_amount}}';

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.emailService.getSettings().subscribe({
      next: (settings) => {
        this.form = { ...settings };
        this.reminderDaysInput = (settings.reminder_days || [7, 15, 30]).join(', ');
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.notification.error(this.emailService.extractErrorMessage(err, 'Failed to load email settings'));
      },
    });
  }

  save(): void {
    if (!this.form) return;
    this.saving.set(true);

    const reminder_days = this.reminderDaysInput
      .split(',')
      .map((v) => parseInt(v.trim(), 10))
      .filter((n) => !Number.isNaN(n) && n > 0);

    this.emailService.updateSettings({
      ...this.form,
      reminder_days: reminder_days.length ? reminder_days : [7, 15, 30],
      company_logo_url: this.form.company_logo_url || null,
    }).subscribe({
      next: (settings) => {
        this.form = { ...settings };
        this.reminderDaysInput = settings.reminder_days.join(', ');
        this.saving.set(false);
        this.notification.success('Email settings saved');
      },
      error: (err) => {
        this.saving.set(false);
        this.notification.error(this.emailService.extractErrorMessage(err, 'Failed to save settings'));
      },
    });
  }

  verifySmtp(): void {
    this.verifying.set(true);
    this.emailService.verifySmtp().subscribe({
      next: (res) => {
        this.verifying.set(false);
        if (res.ok) {
          this.notification.success('SMTP connection successful');
        } else {
          this.notification.error(res.error || 'SMTP verification failed');
        }
      },
      error: (err) => {
        this.verifying.set(false);
        this.notification.error(this.emailService.extractErrorMessage(err, 'SMTP verification failed'));
      },
    });
  }

  runRemindersNow(): void {
    this.runningReminders.set(true);
    this.emailService.runReminders().subscribe({
      next: (res) => {
        this.runningReminders.set(false);
        if (res.disabled) {
          this.notification.error('Reminders are disabled in settings');
          return;
        }
        this.notification.success(`Reminders: sent ${res.sent}, skipped ${res.skipped}`);
      },
      error: (err) => {
        this.runningReminders.set(false);
        this.notification.error(this.emailService.extractErrorMessage(err, 'Failed to run reminders'));
      },
    });
  }
}
