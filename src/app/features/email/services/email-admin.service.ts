import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';

export interface EmailSettings {
  id: number;
  reminders_enabled: boolean;
  reminder_days: number[];
  overdue_block_enabled: boolean;
  overdue_block_days: number;
  dispatch_subject: string;
  reminder_subject: string;
  company_logo_url: string | null;
  company_signature: string | null;
  bank_details: string | null;
  contact_phone: string | null;
  contact_email: string | null;
  contact_address: string | null;
  contact_website: string | null;
  dispatch_template: string | null;
  reminder_template: string | null;
  updated_by: number | null;
  updated_at?: string;
  created_at?: string;
}

export interface EmailLogItem {
  id: number;
  customer_id: number | null;
  job_card_id: number | null;
  invoice_id: number | null;
  email_type: string;
  recipient_email: string;
  subject: string;
  body_html?: string | null;
  sent_at: string | null;
  delivery_status: 'Pending' | 'Sent' | 'Failed';
  error_message: string | null;
  retry_count: number;
  reminder_day: number | null;
  metadata?: Record<string, unknown> | null;
  created_at: string;
  customer?: { id: number; name?: string; company_name?: string; email?: string } | null;
  jobCard?: { id: number; job_number: string } | null;
  invoice?: { id: number; invoice_number: string; status?: string } | null;
}

export interface EmailHistoryResponse {
  total: number;
  page: number;
  limit: number;
  emails: EmailLogItem[];
}

@Injectable({ providedIn: 'root' })
export class EmailAdminService {
  private readonly api = inject(ApiService);

  getSettings(): Observable<EmailSettings> {
    return this.api.get<EmailSettings>('email/settings');
  }

  updateSettings(payload: Partial<EmailSettings>): Observable<EmailSettings> {
    return this.api.put<EmailSettings>('email/settings', payload);
  }

  verifySmtp(): Observable<{ ok: boolean; error?: string }> {
    return this.api.get<{ ok: boolean; error?: string }>('email/smtp/verify');
  }

  runReminders(): Observable<{ processed: number; sent: number; skipped: number; disabled?: boolean }> {
    return this.api.post('email/reminders/run', {});
  }

  sendManualReminder(payload: {
    invoice_number?: string;
    job_number?: string;
    customer_id?: number;
  }): Observable<{
    success: boolean;
    sent?: number;
    total?: number;
    skipped?: boolean;
    reason?: string;
    error?: string;
  }> {
    return this.api.post('email/reminders/manual', payload);
  }

  getHistory(params?: Record<string, string | number | undefined>): Observable<EmailHistoryResponse> {
    return this.api.get<EmailHistoryResponse>('email/history', params);
  }

  getHistoryById(id: number): Observable<EmailLogItem> {
    return this.api.get<EmailLogItem>(`email/history/${id}`);
  }

  resend(id: number): Observable<{ success: boolean; error?: string; email: EmailLogItem }> {
    return this.api.post(`email/history/${id}/resend`, {});
  }

  extractErrorMessage(err: unknown, fallback = 'Request failed'): string {
    const anyErr = err as { error?: { error?: string; message?: string }; message?: string };
    return anyErr?.error?.error || anyErr?.error?.message || anyErr?.message || fallback;
  }
}
