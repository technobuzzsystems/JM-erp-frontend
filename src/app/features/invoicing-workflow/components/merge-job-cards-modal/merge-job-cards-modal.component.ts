import {
  Component,
  EventEmitter,
  HostListener,
  Output,
  inject,
  signal,
  computed,
  ChangeDetectionStrategy,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../../../core/services/api.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { InvoicePrintComponent } from '../invoice-print/invoice-print.component';
import { CustomerNamePipe } from '../../../../core/pipes/customer-name.pipe';
import { CustomerPrivacyService } from '../../../../core/services/customer-privacy.service';
import {
  BillableJobCard,
  InvoiceCustomer,
  InvoiceDetail,
  billingStatusLabel,
} from '../../models/invoice.model';
import { InvoicingWorkflowService } from '../../services/invoicing-workflow.service';

interface CustomerOption {
  id: number;
  name?: string;
  company_name: string;
}

@Component({
  selector: 'app-merge-job-cards-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, InvoicePrintComponent, CustomerNamePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="fixed inset-0 z-[100] flex items-center justify-center p-3 bg-black/60 backdrop-blur-sm" (click)="close.emit()">
      <div class="w-full max-w-6xl max-h-[92vh] overflow-hidden rounded-2xl bg-white border border-gray-200 shadow-2xl flex flex-col" (click)="$event.stopPropagation()">
        <div class="px-5 py-4 border-b border-gray-200 flex items-start justify-between gap-3 shrink-0">
          <div>
            <h3 class="text-lg font-bold text-gray-900">Merge Job Cards</h3>
            <p class="text-xs text-gray-500 mt-0.5">Select one customer, then choose eligible Job Cards for a single invoice.</p>
          </div>
          <button type="button" (click)="close.emit()" class="p-2 rounded-lg text-gray-400 hover:text-gray-800 hover:bg-gray-100">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg>
          </button>
        </div>

        <div class="flex-1 overflow-y-auto p-5 space-y-4">
          <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3 text-xs">
            <div class="xl:col-span-2">
              <label class="block text-gray-500 mb-1 font-medium">Customer</label>
              <input type="text" [ngModel]="customerQuery()" (ngModelChange)="onCustomerQueryChange($event)"
                     placeholder="Search customer company or name..."
                     class="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 outline-none focus:border-emerald-500" />
              @if (filteredCustomers().length && !selectedCustomer()) {
                <div class="mt-1 max-h-40 overflow-y-auto rounded-xl border border-gray-200 bg-white shadow-sm">
                  @for (customer of filteredCustomers(); track customer.id) {
                    <button type="button" (click)="selectCustomer(customer)"
                            class="w-full text-left px-3 py-2 hover:bg-emerald-50 text-xs">
                      <div class="font-semibold text-gray-900">{{ customer.company_name | customerName }}</div>
                      <div class="text-gray-500">{{ customer.name | customerName }}</div>
                    </button>
                  }
                </div>
              }
              @if (selectedCustomer(); as customer) {
                <div class="mt-1.5 flex items-center justify-between rounded-lg bg-emerald-50 border border-emerald-100 px-3 py-1.5">
                  <span class="font-semibold text-emerald-800">{{ customer.company_name | customerName }}</span>
                  <button type="button" (click)="clearCustomer()" class="text-[11px] text-emerald-700 hover:underline">Change</button>
                </div>
              }
            </div>
            <div>
              <label class="block text-gray-500 mb-1 font-medium">Job Card / Search</label>
              <input type="text" [(ngModel)]="searchQuery" (ngModelChange)="onFilterChange()"
                     placeholder="Job no, material, PO..."
                     [disabled]="!selectedCustomer()"
                     class="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 outline-none focus:border-emerald-500 disabled:opacity-50" />
            </div>
            <div>
              <label class="block text-gray-500 mb-1 font-medium">PO Number</label>
              <input type="text" [(ngModel)]="poNumber" (ngModelChange)="onFilterChange()"
                     [disabled]="!selectedCustomer()"
                     class="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 outline-none focus:border-emerald-500 disabled:opacity-50" />
            </div>
            <div>
              <label class="block text-gray-500 mb-1 font-medium">From Date</label>
              <input type="date" [(ngModel)]="dateFrom" (ngModelChange)="onFilterChange()"
                     [disabled]="!selectedCustomer()"
                     class="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 outline-none focus:border-emerald-500 disabled:opacity-50" />
            </div>
            <div>
              <label class="block text-gray-500 mb-1 font-medium">To Date</label>
              <input type="date" [(ngModel)]="dateTo" (ngModelChange)="onFilterChange()"
                     [disabled]="!selectedCustomer()"
                     class="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 outline-none focus:border-emerald-500 disabled:opacity-50" />
            </div>
            <div>
              <label class="block text-gray-500 mb-1 font-medium">Job Type</label>
              <select [(ngModel)]="jobType" (ngModelChange)="onFilterChange()"
                      [disabled]="!selectedCustomer()"
                      class="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 outline-none focus:border-emerald-500 disabled:opacity-50">
                <option value="">All</option>
                <option value="cutting">Laser Cutting</option>
                <option value="bending">Laser Cutting + Bending</option>
              </select>
            </div>
            <div>
              <label class="block text-gray-500 mb-1 font-medium">Billing Status</label>
              <select [(ngModel)]="billingStatus" (ngModelChange)="onFilterChange()"
                      [disabled]="!selectedCustomer()"
                      class="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 outline-none focus:border-emerald-500 disabled:opacity-50">
                <option value="">All eligible</option>
                <option value="UNBILLED">Unbilled</option>
                <option value="PARTIALLY_INVOICED">Partially Invoiced</option>
              </select>
            </div>
          </div>

          @if (!selectedCustomer()) {
            <div class="py-12 text-center text-sm text-gray-500 rounded-xl border border-dashed border-gray-200">
              Select a customer to view billable Job Cards.
            </div>
          } @else if (loading()) {
            <div class="py-12 text-center text-sm text-gray-500">Loading billable Job Cards...</div>
          } @else if (!jobCards().length) {
            <div class="py-12 text-center text-sm text-gray-500 rounded-xl border border-dashed border-gray-200">
              No eligible Job Cards found for this customer.
            </div>
          } @else {
            <div class="overflow-x-auto rounded-xl border border-gray-200">
              <table class="w-full text-xs">
                <thead class="bg-gray-50 text-gray-500">
                  <tr>
                    <th class="p-2 w-8">
                      <input type="checkbox" [checked]="allVisibleSelected()" (change)="toggleAll($event)" />
                    </th>
                    <th class="p-2 text-left">Job Card</th>
                    <th class="p-2 text-left">Date</th>
                    <th class="p-2 text-left">PO</th>
                    <th class="p-2 text-left">Description</th>
                    <th class="p-2 text-left">Job Type</th>
                    <th class="p-2 text-right">Qty</th>
                    <th class="p-2 text-right">Subtotal</th>
                    <th class="p-2 text-right">Tax</th>
                    <th class="p-2 text-right">Total</th>
                    <th class="p-2 text-left">Status</th>
                  </tr>
                </thead>
                <tbody>
                  @for (job of jobCards(); track job.id) {
                    <tr class="border-t border-gray-100 hover:bg-emerald-50/40"
                        [class.bg-emerald-50]="isSelected(job.id)">
                      <td class="p-2">
                        <input type="checkbox" [checked]="isSelected(job.id)" (change)="toggleJob(job)" />
                      </td>
                      <td class="p-2 font-semibold text-emerald-700">{{ job.job_number }}</td>
                      <td class="p-2">{{ job.job_date || '—' }}</td>
                      <td class="p-2">{{ job.customer_po_no || '—' }}</td>
                      <td class="p-2 max-w-[14rem] truncate">{{ job.description }}</td>
                      <td class="p-2">{{ job.job_type }}</td>
                      <td class="p-2 text-right">{{ job.quantity ?? '—' }}</td>
                      <td class="p-2 text-right">₹{{ job.subtotal | number:'1.2-2' }}</td>
                      <td class="p-2 text-right">₹{{ job.tax_amount | number:'1.2-2' }}</td>
                      <td class="p-2 text-right font-semibold">₹{{ job.total_amount | number:'1.2-2' }}</td>
                      <td class="p-2">{{ billingLabel(job.billing_status) }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }

          <div class="rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
            <div>
              <div class="text-gray-500">Selected Job Cards</div>
              <div class="text-base font-bold text-gray-900">{{ selectedCount() }}</div>
            </div>
            <div>
              <div class="text-gray-500">Subtotal</div>
              <div class="font-semibold text-gray-900">₹{{ selectedSubtotal() | number:'1.2-2' }}</div>
            </div>
            <div>
              <div class="text-gray-500">Tax</div>
              <div class="font-semibold text-gray-900">₹{{ selectedTax() | number:'1.2-2' }}</div>
            </div>
            <div>
              <div class="text-gray-500">Grand Total</div>
              <div class="text-base font-bold text-emerald-700">₹{{ selectedTotal() | number:'1.2-2' }}</div>
            </div>
          </div>

          @if (validationMessage()) {
            <div class="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              {{ validationMessage() }}
            </div>
          }

          <div class="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div>
              <label class="block text-gray-500 mb-1 font-medium">Invoice Date</label>
              <input type="date" [(ngModel)]="invoiceDate" class="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 outline-none focus:border-emerald-500" />
            </div>
            <div>
              <label class="block text-gray-500 mb-1 font-medium">Due Date</label>
              <input type="date" [(ngModel)]="dueDate" class="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 outline-none focus:border-emerald-500" />
            </div>
            <div>
              <label class="block text-gray-500 mb-1 font-medium">Invoice Type</label>
              <select [(ngModel)]="invoiceType" class="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 outline-none focus:border-emerald-500">
                <option value="Tax Invoice">Tax Invoice</option>
                <option value="Proforma Invoice">Proforma Invoice</option>
              </select>
            </div>
          </div>

          @if (previewInvoice(); as preview) {
            <div class="overflow-x-auto rounded-xl border border-gray-200 bg-white">
              <app-invoice-print [invoice]="preview" [isDraft]="true" />
            </div>
          }
        </div>

        <div class="px-5 py-4 border-t border-gray-200 flex flex-col sm:flex-row gap-2 shrink-0">
          <button type="button" (click)="close.emit()" class="flex-1 py-2.5 rounded-xl border border-gray-200 hover:bg-gray-100 text-sm font-semibold text-gray-900">
            Cancel
          </button>
          <button type="button" [disabled]="!canGenerate() || actionLoading()" (click)="loadPreview()"
                  class="flex-1 py-2.5 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-sm font-semibold text-emerald-800 disabled:opacity-50">
            Preview Invoice
          </button>
          <button type="button" [disabled]="!canGenerate() || actionLoading()" (click)="generateInvoice()"
                  class="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold disabled:opacity-50">
            {{ actionLoading() ? 'Generating...' : 'Generate Invoice' }}
          </button>
        </div>
      </div>
    </div>
  `,
})
export class MergeJobCardsModalComponent {
  private readonly api = inject(ApiService);
  private readonly privacy = inject(CustomerPrivacyService);
  private readonly workflowService = inject(InvoicingWorkflowService);
  private readonly notification = inject(NotificationService);

  @Output() close = new EventEmitter<void>();
  @Output() created = new EventEmitter<InvoiceDetail>();

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.close.emit();
  }

  customers = signal<CustomerOption[]>([]);
  customerQuery = signal('');
  selectedCustomer = signal<InvoiceCustomer | CustomerOption | null>(null);
  jobCards = signal<BillableJobCard[]>([]);
  selectedIds = signal<Set<number>>(new Set());
  loading = signal(false);
  actionLoading = signal(false);
  previewInvoice = signal<InvoiceDetail | null>(null);

  searchQuery = '';
  poNumber = '';
  dateFrom = '';
  dateTo = '';
  jobType = '';
  billingStatus = '';
  invoiceType = 'Tax Invoice';
  invoiceDate = new Date().toISOString().slice(0, 10);
  dueDate = this.defaultDueDate();

  filteredCustomers = computed(() => {
    const query = this.customerQuery().trim().toLowerCase();
    if (!query) return this.customers().slice(0, 8);
    return this.customers()
      .filter((customer) =>
        (customer.company_name || '').toLowerCase().includes(query)
        || (customer.name || '').toLowerCase().includes(query)
      )
      .slice(0, 8);
  });

  selectedJobs = computed(() => this.jobCards().filter((job) => this.selectedIds().has(job.id)));
  selectedCount = computed(() => this.selectedJobs().length);
  selectedSubtotal = computed(() => this.selectedJobs().reduce((sum, job) => sum + Number(job.subtotal || 0), 0));
  selectedTax = computed(() => this.selectedJobs().reduce((sum, job) => sum + Number(job.tax_amount || 0), 0));
  selectedTotal = computed(() => this.selectedJobs().reduce((sum, job) => sum + Number(job.total_amount || 0), 0));

  validationMessage = computed(() => {
    if (!this.selectedCustomer()) return 'Select a customer first.';
    if (!this.selectedCount()) return 'Select at least one Job Card.';
    const customers = new Set(this.selectedJobs().map((job) => job.customer_id));
    if (customers.size > 1) return 'Job Cards from different customers cannot be merged into a single invoice.';
    if (this.selectedJobs().some((job) => job.billing_status === 'FULLY_INVOICED')) {
      return 'One or more selected Job Cards have already been invoiced.';
    }
    if (this.selectedJobs().some((job) => Number(job.subtotal || 0) <= 0)) {
      return 'One or more selected Job Cards have no billable amount.';
    }
    if (!this.invoiceDate) return 'Invoice date is required.';
    return '';
  });

  constructor() {
    this.api.get<{ customers: CustomerOption[] }>('customers', { page: 1, limit: 50000 }).subscribe({
      next: (res) => this.customers.set(res.customers || []),
      error: () => this.notification.error('Failed to load customers.'),
    });
  }

  billingLabel(status: string): string {
    return billingStatusLabel(status);
  }

  onCustomerQueryChange(value: string): void {
    this.customerQuery.set(value);
    if (this.selectedCustomer()) {
      this.selectedCustomer.set(null);
      this.jobCards.set([]);
      this.selectedIds.set(new Set());
      this.previewInvoice.set(null);
    }
  }

  selectCustomer(customer: CustomerOption): void {
    this.selectedCustomer.set(customer);
    this.customerQuery.set(this.privacy.label(customer.company_name));
    this.selectedIds.set(new Set());
    this.previewInvoice.set(null);
    this.loadJobCards();
  }

  clearCustomer(): void {
    this.selectedCustomer.set(null);
    this.customerQuery.set('');
    this.jobCards.set([]);
    this.selectedIds.set(new Set());
    this.previewInvoice.set(null);
  }

  onFilterChange(): void {
    if (this.selectedCustomer()) {
      this.loadJobCards();
    }
  }

  isSelected(id: number): boolean {
    return this.selectedIds().has(id);
  }

  allVisibleSelected(): boolean {
    const jobs = this.jobCards();
    return jobs.length > 0 && jobs.every((job) => this.selectedIds().has(job.id));
  }

  toggleJob(job: BillableJobCard): void {
    const next = new Set(this.selectedIds());
    if (next.has(job.id)) next.delete(job.id);
    else next.add(job.id);
    this.selectedIds.set(next);
    this.previewInvoice.set(null);
  }

  toggleAll(event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    this.selectedIds.set(checked ? new Set(this.jobCards().map((job) => job.id)) : new Set());
    this.previewInvoice.set(null);
  }

  canGenerate(): boolean {
    return !this.validationMessage();
  }

  loadPreview(): void {
    const payload = this.buildPayload();
    if (!payload) return;
    this.actionLoading.set(true);
    this.workflowService.previewMergedInvoice(payload).subscribe({
      next: (preview) => {
        this.actionLoading.set(false);
        this.previewInvoice.set({
          ...preview,
          invoice_number: preview.invoice_number || 'DRAFT',
          status: 'Draft',
        });
      },
      error: (err) => {
        this.actionLoading.set(false);
        this.notification.error(err?.error?.error || 'Failed to preview invoice.');
      },
    });
  }

  generateInvoice(): void {
    const payload = this.buildPayload();
    if (!payload) return;
    this.actionLoading.set(true);
    this.workflowService.mergeJobCards(payload).subscribe({
      next: (invoice) => {
        this.actionLoading.set(false);
        this.notification.success(
          `Invoice ${invoice.invoice_number} created with ${invoice.job_card_count || payload.job_card_ids.length} Job Cards.`
        );
        this.created.emit(invoice);
      },
      error: (err) => {
        this.actionLoading.set(false);
        this.notification.error(err?.error?.error || 'Failed to generate merged invoice.');
      },
    });
  }

  private loadJobCards(): void {
    const customer = this.selectedCustomer();
    if (!customer) return;
    this.loading.set(true);
    const params: Record<string, string | number> = {
      customer_id: customer.id,
      page: 1,
      limit: 200,
    };
    if (this.searchQuery.trim()) params['search'] = this.searchQuery.trim();
    if (this.poNumber.trim()) params['po_number'] = this.poNumber.trim();
    if (this.dateFrom) params['date_from'] = this.dateFrom;
    if (this.dateTo) params['date_to'] = this.dateTo;
    if (this.jobType) params['job_type'] = this.jobType;
    if (this.billingStatus) params['status'] = this.billingStatus;

    this.workflowService.listBillableJobCards(params).subscribe({
      next: (res) => {
        this.loading.set(false);
        this.jobCards.set(res.jobCards || []);
        if (res.customer) this.selectedCustomer.set(res.customer);
        const validIds = new Set((res.jobCards || []).map((job) => job.id));
        this.selectedIds.set(new Set([...this.selectedIds()].filter((id) => validIds.has(id))));
      },
      error: (err) => {
        this.loading.set(false);
        this.notification.error(err?.error?.error || 'Failed to load billable Job Cards.');
      },
    });
  }

  private buildPayload() {
    const customer = this.selectedCustomer();
    if (!customer || !this.canGenerate()) return null;
    return {
      customer_id: customer.id,
      job_card_ids: this.selectedJobs().map((job) => job.id),
      invoice_date: this.invoiceDate,
      due_date: this.dueDate,
      invoice_type: this.invoiceType,
    };
  }

  private defaultDueDate(): string {
    const date = new Date();
    date.setDate(date.getDate() + 30);
    return date.toISOString().slice(0, 10);
  }
}
