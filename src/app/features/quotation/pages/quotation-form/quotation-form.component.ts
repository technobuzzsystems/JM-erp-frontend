import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../../../../core/services/api.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { QuotationItem, QuotationPayload, QuotationService, ReportCalculation } from '../../quotation.service';
import { CustomerNamePipe } from '../../../../core/pipes/customer-name.pipe';
import { CustomerPrivacyService } from '../../../../core/services/customer-privacy.service';

interface CustomerOption {
  id: number;
  company_name: string;
  name: string;
  address?: string;
  gst_number?: string;
  is_blocked?: boolean;
}

@Component({
  selector: 'app-quotation-form',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, CustomerNamePipe],
  template: `
    <div class="space-y-6 max-w-5xl">
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <a routerLink="/quotations" class="text-xs font-semibold text-emerald-700">Back to Quotations</a>
          <h2 class="text-xl font-bold mt-2">{{ quotationId ? quotationNumber() : 'New Quotation' }}</h2>
          <p class="text-xs text-gray-500">Select the customer, enter their details, upload the production report, and the quotation amount is calculated from that report.</p>
        </div>
        <div class="flex gap-2" *ngIf="quotationId">
          <span class="px-3 py-2 rounded-xl bg-slate-100 text-xs font-bold text-slate-700">{{ status() }}</span>
          <a [routerLink]="['/quotations', quotationId, 'print']"
             class="px-4 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-800">Print</a>
        </div>
      </div>

      <form class="space-y-4" (ngSubmit)="save()">
        <div *ngIf="reportMode()" class="p-5 rounded-2xl bg-white border border-gray-200 shadow-sm space-y-4">
          <h3 class="font-bold text-sm">Production report</h3>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4" *ngIf="!quotationId">
            <div>
              <label class="block text-xs font-semibold text-gray-600 mb-1">Production report *</label>
              <input #reportInput type="file" accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
                     (change)="onReportSelected($event)"
                     class="w-full text-sm file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-emerald-50 file:text-emerald-800">
              <div *ngIf="reportFile" class="mt-2 flex items-center gap-3">
                <span class="text-xs font-semibold text-gray-700 truncate">{{ reportFile.name }}</span>
                <button type="button" (click)="openReport()" class="text-emerald-700 font-semibold text-xs">Open</button>
                <button type="button" (click)="removeReport(reportInput)" class="text-rose-600 font-semibold text-xs">Remove</button>
              </div>
              <p class="text-[11px] text-gray-500 mt-1">Upload the laser production report. Material, thickness, sheet size, cutting length, and punch are read from it.</p>
            </div>
            <div>
              <label class="block text-xs font-semibold text-gray-600 mb-1">Bending cost, if any</label>
              <input type="number" min="0" step="0.01" [(ngModel)]="bendingCost" name="bendingCost"
                     class="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:border-emerald-500"
                     placeholder="0">
              <label class="mt-3 inline-flex items-center gap-2 text-sm">
                <input type="checkbox" [(ngModel)]="customerProvidesMaterial" name="customerProvidesMaterial" class="accent-emerald-600">
                Customer is providing the material
              </label>
            </div>
          </div>
          <button *ngIf="!quotationId" type="button" (click)="calculate()" [disabled]="calculating()"
                  class="px-4 py-2.5 rounded-xl bg-slate-800 text-white text-xs font-bold disabled:opacity-60">
            {{ calculating() ? 'Reading report...' : 'Calculate quotation' }}
          </button>
          <div *ngIf="cost()" class="grid grid-cols-2 md:grid-cols-5 gap-3 text-xs">
            <div class="rounded-xl bg-slate-50 p-3"><div class="text-gray-500">Weight</div><div class="font-bold">{{ cost()!.material_weight_kg | number:'1.3-3' }} Kg</div></div>
            <div class="rounded-xl bg-slate-50 p-3"><div class="text-gray-500">Material</div><div class="font-bold">₹{{ cost()!.material_cost | number:'1.2-2' }}</div></div>
            <div class="rounded-xl bg-slate-50 p-3"><div class="text-gray-500">Cutting</div><div class="font-bold">₹{{ cost()!.cutting_cost | number:'1.2-2' }}</div></div>
            <div class="rounded-xl bg-slate-50 p-3"><div class="text-gray-500">Punch</div><div class="font-bold">₹{{ cost()!.punch_cost | number:'1.2-2' }}</div></div>
            <div class="rounded-xl bg-emerald-50 p-3"><div class="text-gray-500">Quotation amount</div><div class="font-bold text-emerald-800">₹{{ cost()!.total_job_cost | number:'1.2-2' }}</div></div>
          </div>
          <p *ngIf="costWarning()" class="text-xs text-amber-700">{{ costWarning() }}</p>
        </div>

        <div class="p-5 rounded-2xl bg-white border border-gray-200 shadow-sm grid grid-cols-1 md:grid-cols-2 gap-4">
          <div class="relative">
            <label class="block text-xs font-semibold text-gray-600 mb-1">Customer *</label>
            <input type="text" [(ngModel)]="customerQuery" name="customerQuery" (input)="searchCustomers()"
                   [disabled]="locked()" autocomplete="off"
                   class="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:border-emerald-500"
                   placeholder="Search company or name">
            <div *ngIf="customerResults().length" class="absolute z-20 mt-1 w-full bg-white border border-gray-200 rounded-xl shadow-lg max-h-56 overflow-auto">
              <button type="button" *ngFor="let customer of customerResults()" (click)="selectCustomer(customer)"
                      class="block w-full text-left px-3 py-2 text-sm hover:bg-emerald-50">
                <span class="font-semibold">{{ (customer.company_name || customer.name) | customerName }}</span>
                <span class="block text-[11px] text-gray-500">{{ customer.name | customerName }}</span>
              </button>
            </div>
            <a *ngIf="!quotationId" routerLink="/inquiries" [queryParams]="{ new: '1' }"
               class="mt-2 inline-block text-xs font-semibold text-emerald-700">New enquiry</a>
            <p *ngIf="!quotationId" class="text-[11px] text-gray-500">Opens the Inquiries page to record this party and prepare that quotation.</p>
          </div>
          <div>
            <label class="block text-xs font-semibold text-gray-600 mb-1">Date *</label>
            <input type="date" [(ngModel)]="quotationDate" name="quotationDate" [disabled]="locked()" required
                   class="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:border-emerald-500">
          </div>
          <div>
            <label class="block text-xs font-semibold text-gray-600 mb-1">Name on quotation *</label>
            <input *ngIf="!privacy.hideCustomerNames()" type="text" [(ngModel)]="customerName" name="customerName" [disabled]="locked()" required
                   class="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:border-emerald-500">
            <input *ngIf="privacy.hideCustomerNames()" type="text" [value]="customerName | customerName" readonly
                   class="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm outline-none bg-gray-50">
          </div>
          <div>
            <label class="block text-xs font-semibold text-gray-600 mb-1">Customer GST</label>
            <input type="text" [(ngModel)]="customerGst" name="customerGst" [disabled]="locked()"
                   class="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:border-emerald-500">
          </div>
          <div class="md:col-span-2">
            <label class="block text-xs font-semibold text-gray-600 mb-1">Address</label>
            <textarea [(ngModel)]="customerAddress" name="customerAddress" rows="2" [disabled]="locked()"
                      class="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:border-emerald-500"></textarea>
          </div>
          <div class="md:col-span-2">
            <label class="block text-xs font-semibold text-gray-600 mb-1">Payment terms</label>
            <input type="text" [(ngModel)]="paymentTerms" name="paymentTerms" [disabled]="locked()"
                   class="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:border-emerald-500">
          </div>
        </div>

        <div *ngIf="!reportMode()" class="p-5 rounded-2xl bg-white border border-gray-200 shadow-sm space-y-3">
          <div class="flex items-center justify-between">
            <h3 class="font-bold text-sm">Items</h3>
            <button type="button" (click)="addItem()" [disabled]="locked()"
                    class="text-xs font-bold text-emerald-700">Add item</button>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-xs">
              <thead>
                <tr class="text-gray-500 border-b">
                  <th class="py-2 text-left w-10">SR</th>
                  <th class="py-2 text-left">Particular</th>
                  <th class="py-2 text-right w-24">Qty</th>
                  <th class="py-2 text-left w-20">Unit</th>
                  <th class="py-2 text-right w-28">Rate</th>
                  <th class="py-2 text-right w-28">Amount</th>
                  <th class="w-8"></th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let item of items; let i = index" class="border-b border-gray-100">
                  <td class="py-2 pr-2">{{ i + 1 }}</td>
                  <td class="py-2 pr-2">
                    <textarea [(ngModel)]="item.particular" [name]="'particular' + i" rows="2" [disabled]="locked()" required
                              class="w-full px-2 py-1.5 rounded-lg border border-gray-200 outline-none focus:border-emerald-500"></textarea>
                  </td>
                  <td class="py-2 pr-2">
                    <input type="number" min="0.01" step="0.01" [(ngModel)]="item.quantity" [name]="'qty' + i" [disabled]="locked()"
                           class="w-full px-2 py-1.5 rounded-lg border border-gray-200 text-right outline-none focus:border-emerald-500">
                  </td>
                  <td class="py-2 pr-2">
                    <input type="text" [(ngModel)]="item.unit" [name]="'unit' + i" [disabled]="locked()"
                           class="w-full px-2 py-1.5 rounded-lg border border-gray-200 outline-none focus:border-emerald-500">
                  </td>
                  <td class="py-2 pr-2">
                    <input type="number" min="0" step="0.01" [(ngModel)]="item.rate" [name]="'rate' + i" [disabled]="locked()"
                           class="w-full px-2 py-1.5 rounded-lg border border-gray-200 text-right outline-none focus:border-emerald-500">
                  </td>
                  <td class="py-2 text-right font-semibold">₹{{ lineAmount(item) | number:'1.2-2' }}</td>
                  <td class="py-2 text-right">
                    <button type="button" (click)="removeItem(i)" [disabled]="locked() || items.length === 1"
                            class="text-rose-600 font-bold">×</button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div class="p-5 rounded-2xl bg-white border border-gray-200 shadow-sm space-y-3">
            <div>
              <label class="block text-xs font-semibold text-gray-600 mb-1">Note on the quotation</label>
              <textarea [(ngModel)]="notes" name="notes" rows="2" [disabled]="locked()"
                        class="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:border-emerald-500"
                        placeholder="Optional. Example: you should provide hardware for assembly."></textarea>
            </div>
            <div>
              <label class="block text-xs font-semibold text-gray-600 mb-1">Terms and conditions</label>
              <textarea [(ngModel)]="terms" name="terms" rows="6" [disabled]="locked()"
                        class="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:border-emerald-500"></textarea>
            </div>
          </div>
          <div class="p-5 rounded-2xl bg-white border border-gray-200 shadow-sm text-sm space-y-2">
            <div class="flex justify-between"><span>Total amount</span><span>₹{{ taxable() | number:'1.2-2' }}</span></div>
            <div class="flex justify-between items-center gap-3">
              <span>Extra</span>
              <input type="number" min="0" step="0.01" [(ngModel)]="extraAmount" name="extraAmount" [disabled]="locked()"
                     class="w-32 px-2 py-1.5 rounded-lg border border-gray-200 text-right outline-none focus:border-emerald-500">
            </div>
            <div class="flex justify-between items-center gap-3">
              <span>Discount</span>
              <input type="number" min="0" step="0.01" [(ngModel)]="discountAmount" name="discountAmount" [disabled]="locked()"
                     class="w-32 px-2 py-1.5 rounded-lg border border-gray-200 text-right outline-none focus:border-emerald-500">
            </div>
            <div *ngIf="intraState()" class="flex justify-between"><span>SGST 9%</span><span>₹{{ halfTax() | number:'1.2-2' }}</span></div>
            <div *ngIf="intraState()" class="flex justify-between"><span>CGST 9%</span><span>₹{{ halfTax() | number:'1.2-2' }}</span></div>
            <div *ngIf="!intraState()" class="flex justify-between"><span>IGST 18%</span><span>₹{{ taxAmount() | number:'1.2-2' }}</span></div>
            <div class="flex justify-between"><span>Round off</span><span>₹{{ roundOff() | number:'1.2-2' }}</span></div>
            <div class="flex justify-between font-bold text-base pt-2 border-t"><span>Grand total</span><span>₹{{ grandTotal() | number:'1.0-0' }}</span></div>
            <p class="text-[11px] text-gray-500">A Maharashtra GST number, or a blank GST number, uses SGST and CGST. Any other state uses IGST.</p>
          </div>
        </div>

        <div class="flex flex-wrap gap-2" *ngIf="!locked()">
          <button type="submit" [disabled]="saving()"
                  class="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-bold text-xs text-white disabled:opacity-60">
            {{ saving() ? 'Saving...' : 'Save Quotation' }}
          </button>
          <button *ngIf="quotationId && status() === 'Draft'" type="button" (click)="mark('Sent')"
                  class="px-4 py-3 rounded-xl border border-gray-200 text-xs font-bold">Mark sent</button>
          <button *ngIf="quotationId && status() !== 'Approved'" type="button" (click)="mark('Approved')"
                  class="px-4 py-3 rounded-xl border border-gray-200 text-xs font-bold">Mark approved</button>
          <button *ngIf="quotationId && (status() === 'Draft' || status() === 'Sent')" type="button" (click)="mark('Rejected')"
                  class="px-4 py-3 rounded-xl border border-gray-200 text-xs font-bold text-rose-700">Reject</button>
        </div>
        <div *ngIf="locked()" class="flex gap-2">
          <button type="button" (click)="mark('Draft')"
                  class="px-4 py-3 rounded-xl border border-gray-200 text-xs font-bold">Reopen as draft</button>
        </div>
      </form>
    </div>
  `,
})
export class QuotationFormComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(ApiService);
  private readonly quotationsApi = inject(QuotationService);
  private readonly notification = inject(NotificationService);
  readonly privacy = inject(CustomerPrivacyService);
  private reportBlobUrl: string | null = null;

  quotationId: number | null = null;
  quotationNumber = signal('');
  status = signal('Draft');
  saving = signal(false);
  calculating = signal(false);
  reportMode = signal(true);
  customerResults = signal<CustomerOption[]>([]);
  cost = signal<ReportCalculation | null>(null);
  costWarning = signal('');

  customerId: number | null = null;
  reportFile: File | null = null;
  bendingCost = 0;
  customerProvidesMaterial = false;

  customerQuery = '';
  customerName = '';
  customerAddress = '';
  customerGst = '';
  quotationDate = '';
  paymentTerms = '';
  notes = '';
  terms = '';
  extraAmount = 0;
  discountAmount = 0;
  items: QuotationItem[] = [{ particular: '', quantity: 1, unit: 'SET', rate: 0 }];

  ngOnInit() {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.quotationDate = this.today();
    if (id) {
      this.quotationId = id;
      this.loadQuotation(id);
      return;
    }
    this.reportMode.set(true);
    this.quotationsApi.defaults().subscribe({
      next: (defaults) => {
        this.paymentTerms = defaults.payment_terms;
        this.terms = defaults.terms_and_conditions;
      },
    });
  }

  ngOnDestroy() {
    this.revokeReportPreview();
  }

  locked() {
    return this.status() === 'Approved' || this.status() === 'Rejected';
  }

  onReportSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files && input.files[0] ? input.files[0] : null;
    this.reportFile = file;
    this.cost.set(null);
    this.setReportPreview(file);
  }

  openReport() {
    if (!this.reportBlobUrl) return;
    window.open(this.reportBlobUrl, '_blank', 'noopener');
  }

  removeReport(input: HTMLInputElement) {
    this.reportFile = null;
    this.cost.set(null);
    this.costWarning.set('');
    this.revokeReportPreview();
    input.value = '';
  }

  private setReportPreview(file: File | null) {
    this.revokeReportPreview();
    if (!file) return;
    this.reportBlobUrl = URL.createObjectURL(file);
  }

  private revokeReportPreview() {
    if (this.reportBlobUrl) {
      URL.revokeObjectURL(this.reportBlobUrl);
      this.reportBlobUrl = null;
    }
  }

  calculate() {
    if (!this.customerId) {
      this.notification.error('Select a customer first.');
      return;
    }
    if (!this.reportFile) {
      this.notification.error('Upload the production report.');
      return;
    }
    this.calculating.set(true);
    this.costWarning.set('');
    this.quotationsApi.calculate(this.customerId, this.reportFile, {
      bendingCost: Number(this.bendingCost) || 0,
      customerProvidesMaterial: this.customerProvidesMaterial,
    }).subscribe({
      next: (result) => {
        this.calculating.set(false);
        this.cost.set(result);
        this.customerId = result.customer_id;
        if (!this.customerName) this.customerName = result.customer_name;
        if (!this.customerQuery) this.customerQuery = this.privacy.label(result.customer_name);
        if (!this.customerAddress) this.customerAddress = result.customer_address || '';
        if (!this.customerGst) this.customerGst = result.customer_gst_number || '';
        this.items = [{
          particular: result.particular,
          quantity: result.quantity,
          unit: result.unit,
          rate: result.rate,
        }];
        this.costWarning.set((result.warnings || []).filter(Boolean).join(' '));
      },
      error: (err) => {
        this.calculating.set(false);
        this.notification.error(err?.error?.error || 'Could not calculate the quotation from this report.');
      },
    });
  }

  searchCustomers() {
    const term = this.customerQuery.trim();
    if (term.length < 2) {
      this.customerResults.set([]);
      return;
    }
    this.api.get<{ customers: CustomerOption[] }>('customers', { search: term, limit: 8 }).subscribe({
      next: (res) => this.customerResults.set((res.customers || []).filter((customer) => !customer.is_blocked)),
      error: () => this.customerResults.set([]),
    });
  }

  selectCustomer(customer: CustomerOption) {
    this.customerId = customer.id;
    this.customerName = customer.company_name || customer.name;
    this.customerQuery = this.privacy.label(this.customerName);
    this.customerAddress = customer.address || '';
    this.customerGst = customer.gst_number || '';
    this.customerResults.set([]);
    this.cost.set(null);
  }

  addItem() {
    this.items = [...this.items, { particular: '', quantity: 1, unit: 'SET', rate: 0 }];
  }

  removeItem(index: number) {
    this.items = this.items.filter((_, itemIndex) => itemIndex !== index);
  }

  lineAmount(item: QuotationItem) {
    const quantity = Number(item.quantity) || 0;
    const rate = Number(item.rate) || 0;
    return Math.round(quantity * rate * 100) / 100;
  }

  taxable() {
    return Math.round(this.items.reduce((sum, item) => sum + this.lineAmount(item), 0) * 100) / 100;
  }

  taxAmount() {
    const base = this.taxable() + (Number(this.extraAmount) || 0) - (Number(this.discountAmount) || 0);
    return Math.round(base * 18) / 100;
  }

  intraState() {
    const gst = this.customerGst.trim().toUpperCase();
    return gst.length < 2 || gst.slice(0, 2) === '27';
  }

  halfTax() {
    const half = Math.round((this.taxAmount() / 2) * 100) / 100;
    return half;
  }

  grandTotal() {
    const exact = this.taxable() + (Number(this.extraAmount) || 0) - (Number(this.discountAmount) || 0) + this.taxAmount();
    return Math.round(exact);
  }

  roundOff() {
    const exact = this.taxable() + (Number(this.extraAmount) || 0) - (Number(this.discountAmount) || 0) + this.taxAmount();
    return Math.round((this.grandTotal() - exact) * 100) / 100;
  }

  save() {
    if (this.reportMode() && !this.quotationId) {
      if (!this.cost() || !this.customerId || !this.reportFile) {
        this.notification.error('Select the customer, upload the production report, and calculate first.');
        return;
      }
      this.saving.set(true);
      this.quotationsApi.createFromReport({
        customer_id: this.customerId,
        customer_name: this.customerName,
        customer_address: this.customerAddress,
        customer_gst_number: this.customerGst,
        quotation_date: this.quotationDate,
        payment_terms: this.paymentTerms,
        notes: this.notes,
        terms_and_conditions: this.terms,
        extra_amount: Number(this.extraAmount) || 0,
        discount_amount: Number(this.discountAmount) || 0,
        bending_cost: Number(this.bendingCost) || 0,
        customer_provides_material: this.customerProvidesMaterial,
      }, this.reportFile).subscribe({
        next: (quotation) => {
          this.saving.set(false);
          this.notification.success('Quotation saved.');
          this.router.navigate(['/quotations', quotation.id, 'edit']);
        },
        error: (err) => {
          this.saving.set(false);
          this.notification.error(err?.error?.error || 'Failed to save quotation.');
        },
      });
      return;
    }
    if (!this.customerId) {
      this.notification.error('Select a customer.');
      return;
    }
    this.saving.set(true);
    const request = this.quotationId
      ? this.quotationsApi.update(this.quotationId, this.payload())
      : this.quotationsApi.create(this.payload());

    request.subscribe({
      next: (quotation) => {
        this.saving.set(false);
        this.notification.success('Quotation saved.');
        if (!this.quotationId) {
          this.router.navigate(['/quotations', quotation.id, 'edit']);
          return;
        }
        this.applyQuotation(quotation);
      },
      error: (err) => {
        this.saving.set(false);
        this.notification.error(err?.error?.error || 'Failed to save quotation.');
      },
    });
  }

  mark(status: string) {
    if (!this.quotationId) return;
    this.quotationsApi.setStatus(this.quotationId, status).subscribe({
      next: (quotation) => {
        this.status.set(quotation.status);
        this.notification.success(`Quotation marked ${quotation.status}.`);
      },
      error: (err) => this.notification.error(err?.error?.error || 'Failed to update status.'),
    });
  }

  private loadQuotation(id: number) {
    this.quotationsApi.get(id).subscribe({
      next: (quotation) => this.applyQuotation(quotation),
      error: () => this.notification.error('Quotation not found.'),
    });
  }

  private applyQuotation(quotation: {
    quotation_number: string;
    status: string;
    customer_id: number;
    customer_name: string;
    customer_address: string;
    customer_gst_number: string;
    quotation_date: string;
    payment_terms: string;
    notes: string;
    terms_and_conditions: string;
    extra_amount: number;
    discount_amount?: number;
    items: QuotationItem[];
    job_card_id?: number | null;
    job_number?: string | null;
    report_filename?: string;
    material_weight_kg?: number | null;
    material_cost?: number | null;
    cutting_cost?: number | null;
    punch_cost?: number | null;
    bending_cost?: number | null;
    total_job_cost?: number | null;
  }) {
    this.quotationNumber.set(quotation.quotation_number);
    this.status.set(quotation.status);
    this.reportMode.set(quotation.material_cost != null || Boolean(quotation.report_filename));
    this.customerId = quotation.customer_id;
    this.customerName = quotation.customer_name;
    this.customerQuery = this.privacy.label(quotation.customer_name);
    this.customerAddress = quotation.customer_address || '';
    this.customerGst = quotation.customer_gst_number || '';
    this.quotationDate = quotation.quotation_date;
    this.paymentTerms = quotation.payment_terms || '';
    this.notes = quotation.notes || '';
    this.terms = quotation.terms_and_conditions || '';
    this.extraAmount = Number(quotation.extra_amount) || 0;
    this.discountAmount = Number(quotation.discount_amount) || 0;
    this.items = quotation.items.map((item) => ({
      particular: item.particular,
      quantity: Number(item.quantity),
      unit: item.unit,
      rate: Number(item.rate),
    }));
    if (quotation.material_cost != null || quotation.report_filename) {
      this.cost.set({
        job_card_id: quotation.job_card_id || null,
        job_number: quotation.job_number || '',
        customer_id: quotation.customer_id,
        customer_name: quotation.customer_name,
        customer_address: quotation.customer_address,
        customer_gst_number: quotation.customer_gst_number,
        report_filename: quotation.report_filename || '',
        particular: this.items[0]?.particular || '',
        quantity: Number(this.items[0]?.quantity || 1),
        unit: this.items[0]?.unit || 'NOS',
        rate: Number(this.items[0]?.rate || 0),
        amount: Number(this.items[0]?.rate || 0),
        material_weight_kg: Number(quotation.material_weight_kg || 0),
        material_cost: Number(quotation.material_cost || 0),
        cutting_cost: Number(quotation.cutting_cost || 0),
        punch_cost: Number(quotation.punch_cost || 0),
        bending_cost: Number(quotation.bending_cost || 0),
        total_job_cost: Number(this.items[0]?.rate || 0),
      });
    }
  }

  private payload(): QuotationPayload {
    return {
      customer_id: this.customerId,
      quotation_date: this.quotationDate,
      customer_name: this.customerName,
      customer_address: this.customerAddress,
      customer_gst_number: this.customerGst,
      payment_terms: this.paymentTerms,
      notes: this.notes,
      terms_and_conditions: this.terms,
      extra_amount: Number(this.extraAmount) || 0,
      discount_amount: Number(this.discountAmount) || 0,
      items: this.items.map((item) => ({
        particular: item.particular,
        quantity: Number(item.quantity),
        unit: item.unit || 'SET',
        rate: Number(item.rate),
      })),
    };
  }

  private today() {
    const date = new Date();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${date.getFullYear()}-${month}-${day}`;
  }
}
