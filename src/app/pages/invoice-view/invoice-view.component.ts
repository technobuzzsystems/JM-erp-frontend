import { Component, OnInit, signal, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { ApiService } from '../../core/services/api.service';
import { NotificationService } from '../../core/services/notification.service';
import { InvoicePrintComponent } from '../../features/invoicing-workflow/components/invoice-print/invoice-print.component';
import { CustomerNamePipe } from '../../core/pipes/customer-name.pipe';

@Component({
  selector: 'app-invoice-view',
  standalone: true,
  imports: [CommonModule, InvoicePrintComponent, CustomerNamePipe],
  template: `
    <div class="iv-page">

      <!-- Top Action Bar -->
      <div class="iv-topbar no-print">
        <button type="button" (click)="goBack()" class="iv-back-btn">
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" d="M10.5 19.5 3 12m0 0 7.5-7.5M3 12h18" />
          </svg>
          Back
        </button>

        <div class="iv-topbar-center">
          @if (!loading() && invoice(); as inv) {
            <span class="iv-tag">Tax Invoice</span>
            <span class="iv-inv-num">{{ inv.invoice_number }}</span>
            @if (inv.customer?.company_name) {
              <span class="iv-sep">·</span>
              <span class="iv-customer">{{ inv.customer.company_name | customerName }}</span>
            }
          }
        </div>

        <div class="iv-topbar-right">
          @if (!loading() && !error() && invoice()) {
            <button type="button" (click)="print()" class="iv-print-btn">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" d="M6.72 13.829c-.24.03-.48.062-.72.096m.72-.096a42.415 42.415 0 0 1 10.56 0m-10.56 0L6.34 18m10.94-4.171c.24.03.48.062.72.096m-.72-.096L17.66 18m0 0 .229 2.523a1.125 1.125 0 0 1-1.12 1.227H7.231c-.662 0-1.18-.568-1.12-1.227L6.34 18m11.318 0h1.091A2.25 2.25 0 0 0 21 15.75V9.456c0-1.081-.768-2.015-1.837-2.175a48.055 48.055 0 0 0-1.913-.247M6.34 18H5.25A2.25 2.25 0 0 1 3 15.75V9.456c0-1.081.768-2.015 1.837-2.175a48.041 48.041 0 0 1 1.913-.247m10.5 0a48.536 48.536 0 0 0-10.5 0m10.5 0V3.375c0-.621-.504-1.125-1.125-1.125h-8.25c-.621 0-1.125.504-1.125 1.125v3.659M18 10.5h.008v.008H18V10.5Zm-3 0h.008v.008H15V10.5Z" />
              </svg>
              Print
            </button>
          }
        </div>
      </div>

      <!-- Body -->
      <div class="iv-body">

        @if (loading()) {
          <div class="iv-state">
            <div class="iv-spinner"></div>
            <span class="iv-state-label">Loading invoice…</span>
          </div>
        }

        @if (error()) {
          <div class="iv-state">
            <div class="iv-error-icon">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z" />
              </svg>
            </div>
            <span class="iv-state-label error">{{ error() }}</span>
            <button type="button" (click)="goBack()" class="iv-back-btn">Go Back</button>
          </div>
        }

        @if (!loading() && !error() && invoice(); as inv) {
          <div class="iv-doc-card">
            <app-invoice-print [invoice]="inv" [isDraft]="false" />
          </div>
        }

      </div>
    </div>
  `,
  styles: [`
    :host { display: block; }

    /* ── Outer page wrapper ─────────────────────── */
    .iv-page {
      height: calc(100vh - 96px);
      background: #f3f4f6;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }

    /* ── Top Action Bar ─────────────────────────── */
    .iv-topbar {
      z-index: 20;
      display: flex;
      align-items: center;
      gap: 12px;
      background: #ffffff;
      border-bottom: 1px solid #e5e7eb;
      padding: 12px 28px;
      flex-shrink: 0;
      box-shadow: 0 2px 8px rgba(0,0,0,0.10);
    }

    .iv-back-btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 13px;
      font-weight: 500;
      color: #6b7280;
      background: #f9fafb;
      border: 1px solid #e5e7eb;
      border-radius: 8px;
      padding: 7px 13px;
      cursor: pointer;
      transition: background 0.15s, color 0.15s, border-color 0.15s;
      white-space: nowrap;
      flex-shrink: 0;
    }
    .iv-back-btn:hover {
      background: #f3f4f6;
      color: #111827;
      border-color: #d1d5db;
    }
    .iv-back-btn svg {
      width: 14px;
      height: 14px;
    }

    /* Center identity */
    .iv-topbar-center {
      flex: 1;
      display: flex;
      align-items: center;
      gap: 8px;
      justify-content: center;
      min-width: 0;
      overflow: hidden;
    }
    .iv-tag {
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.07em;
      text-transform: uppercase;
      color: #065f46;
      background: #d1fae5;
      border: 1px solid #a7f3d0;
      border-radius: 5px;
      padding: 2px 8px;
      flex-shrink: 0;
    }
    .iv-inv-num {
      font-size: 14px;
      font-weight: 700;
      color: #111827;
      letter-spacing: 0.02em;
      flex-shrink: 0;
    }
    .iv-sep {
      color: #d1d5db;
      font-size: 14px;
      flex-shrink: 0;
    }
    .iv-customer {
      font-size: 13px;
      color: #9ca3af;
      font-weight: 500;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    /* Right actions */
    .iv-topbar-right {
      flex-shrink: 0;
    }
    .iv-print-btn {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      font-size: 13px;
      font-weight: 600;
      color: #fff;
      background: #059669;
      border: none;
      border-radius: 8px;
      padding: 8px 16px;
      cursor: pointer;
      transition: background 0.15s, box-shadow 0.15s;
      box-shadow: 0 1px 4px rgba(5,150,105,0.3);
    }
    .iv-print-btn:hover {
      background: #047857;
      box-shadow: 0 3px 10px rgba(5,150,105,0.35);
    }
    .iv-print-btn svg {
      width: 14px;
      height: 14px;
    }

    /* ── Body ───────────────────────────────────── */
    .iv-body {
      flex: 1;
      padding: 28px 24px 48px;
      width: 100%;
      box-sizing: border-box;
      overflow-y: auto;
    }

    /* ── State (loading / error) ────────────────── */
    .iv-state {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 14px;
      min-height: 300px;
    }
    .iv-state-label {
      font-size: 13px;
      color: #9ca3af;
      font-weight: 500;
    }
    .iv-state-label.error { color: #ef4444; }

    .iv-spinner {
      width: 36px;
      height: 36px;
      border-radius: 50%;
      border: 3px solid #e5e7eb;
      border-top-color: #059669;
      animation: iv-spin 0.75s linear infinite;
    }
    @keyframes iv-spin { to { transform: rotate(360deg); } }

    .iv-error-icon {
      width: 48px;
      height: 48px;
      border-radius: 12px;
      background: #fef2f2;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #ef4444;
    }
    .iv-error-icon svg { width: 24px; height: 24px; }

    /* ── Document Card ──────────────────────────── */
    .iv-doc-card {
      position: relative;
      z-index: 1;
      background: #fff;
      border: 1px solid #e5e7eb;
      border-radius: 12px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.06), 0 1px 2px rgba(0,0,0,0.04);
      overflow: hidden;
      max-width: 960px;
      margin: 0 auto;
    }

    /* ── Print ──────────────────────────────────── */
    @media print {
      .no-print { display: none !important; }
      .iv-page { background: white; min-height: unset; height: auto; overflow: visible; }
      .iv-body { padding: 0; max-width: 100%; overflow: visible; }
      .iv-doc-card { border: none; border-radius: 0; box-shadow: none; max-width: 100%; margin: 0; }
    }
  `]
})
export class InvoiceViewComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(ApiService);
  private readonly notification = inject(NotificationService);

  invoice = signal<any | null>(null);
  loading = signal(true);
  error = signal<string | null>(null);

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.error.set('Invalid invoice ID.');
      this.loading.set(false);
      return;
    }
    this.api.get<any>(`invoices/${id}`).subscribe({
      next: (data) => {
        this.invoice.set(data);
        this.loading.set(false);
      },
      error: (err) => {
        const msg = err?.error?.error || 'Failed to load invoice.';
        this.error.set(msg);
        this.notification.error(msg);
        this.loading.set(false);
      }
    });
  }

  goBack(): void {
    const returnTo = this.route.snapshot.queryParamMap.get('returnTo');
    if (returnTo) {
      this.router.navigateByUrl(returnTo);
    } else {
      window.history.back();
    }
  }

  print(): void {
    window.print();
  }
}
