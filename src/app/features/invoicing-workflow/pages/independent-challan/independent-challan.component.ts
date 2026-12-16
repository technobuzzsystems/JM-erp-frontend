import { Component, OnDestroy, OnInit, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { Subject, debounceTime, switchMap, takeUntil } from 'rxjs';
import { ApiService } from '../../../../core/services/api.service';
import { NotificationService } from '../../../../core/services/notification.service';
import {
  ChallanJobData,
  ChallanLineItem,
  ChallanPrintComponent,
} from '../../../dispatch-workflow/components/challan-print/challan-print.component';

interface ChallanVendorOption {
  id: number;
  vendor_code?: string;
  vendor_name: string;
  contact_person?: string | null;
  mobile?: string | null;
  email?: string | null;
  gst_number?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  status?: string;
}

interface IndependentChallanRecord extends ChallanJobData {
  id: number;
  challan_number: string;
  challan_date: string;
  vendor_id?: number | null;
  vendor_name?: string;
  vendor_address?: string | null;
  vendor_contact?: string | null;
  vendor_gst_number?: string | null;
  customer_id?: number | null;
  customer_name?: string;
  customer_contact?: string | null;
  driver_contact?: string | null;
  remarks?: string | null;
  created_at?: string;
}

@Component({
  selector: 'app-independent-challan',
  standalone: true,
  imports: [CommonModule, FormsModule, ChallanPrintComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    .print-only { display: none; }
    @media print {
      .no-print { display: none !important; }
      .print-only { display: block !important; }
    }
  `],
  template: `
    @if (!printTargetChallan()) {
      <div class="no-print space-y-6">
        <!-- Header -->
        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 class="text-xl font-bold text-slate-900">Delivery Challans</h1>
            <p class="text-xs text-slate-500 mt-0.5">
              Create and print independent Delivery Challans directly without a Job Card.
            </p>
          </div>

          <button type="button" (click)="openCreateModal()"
                  class="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-sm shadow-emerald-600/20 transition-all cursor-pointer">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
            </svg>
            <span>Create Delivery Challan</span>
          </button>
        </div>

        <!-- Search Bar -->
        <div class="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div class="relative w-full sm:w-80">
            <svg class="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input type="text"
                   [(ngModel)]="searchQuery"
                   (ngModelChange)="onSearchChange()"
                   placeholder="Search challan no, vendor, vehicle..."
                   class="w-full pl-9 pr-4 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 outline-none focus:bg-white focus:border-emerald-500 transition-all" />
          </div>
          <span class="text-xs text-slate-500 font-medium">
            Total: <strong class="text-slate-800">{{ total() }}</strong> Challans
          </span>
        </div>

        <!-- List Table -->
        <div class="bg-white border border-slate-200/80 rounded-2xl shadow-xs overflow-hidden">
          @if (loading()) {
            <div class="py-16 text-center text-slate-400 text-xs">
              <div class="inline-block animate-spin rounded-full h-5 w-5 border-2 border-slate-300 border-t-emerald-600 mb-2"></div>
              <p>Loading delivery challans...</p>
            </div>
          } @else if (!challans().length) {
            <div class="py-16 text-center text-slate-400 text-xs space-y-2">
              <p class="font-medium text-slate-500">No independent Delivery Challans created yet.</p>
              <p>Click "Create Delivery Challan" above to generate one.</p>
            </div>
          } @else {
            <div class="overflow-x-auto">
              <table class="w-full text-left text-xs border-collapse min-w-[720px]">
                <thead>
                  <tr class="bg-slate-50/80 text-slate-500 font-semibold border-b border-slate-200/80">
                    <th class="py-3.5 px-4">Challan No</th>
                    <th class="py-3.5 px-4">Date</th>
                    <th class="py-3.5 px-4">Vendor</th>
                    <th class="py-3.5 px-4">Vehicle No</th>
                    <th class="py-3.5 px-4">Items</th>
                    <th class="py-3.5 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100">
                  @for (ch of challans(); track ch.id) {
                    <tr class="hover:bg-slate-50/70 transition-colors">
                      <td class="py-3.5 px-4 font-bold text-emerald-700">
                        <button type="button" (click)="openPrintModal(ch)" class="hover:underline cursor-pointer text-left">
                          {{ ch.challan_number }}
                        </button>
                      </td>
                      <td class="py-3.5 px-4 text-slate-600">{{ ch.challan_date | date:'dd MMM yyyy' }}</td>
                      <td class="py-3.5 px-4 font-medium text-slate-900">
                        {{ ch.vendor_name || ch.customer_name || ch.customer?.company_name || ch.customer?.name || 'N/A' }}
                      </td>
                      <td class="py-3.5 px-4 text-slate-700">{{ ch.vehicle_number || '—' }}</td>
                      <td class="py-3.5 px-4 text-slate-600">
                        {{ ch.items?.length || 0 }} item{{ (ch.items?.length || 0) === 1 ? '' : 's' }}
                      </td>
                      <td class="py-3.5 px-4 text-right">
                        <button type="button" (click)="openPrintModal(ch)"
                                class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors cursor-pointer">
                          <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                          </svg>
                          <span>Print / PDF</span>
                        </button>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>

            @if (totalPages() > 1) {
              <div class="px-4 py-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span>Page {{ page() }} of {{ totalPages() }}</span>
                <div class="flex items-center gap-2">
                  <button type="button" [disabled]="page() <= 1" (click)="goToPage(page() - 1)"
                          class="px-3 py-1.5 rounded-lg border border-slate-200 disabled:opacity-40 hover:bg-slate-50">
                    Previous
                  </button>
                  <button type="button" [disabled]="page() >= totalPages()" (click)="goToPage(page() + 1)"
                          class="px-3 py-1.5 rounded-lg border border-slate-200 disabled:opacity-40 hover:bg-slate-50">
                    Next
                  </button>
                </div>
              </div>
            }
          }
        </div>
      </div>
    }

    <!-- Create Delivery Challan Modal -->
    @if (showCreateModal()) {
      <div class="no-print fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm overflow-y-auto">
        <div class="w-full max-w-3xl bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden my-6">
          <div class="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
            <div>
              <h2 class="text-base font-bold text-slate-900">Create Delivery Challan</h2>
              <p class="text-xs text-slate-500">Independent Delivery Challan (Accountant)</p>
            </div>
            <button type="button" (click)="closeCreateModal()" class="text-slate-400 hover:text-slate-700 p-1 cursor-pointer">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <form (ngSubmit)="submitChallan()" class="p-6 space-y-5 max-h-[80vh] overflow-y-auto text-xs">
            <!-- Vendor & Challan Date -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label class="block text-slate-600 font-semibold mb-1">Vendor <span class="text-rose-500">*</span></label>
                <select [(ngModel)]="form.vendor_id" name="vendor_id" (ngModelChange)="onVendorSelect($event)"
                        class="w-full p-2.5 rounded-xl bg-white border border-slate-200 outline-none focus:border-emerald-500">
                  <option value="">Select Vendor</option>
                  @for (v of vendors(); track v.id) {
                    <option [value]="v.id">{{ v.vendor_name }}</option>
                  }
                </select>
              </div>

              <div>
                <label class="block text-slate-600 font-semibold mb-1">Challan Date <span class="text-rose-500">*</span></label>
                <input type="date" [(ngModel)]="form.challan_date" name="challan_date"
                       class="w-full p-2.5 rounded-xl bg-white border border-slate-200 outline-none focus:border-emerald-500" />
              </div>

              <div>
                <label class="block text-slate-600 font-semibold mb-1">Vendor Name</label>
                <input type="text" [(ngModel)]="form.vendor_name" name="vendor_name" placeholder="Vendor name on challan"
                       class="w-full p-2.5 rounded-xl bg-white border border-slate-200 outline-none focus:border-emerald-500" />
              </div>

              <div>
                <label class="block text-slate-600 font-semibold mb-1">Vendor Contact Number</label>
                <input type="text" [(ngModel)]="form.vendor_contact" name="vendor_contact" placeholder="e.g. 9876543210"
                       class="w-full p-2.5 rounded-xl bg-white border border-slate-200 outline-none focus:border-emerald-500" />
              </div>

              <div>
                <label class="block text-slate-600 font-semibold mb-1">Vendor Address</label>
                <textarea rows="2" [(ngModel)]="form.vendor_address" name="vendor_address" placeholder="Vendor address"
                          class="w-full p-2.5 rounded-xl bg-white border border-slate-200 outline-none focus:border-emerald-500"></textarea>
              </div>

              <div>
                <label class="block text-slate-600 font-semibold mb-1">Delivery Address</label>
                <textarea rows="2" [(ngModel)]="form.delivery_address" name="delivery_address" placeholder="Delivery address (if different)"
                          class="w-full p-2.5 rounded-xl bg-white border border-slate-200 outline-none focus:border-emerald-500"></textarea>
              </div>
            </div>

            <!-- Challan Number & Transport -->
            <div class="pt-3 border-t border-slate-100 space-y-4">
              <div class="flex flex-col sm:flex-row sm:items-center gap-4">
                <label class="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                  <input type="checkbox" [(ngModel)]="form.auto_generate_challan" name="auto_generate_challan" class="rounded text-emerald-600" />
                  <span>Auto-generate Challan No (CHL-XXXXXX)</span>
                </label>

                @if (!form.auto_generate_challan) {
                  <input type="text" [(ngModel)]="form.challan_number" name="challan_number" placeholder="Enter Challan No"
                         class="flex-1 p-2.5 rounded-xl bg-white border border-slate-200 outline-none focus:border-emerald-500" />
                }
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label class="block text-slate-600 font-semibold mb-1">Vehicle Number <span class="text-rose-500">*</span></label>
                  <input type="text" [(ngModel)]="form.vehicle_number" name="vehicle_number" placeholder="e.g. MH12AB1234"
                         class="w-full p-2.5 rounded-xl bg-white border border-slate-200 outline-none focus:border-emerald-500" />
                </div>
                <div>
                  <label class="block text-slate-600 font-semibold mb-1">Driver Name</label>
                  <input type="text" [(ngModel)]="form.driver_name" name="driver_name" placeholder="Driver name"
                         class="w-full p-2.5 rounded-xl bg-white border border-slate-200 outline-none focus:border-emerald-500" />
                </div>
                <div>
                  <label class="block text-slate-600 font-semibold mb-1">Driver Contact Number</label>
                  <input type="text" [(ngModel)]="form.driver_contact" name="driver_contact" placeholder="Driver mobile"
                         class="w-full p-2.5 rounded-xl bg-white border border-slate-200 outline-none focus:border-emerald-500" />
                </div>
                <div>
                  <label class="block text-slate-600 font-semibold mb-1">Transporter Name</label>
                  <input type="text" [(ngModel)]="form.transporter_name" name="transporter_name" placeholder="Transport"
                         class="w-full p-2.5 rounded-xl bg-white border border-slate-200 outline-none focus:border-emerald-500" />
                </div>
                <div>
                  <label class="block text-slate-600 font-semibold mb-1">L.R. Number</label>
                  <input type="text" [(ngModel)]="form.lr_number" name="lr_number" placeholder="LR No"
                         class="w-full p-2.5 rounded-xl bg-white border border-slate-200 outline-none focus:border-emerald-500" />
                </div>
                <div>
                  <label class="block text-slate-600 font-semibold mb-1">P.O. No</label>
                  <input type="text" [(ngModel)]="form.po_number" name="po_number" placeholder="Optional PO No"
                         class="w-full p-2.5 rounded-xl bg-white border border-slate-200 outline-none focus:border-emerald-500" />
                </div>
              </div>
            </div>

            <!-- Line Items -->
            <div class="pt-3 border-t border-slate-100 space-y-3">
              <div class="flex items-center justify-between">
                <div>
                  <h3 class="font-bold text-slate-800">Items / Material Details</h3>
                  <p class="text-[11px] text-slate-500">Add one or more line items to print on the Delivery Challan.</p>
                </div>
                <button type="button" (click)="addItemRow()"
                        class="px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-semibold border border-emerald-200 cursor-pointer">
                  + Add Item
                </button>
              </div>

              <div class="space-y-2.5">
                @for (item of form.items; track $index) {
                  <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-12 gap-2 items-end">
                    <div class="col-span-12 sm:col-span-4">
                      <label class="block text-[10px] font-semibold text-slate-500 uppercase mb-1">Item / Product Description <span class="text-rose-500">*</span></label>
                      <input type="text" [(ngModel)]="item.description" [name]="'desc_' + $index" placeholder="e.g. Laser Cut Bracket"
                             class="w-full p-2 rounded-lg bg-white border border-slate-200 outline-none focus:border-emerald-500" />
                    </div>
                    <div class="col-span-12 sm:col-span-3">
                      <label class="block text-[10px] font-semibold text-slate-500 uppercase mb-1">Material Details</label>
                      <input type="text" [(ngModel)]="item.material_details" [name]="'mat_' + $index" placeholder="e.g. MS 5mm"
                             class="w-full p-2 rounded-lg bg-white border border-slate-200 outline-none focus:border-emerald-500" />
                    </div>
                    <div class="col-span-5 sm:col-span-2">
                      <label class="block text-[10px] font-semibold text-slate-500 uppercase mb-1">Quantity <span class="text-rose-500">*</span></label>
                      <input type="number" min="0.01" step="0.01" [(ngModel)]="item.quantity" [name]="'qty_' + $index" placeholder="Qty"
                             class="w-full p-2 rounded-lg bg-white border border-slate-200 outline-none focus:border-emerald-500" />
                    </div>
                    <div class="col-span-5 sm:col-span-2">
                      <label class="block text-[10px] font-semibold text-slate-500 uppercase mb-1">Unit</label>
                      <select [(ngModel)]="item.unit" [name]="'unit_' + $index"
                              class="w-full p-2 rounded-lg bg-white border border-slate-200 outline-none focus:border-emerald-500">
                        <option value="NOS">NOS</option>
                        <option value="PCS">PCS</option>
                        <option value="KG">KG</option>
                        <option value="SET">SET</option>
                        <option value="MTR">MTR</option>
                      </select>
                    </div>
                    <div class="col-span-2 sm:col-span-1 flex justify-end">
                      @if (form.items.length > 1) {
                        <button type="button" (click)="removeItemRow($index)" title="Remove item"
                                class="p-2 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg cursor-pointer">
                          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      }
                    </div>
                  </div>
                }
              </div>
            </div>

            <!-- Remarks -->
            <div>
              <label class="block text-slate-600 font-semibold mb-1">Remarks / Notes</label>
              <textarea rows="2" [(ngModel)]="form.remarks" name="remarks" placeholder="Optional remarks to print on challan"
                        class="w-full p-2.5 rounded-xl bg-white border border-slate-200 outline-none focus:border-emerald-500"></textarea>
            </div>

            <div class="flex justify-end gap-3 pt-3 border-t border-slate-100">
              <button type="button" (click)="closeCreateModal()"
                      class="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 font-semibold hover:bg-slate-50 cursor-pointer">
                Cancel
              </button>
              <button type="submit" [disabled]="saving()"
                      class="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold disabled:opacity-50 cursor-pointer">
                {{ saving() ? 'Generating...' : 'Save & Generate Challan' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }

    <!-- Full-Page Challan View & Print (Reusing exact existing A4 ChallanPrintComponent) -->
    @if (printTargetChallan()) {
      <div class="no-print space-y-4">
        <div class="bg-white border border-slate-200/80 rounded-2xl px-6 py-4 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div class="flex items-center gap-3">
            <button type="button" (click)="closePrintModal()"
                    class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
              <span>Back to Delivery Challans</span>
            </button>
            <div>
              <h1 class="text-base font-bold text-slate-900">Delivery Challan — {{ printTargetChallan()!.challan_number }}</h1>
              <p class="text-xs text-slate-500">Standard A4 Delivery Challan format</p>
            </div>
          </div>

          <button type="button" (click)="triggerPrint()"
                  class="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-sm shadow-emerald-600/20 cursor-pointer">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
            </svg>
            <span>Print / Download PDF</span>
          </button>
        </div>

        <div class="bg-slate-100 border border-slate-200/80 rounded-2xl p-6 flex justify-center overflow-x-auto">
          <div class="bg-white shadow-sm">
            <app-challan-print
              [job]="printTargetChallan()!"
              [challanInvoiceNumber]="printTargetChallan()!.challan_number">
            </app-challan-print>
          </div>
        </div>
      </div>

      <!-- Dedicated print-only root -->
      <div class="print-only">
        <app-challan-print
          [job]="printTargetChallan()!"
          [challanInvoiceNumber]="printTargetChallan()!.challan_number">
        </app-challan-print>
      </div>
    }
  `,
})
export class IndependentChallanComponent implements OnInit, OnDestroy {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly notification = inject(NotificationService);
  private readonly destroy$ = new Subject<void>();
  private readonly reload$ = new Subject<void>();
  private readonly search$ = new Subject<void>();

  challans = signal<IndependentChallanRecord[]>([]);
  vendors = signal<ChallanVendorOption[]>([]);
  loading = signal(false);
  saving = signal(false);
  total = signal(0);
  page = signal(1);
  limit = 25;
  totalPages = signal(1);
  searchQuery = '';

  showCreateModal = signal(false);
  printTargetChallan = signal<IndependentChallanRecord | null>(null);

  form = this.createEmptyForm();

  private createEmptyForm(): {
    vendor_id: string;
    vendor_name: string;
    vendor_address: string;
    vendor_contact: string;
    vendor_gst_number: string;
    delivery_address: string;
    challan_date: string;
    auto_generate_challan: boolean;
    challan_number: string;
    vehicle_number: string;
    driver_name: string;
    driver_contact: string;
    transporter_name: string;
    lr_number: string;
    po_number: string;
    remarks: string;
    items: ChallanLineItem[];
  } {
    return {
      vendor_id: '',
      vendor_name: '',
      vendor_address: '',
      vendor_contact: '',
      vendor_gst_number: '',
      delivery_address: '',
      challan_date: new Date().toISOString().slice(0, 10),
      auto_generate_challan: true,
      challan_number: '',
      vehicle_number: '',
      driver_name: '',
      driver_contact: '',
      transporter_name: '',
      lr_number: '',
      po_number: '',
      remarks: '',
      items: [{ description: '', material_details: '', quantity: '', unit: 'NOS' }],
    };
  }

  ngOnInit(): void {
    this.loadVendors();

    this.search$
      .pipe(debounceTime(300), takeUntil(this.destroy$))
      .subscribe(() => {
        this.page.set(1);
        this.reload$.next();
      });

    this.reload$
      .pipe(
        switchMap(() => {
          this.loading.set(true);
          const params: Record<string, string | number> = {
            page: this.page(),
            limit: this.limit,
          };
          if (this.searchQuery.trim()) {
            params['search'] = this.searchQuery.trim();
          }
          return this.api.get<{
            challans: IndependentChallanRecord[];
            total: number;
            page: number;
            totalPages: number;
          }>('delivery-challans', params);
        }),
        takeUntil(this.destroy$)
      )
      .subscribe({
        next: (res) => {
          this.challans.set(res?.challans ?? []);
          this.total.set(res?.total ?? 0);
          this.page.set(res?.page ?? 1);
          this.totalPages.set(res?.totalPages ?? 1);
          this.loading.set(false);
        },
        error: () => {
          this.loading.set(false);
          this.notification.error('Failed to load Delivery Challans.');
        },
      });

    this.reload$.next();

    if (this.route.snapshot.queryParamMap.get('create') === '1') {
      this.openCreateModal();
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  loadVendors(): void {
    this.api.get<{ vendors: ChallanVendorOption[] }>('delivery-challans/vendors').subscribe({
      next: (res) => this.vendors.set(res?.vendors ?? []),
      error: () => {},
    });
  }

  onSearchChange(): void {
    this.search$.next();
  }

  goToPage(nextPage: number): void {
    if (nextPage < 1 || nextPage > this.totalPages()) return;
    this.page.set(nextPage);
    this.reload$.next();
  }

  openCreateModal(): void {
    this.form = this.createEmptyForm();
    this.showCreateModal.set(true);
  }

  closeCreateModal(): void {
    this.showCreateModal.set(false);
  }

  onVendorSelect(vendorId: string): void {
    const selected = this.vendors().find((v) => String(v.id) === String(vendorId));
    if (!selected) return;
    const fullAddress = [selected.address, selected.city, selected.state]
      .map((part) => String(part ?? '').trim())
      .filter(Boolean)
      .join(', ');
    this.form.vendor_name = selected.vendor_name || '';
    this.form.vendor_address = fullAddress;
    this.form.delivery_address = fullAddress;
    this.form.vendor_contact = selected.mobile || '';
    this.form.vendor_gst_number = selected.gst_number || '';
  }

  addItemRow(): void {
    this.form.items.push({ description: '', material_details: '', quantity: '', unit: 'NOS' });
  }

  removeItemRow(index: number): void {
    if (this.form.items.length <= 1) return;
    this.form.items.splice(index, 1);
  }

  submitChallan(): void {
    if (!this.form.vendor_id) {
      this.notification.error('Please select a vendor.');
      return;
    }
    if (!this.form.challan_date || !this.form.vehicle_number.trim()) {
      this.notification.error('Challan Date and Vehicle Number are required.');
      return;
    }
    if (!this.form.auto_generate_challan && !this.form.challan_number.trim()) {
      this.notification.error('Enter a Challan Number or enable Auto-generate.');
      return;
    }

    const validItems = this.form.items.filter(
      (i) => String(i.description || '').trim() && Number(i.quantity) > 0
    );
    if (validItems.length === 0) {
      this.notification.error('Add at least one item with description and positive quantity.');
      return;
    }

    this.saving.set(true);
    this.api.post<IndependentChallanRecord>('delivery-challans', {
      ...this.form,
      vendor_id: Number(this.form.vendor_id),
      items: validItems,
    }).subscribe({
      next: (created) => {
        this.saving.set(false);
        this.showCreateModal.set(false);
        this.notification.success(`Delivery Challan ${created.challan_number} created.`);
        this.reload$.next();
        this.printTargetChallan.set(created);
      },
      error: (err) => {
        this.saving.set(false);
        this.notification.error(err?.error?.error || 'Failed to create Delivery Challan.');
      },
    });
  }

  openPrintModal(challan: IndependentChallanRecord): void {
    this.printTargetChallan.set(challan);
  }

  closePrintModal(): void {
    this.printTargetChallan.set(null);
  }

  triggerPrint(): void {
    window.print();
  }
}
