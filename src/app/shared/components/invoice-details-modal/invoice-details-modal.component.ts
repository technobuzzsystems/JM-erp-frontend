import {
  Component,
  Input,
  Output,
  EventEmitter,
  OnInit,
  OnChanges,
  SimpleChanges,
  HostListener,
  inject,
  signal,
  ChangeDetectionStrategy,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../../core/services/api.service';
import { NotificationService } from '../../../core/services/notification.service';
import { InvoiceDetail } from '../../../features/invoicing-workflow/models/invoice.model';
import { InvoicePrintComponent } from '../../../features/invoicing-workflow/components/invoice-print/invoice-print.component';
import { CustomerNamePipe } from '../../../core/pipes/customer-name.pipe';

@Component({
  selector: 'app-invoice-details-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, InvoicePrintComponent, RouterLink, CustomerNamePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './invoice-details-modal.component.html',
  styleUrl: './invoice-details-modal.component.scss',
})
export class InvoiceDetailsModalComponent implements OnInit, OnChanges {
  private readonly api = inject(ApiService);
  private readonly notification = inject(NotificationService);

  @Input() invoiceId: number | null = null;
  @Input() customerId: number | null = null;

  @Output() close = new EventEmitter<void>();
  @Output() paymentRecorded = new EventEmitter<void>();

  // State signals
  loading = signal<boolean>(true);
  invoice = signal<InvoiceDetail | null>(null);
  paymentSubmitting = signal<boolean>(false);

  // Form fields
  paymentAmount: number | '' = '';
  paymentMode: 'Cash' | 'Bank Transfer' | 'UPI' | 'Cheque' = 'Bank Transfer';
  paymentReference = '';

  @HostListener('window:keydown.escape')
  handleEscape(): void {
    this.onClose();
  }

  ngOnInit(): void {
    if (this.invoiceId) {
      this.loadInvoice(this.invoiceId);
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['invoiceId'] && this.invoiceId) {
      this.loadInvoice(this.invoiceId);
    }
  }

  loadInvoice(id: number): void {
    this.loading.set(true);
    this.api.get<InvoiceDetail>(`invoices/${id}`).subscribe({
      next: (inv) => {
        this.invoice.set(inv);
        this.loading.set(false);
        this.paymentAmount = inv.status === 'Paid' ? '' : Number(inv.total_amount);
      },
      error: () => {
        this.notification.error('Error fetching invoice details.');
        this.loading.set(false);
        this.onClose();
      },
    });
  }

  submitPayment(): void {
    const inv = this.invoice();
    if (!inv || !inv.id) return;

    const amount = Number(this.paymentAmount);
    if (!amount || amount <= 0) {
      this.notification.warning('Please enter a valid payment amount.');
      return;
    }

    const cId = this.customerId || inv.customer_id || inv.customer?.id;
    if (!cId) {
      this.notification.error('Customer ID missing for payment.');
      return;
    }

    this.paymentSubmitting.set(true);

    const payload = {
      invoice_id: inv.id,
      customer_id: cId,
      amount,
      payment_mode: this.paymentMode,
      reference_no: this.paymentReference ? this.paymentReference.trim() : undefined,
      payment_date: new Date().toISOString().split('T')[0],
    };

    this.api.post('payments', payload).subscribe({
      next: () => {
        this.notification.success('Payment recorded successfully.');
        this.paymentSubmitting.set(false);
        this.paymentRecorded.emit();
        this.onClose();
      },
      error: (err) => {
        this.notification.error(err?.error?.error || 'Failed to record payment.');
        this.paymentSubmitting.set(false);
      },
    });
  }

  printInvoice(): void {
    const inv = this.invoice();
    if (!inv) return;

    const printArea = document.getElementById('invoice-print-section');
    if (!printArea) {
      window.print();
      return;
    }

    const printWindow = window.open('', '_blank', 'width=850,height=950');
    if (!printWindow) {
      window.print();
      return;
    }

    const styles = Array.from(document.querySelectorAll('link[rel="stylesheet"], style'))
      .map((el) => el.outerHTML)
      .join('\n');

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>${inv.invoice_number || 'Invoice'} - Print</title>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1">
          ${styles}
          <style>
            @page {
              size: A4 portrait;
              margin: 8mm;
            }
            html, body {
              background: #ffffff !important;
              color: #000000 !important;
              margin: 0 !important;
              padding: 0 !important;
              height: 100%;
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
              font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
            }
            body > .print-container {
              width: 100% !important;
              max-width: none !important;
              margin: 0 !important;
              padding: 0 !important;
              border: none !important;
              box-shadow: none !important;
            }
          </style>
        </head>
        <body>
          ${printArea.innerHTML}
          <script>
            window.onload = function() {
              window.focus();
              setTimeout(function() {
                window.print();
                window.close();
              }, 250);
            };
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  }

  onClose(): void {
    this.close.emit();
  }
}
