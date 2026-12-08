import { Component, inject, signal, computed, OnInit, OnDestroy, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, switchMap, debounceTime, takeUntil } from 'rxjs';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import { CustomerLedgerModalComponent } from '../../shared/components/customer-ledger-modal/customer-ledger-modal.component';
import { InvoiceDetailsModalComponent } from '../../shared/components/invoice-details-modal/invoice-details-modal.component';
import { CustomerPrivacyService } from '../../core/services/customer-privacy.service';
import { CustomerNamePipe } from '../../core/pipes/customer-name.pipe';
import { isAdminRole } from '../../core/constants/role.constants';


export interface CustomerMaterialRateItem {
  id?: number;
  material_id: number | '';
  material_name?: string;
  sub_category_id?: number | null | '';
  sub_category_name?: string;
  thickness_mm?: number | string | null;
  material_rate?: number | string | null;
  cutting_rate?: number | string | null;
  waterjet_cutting_rate?: number | string | null;
}

export interface MaterialSubCategoryOption {
  id: number;
  material_id: number;
  name: string;
  is_active: boolean;
}

export interface MaterialOptionItem {
  id: number;
  material_code: string;
  material_name: string;
  material_rate?: number | null;
  density: number;
  sub_categories?: MaterialSubCategoryOption[];
}

interface CustomerItem {
  id: number;
  customer_code: string;
  name: string;
  company_name: string;
  mobile: string;
  alternate_mobile?: string | null;
  email?: string;
  gst_number?: string;
  address?: string;
  outstanding_amount: number;
  cutting_rate?: string | null;
  material_rates?: CustomerMaterialRateItem[];
  is_blocked?: boolean;
  blocked_reason?: string | null;
}

interface LedgerInvoice {
  id: number;
  invoice_number: string;
  invoice_type: string;
  total_amount: number;
  status: string;
}

interface LedgerPayment {
  id: number;
  payment_code?: string;
  amount: number;
  payment_mode: string;
  reference_no?: string;
  payment_date: string;
}

interface CustomerLedgerResponse {
  customer: CustomerItem;
  invoices: LedgerInvoice[];
  payments: LedgerPayment[];
  outstanding_amount: number;
  pagination: {
    invoices: { total: number; page: number; limit: number; totalPages: number };
    payments: { total: number; page: number; limit: number; totalPages: number };
  };
}

interface CustomerListResponse {
  total: number;
  page: number;
  limit: number;
  totalPages?: number;
  customers: CustomerItem[];
}

@Component({
  selector: 'app-customers',
  standalone: true,
  imports: [CommonModule, FormsModule, CustomerLedgerModalComponent, InvoiceDetailsModalComponent, CustomerNamePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      
      <!-- Ledger Modal -->
      @if (selectedLedgerCustomerId()) {
        <app-customer-ledger-modal
          [customerId]="selectedLedgerCustomerId()!"
          (close)="closeLedger()"
          (viewInvoice)="openInvoice($event)"
          (paymentRecorded)="onLedgerPaymentRecorded()">
        </app-customer-ledger-modal>
      }

      <!-- Invoice Details & Payment Action Modal -->
      @if (selectedInvoiceId()) {
        <app-invoice-details-modal
          [invoiceId]="selectedInvoiceId()"
          [customerId]="selectedLedgerCustomerId()"
          (close)="closeInvoice()"
          (paymentRecorded)="onInvoicePaymentRecorded()">
        </app-invoice-details-modal>
      }


      <!-- Customers Directory List -->
      <div class="p-6 rounded-2xl bg-white border border-gray-200 shadow-sm rounded-2xl shadow-sm space-y-4">
        <!-- Search & filters -->
        <div class="flex flex-col sm:flex-row gap-3">
          <input type="text" 
                 [(ngModel)]="searchQuery" 
                 (ngModelChange)="onSearchChange()"
                 class="flex-1 px-4 py-3 rounded-xl bg-white/80 border border-gray-200 text-sm outline-none focus:border-emerald-500"
                 placeholder="🔍 Search customers by name, company, or contact...">
          <select [(ngModel)]="outstandingFilter" (ngModelChange)="onFilterChange()"
                  class="px-4 py-3 rounded-xl bg-white/80 border border-gray-200 text-sm outline-none">
            <option value="">All balances</option>
            <option value="true">Outstanding only</option>
            <option value="false">Cleared only</option>
          </select>
          <select [(ngModel)]="blockedFilter" (ngModelChange)="onFilterChange()"
                  class="px-4 py-3 rounded-xl bg-white/80 border border-gray-200 text-sm outline-none">
            <option value="">All status</option>
            <option value="true">Blocked only</option>
            <option value="false">Active only</option>
          </select>
          <select [(ngModel)]="sortBy" (ngModelChange)="onSortDropdownChange()"
                  class="px-4 py-3 rounded-xl bg-white/80 border border-gray-200 text-sm outline-none">
            <option value="created_at">Sort: Newest</option>
            <option value="company_name">Sort: Company</option>
            <option value="outstanding_amount">Sort: Outstanding</option>
            <option value="name">Sort: Contact</option>
          </select>
          <button *ngIf="isAdminUser()" type="button" (click)="toggleCustomerNames()"
                  [disabled]="privacy.saving()"
                  class="px-4 py-3 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 font-bold text-xs text-gray-700 disabled:opacity-60 shrink-0">
            {{ privacy.hideCustomerNames() ? 'Show customer names' : 'Hide customer names' }}
          </button>
          <button (click)="openAddModal()" 
                  class="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-bold text-xs text-white shadow-lg shadow-emerald-950/20 flex items-center justify-center gap-2 shrink-0">
            <span>➕</span> Add Customer
          </button>
        </div>

        <div class="overflow-x-auto">
          <table class="w-full text-left text-xs border-collapse">
                          <thead>
                <tr class="text-gray-500 border-b border-gray-200 dark:border-gray-200 text-xs">
                  <th class="py-3 px-3 cursor-pointer hover:bg-gray-100 transition-colors" (click)="onSort('created_at')">
                    Code / ID <span *ngIf="sortBy === 'created_at'" class="inline-block">{{ sortOrder === 'asc' ? '↑' : '↓' }}</span>
                  </th>
                  <th class="py-3 px-3 cursor-pointer hover:bg-gray-100 transition-colors" (click)="onSort('company_name')">
                    Company / Client Name <span *ngIf="sortBy === 'company_name'" class="inline-block">{{ sortOrder === 'asc' ? '↑' : '↓' }}</span>
                  </th>
                  <th class="py-3 px-3 cursor-pointer hover:bg-gray-100 transition-colors" (click)="onSort('mobile')">
                    Mobile <span *ngIf="sortBy === 'mobile'" class="inline-block">{{ sortOrder === 'asc' ? '↑' : '↓' }}</span>
                  </th>
                  <th class="py-3 px-3 cursor-pointer hover:bg-gray-100 transition-colors" (click)="onSort('outstanding_amount')">
                    Outstanding <span *ngIf="sortBy === 'outstanding_amount'" class="inline-block">{{ sortOrder === 'asc' ? '↑' : '↓' }}</span>
                  </th>
                  <th class="py-3 px-3 text-right">Actions</th>
                </tr>
              </thead>
            <tbody>
              <tr *ngFor="let c of customers(); trackBy: trackCustomer"
                  class="border-b border-gray-200 dark:border-gray-200 hover:bg-gray-50/50 dark:hover:bg-gray-100/50 transition-all cursor-pointer"
                  (click)="viewCustomer(c.id)">
                <td class="py-4 px-3 font-mono text-emerald-400">
                  <div>{{ c.customer_code }}</div>
                </td>
                <td class="py-4 px-3">
                  <div class="font-semibold text-gray-900 flex items-center gap-2">
                    <span>{{ c.company_name | customerName }}</span>
                    <span *ngIf="c.is_blocked"
                          class="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[10px] font-bold uppercase">
                      Blocked
                    </span>
                  </div>
                  <div class="text-[10px] text-gray-500">{{ c.name | customerName }}</div>
                </td>
                <td class="py-4 px-3">{{ c.mobile }}</td>
                <td class="py-4 px-3 font-semibold" [ngClass]="c.outstanding_amount > 0 ? 'text-amber-500' : 'text-gray-500'">
                  ₹{{ c.outstanding_amount | number:'1.2-2' }}
                </td>
                <td class="py-4 px-3 text-right space-x-2">
                  <button type="button" title="Ledger"
                          (click)="viewLedger(c.id); $event.stopPropagation()"
                          class="p-2 bg-emerald-500/10 hover:bg-emerald-500 text-emerald-500 hover:text-white rounded-lg transition-all inline-flex items-center justify-center">
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"></path></svg>
                  </button>
                  <button type="button" title="Edit"
                          (click)="openEditModal(c); $event.stopPropagation()"
                          class="p-2 bg-blue-500/10 hover:bg-blue-500 text-blue-500 hover:text-white rounded-lg transition-all inline-flex items-center justify-center">
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path></svg>
                  </button>
                  <button type="button" title="Delete"
                          (click)="promptDeleteCustomer(c.id); $event.stopPropagation()"
                          class="p-2 bg-rose-500/10 hover:bg-rose-500 text-rose-500 hover:text-white rounded-lg transition-all inline-flex items-center justify-center">
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                  </button>
                </td>
              </tr>
              <tr *ngIf="!loading() && !customers().length">
                <td colspan="5" class="text-center py-6 text-gray-500">No customers found.</td>
              </tr>
              <tr *ngIf="loading()">
                <td colspan="5" class="text-center py-6 text-gray-500">Loading customers...</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div *ngIf="total() > 0" class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-2 text-xs text-gray-500">
          <div class="flex flex-wrap items-center gap-3">
            <span>Showing {{ pageRangeStart() }}–{{ pageRangeEnd() }} of {{ total() }} customers</span>
            <label class="flex items-center gap-1.5">
              <span>Per page</span>
              <select [ngModel]="pageSize()" (ngModelChange)="onPageSizeChange($event)"
                      class="px-2 py-1.5 rounded-lg bg-white border border-gray-200 text-xs outline-none">
                <option *ngFor="let size of pageSizeOptions" [ngValue]="size">{{ size }}</option>
              </select>
            </label>
          </div>
          <div class="flex items-center gap-2">
            <button type="button" [disabled]="pageIndex() === 0 || loading()" (click)="goToPage(0)"
                    class="px-3 py-1.5 rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-gray-100">First</button>
            <button type="button" [disabled]="pageIndex() === 0 || loading()" (click)="goToPage(pageIndex() - 1)"
                    class="px-3 py-1.5 rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-gray-100">Prev</button>
            <span class="font-medium text-gray-700">Page {{ pageIndex() + 1 }} / {{ totalPages() }}</span>
            <button type="button" [disabled]="pageIndex() + 1 >= totalPages() || loading()" (click)="goToPage(pageIndex() + 1)"
                    class="px-3 py-1.5 rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-gray-100">Next</button>
            <button type="button" [disabled]="pageIndex() + 1 >= totalPages() || loading()" (click)="goToPage(totalPages() - 1)"
                    class="px-3 py-1.5 rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-gray-100">Last</button>
          </div>
        </div>
      </div>

      <!-- Create Customer Modal -->
      <div *ngIf="showCreateModal()" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
        <div class="w-full max-w-2xl p-6 rounded-2xl bg-white border border-gray-200 shadow-xl max-h-[90vh] overflow-y-auto space-y-4">
          <h3 class="font-bold text-lg border-b border-gray-200 pb-3">{{ editCustomerId ? 'Edit Customer' : 'Register New Customer' }}</h3>
          
          <form #customerForm="ngForm" (ngSubmit)="customerForm.form.valid ? onSaveCustomer() : customerForm.form.markAllAsTouched()" class="space-y-4 text-xs">
            <div class="grid grid-cols-2 gap-4">
              <div>
                <label class="block text-gray-500 mb-1">Company Name <span class="text-rose-500">*</span></label>
                <input type="text" [(ngModel)]="newCompany" name="newCompany" required #companyCtrl="ngModel" 
                       class="w-full p-2.5 rounded-lg bg-white border outline-none"
                       [ngClass]="companyCtrl.invalid && companyCtrl.touched ? 'border-rose-500' : 'border-gray-200 focus:border-emerald-500'">
                <div *ngIf="companyCtrl.invalid && companyCtrl.touched" class="text-rose-500 mt-1 text-[10px]">
                  Enter company name
                </div>
              </div>
              <div>
                <label class="block text-gray-500 mb-1">Contact Person</label>
                <input type="text" [(ngModel)]="newName" name="newName" class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none focus:border-emerald-500">
              </div>
            </div>

            <div class="grid grid-cols-2 gap-4">
              <div>
                <label class="block text-gray-500 mb-1">Mobile <span class="text-rose-500">*</span></label>
                <input type="text" [(ngModel)]="newMobile" name="newMobile" required pattern="^[0-9]{10}$" maxlength="10" #mobileCtrl="ngModel"
                       (input)="newMobile = newMobile.replace(/[^0-9]/g, '').slice(0, 10)"
                       placeholder="10-digit mobile (e.g. 9876543210)"
                       class="w-full p-2.5 rounded-lg bg-white border outline-none transition-colors"
                       [ngClass]="mobileCtrl.invalid && mobileCtrl.touched ? 'border-rose-500 focus:border-rose-500 ring-1 ring-rose-500/20' : 'border-gray-200 focus:border-emerald-500'">
                <div *ngIf="mobileCtrl.invalid && mobileCtrl.touched" class="text-rose-500 mt-1 text-[10px] font-medium">
                  Please enter a valid 10-digit mobile number
                </div>
              </div>
              <div>
                <label class="block text-gray-500 mb-1">Alternate Mobile</label>
                <input type="text" [(ngModel)]="newAlternateMobile" name="newAlternateMobile" pattern="^[0-9]{10}$" maxlength="10" #altMobileCtrl="ngModel"
                       (input)="newAlternateMobile = newAlternateMobile.replace(/[^0-9]/g, '').slice(0, 10)"
                       placeholder="10-digit mobile (e.g. 9876543210)"
                       class="w-full p-2.5 rounded-lg bg-white border outline-none transition-colors"
                       [ngClass]="altMobileCtrl.invalid && altMobileCtrl.touched && newAlternateMobile ? 'border-rose-500 focus:border-rose-500 ring-1 ring-rose-500/20' : 'border-gray-200 focus:border-emerald-500'">
                <div *ngIf="altMobileCtrl.invalid && altMobileCtrl.touched && newAlternateMobile" class="text-rose-500 mt-1 text-[10px] font-medium">
                  Please enter a valid 10-digit mobile number
                </div>
              </div>
            </div>

            <div class="grid grid-cols-2 gap-4">
              <div>
                <label class="block text-gray-500 mb-1">Email</label>
                <input type="email" [(ngModel)]="newEmail" name="newEmail" pattern="^[a-zA-Z0-9._%+\\-]+@[a-zA-Z0-9.\\-]+\\.[a-zA-Z]{2,}$" #emailCtrl="ngModel"
                       class="w-full p-2.5 rounded-lg bg-white border outline-none"
                       [ngClass]="emailCtrl.invalid && emailCtrl.touched ? 'border-rose-500' : 'border-gray-200 focus:border-emerald-500'">
                <div *ngIf="emailCtrl.invalid && emailCtrl.touched" class="text-rose-500 mt-1 text-[10px]">
                  Correct email format
                </div>
              </div>
              <div>
                <label class="block text-gray-500 mb-1">GST Number</label>
                <input type="text" [(ngModel)]="newGST" name="newGST" class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none focus:border-emerald-500">
              </div>
            </div>

            <div>
              <label class="block text-gray-500 mb-1">Address</label>
              <textarea [(ngModel)]="newAddress" name="newAddress" rows="3" class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none focus:border-emerald-500"></textarea>
            </div>

            @if (canManageCustomerRate()) {
              <div class="space-y-3 pt-3 border-t border-gray-100">
                <div class="flex items-center justify-between">
                  <div>
                    <p class="text-xs font-bold text-gray-800">Customer Material & Rate Configuration</p>
                    <p class="text-[11px] text-gray-500">Set material-specific rates and cutting rates for this customer.</p>
                  </div>
                  <button type="button" (click)="addMaterialRateRow()"
                          class="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-lg text-xs font-semibold flex items-center gap-1 border border-emerald-200 transition-colors">
                    <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"></path></svg>
                    Add Material
                  </button>
                </div>

                @if (customerMaterialRates.length === 0) {
                  <div class="p-3 bg-gray-50 border border-dashed border-gray-200 rounded-xl text-center text-gray-400 text-xs">
                    No customer-specific materials configured. Click "+ Add Material" to configure.
                  </div>
                } @else {
                  <div class="space-y-2.5">
                    @for (row of customerMaterialRates; track $index) {
                      <div class="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                        <div class="grid grid-cols-12 gap-2 items-center">
                          <!-- Material Select -->
                          <div class="col-span-12 sm:col-span-4">
                            <label class="block text-[10px] font-semibold text-gray-500 uppercase tracking-wider mb-1">Material <span class="text-rose-500">*</span></label>
                            <select [(ngModel)]="row.material_id" [name]="'mat_' + $index" (ngModelChange)="onMaterialChanged(row)"
                                    class="w-full p-2 text-xs rounded-lg bg-white border border-gray-200 outline-none focus:border-emerald-500">
                              <option value="">Select Material</option>
                              @for (mat of availableMaterials(); track mat.id) {
                                <option [value]="mat.id">{{ mat.material_name }}</option>
                              }
                            </select>
                          </div>

                          <!-- Sub Category Select -->
                          <div class="col-span-6 sm:col-span-4">
                            <label class="block text-[10px] font-semibold text-gray-500 uppercase tracking-wider mb-1">Sub-Category</label>
                            <select [(ngModel)]="row.sub_category_id" [name]="'sub_' + $index"
                                    [disabled]="getSubCategoriesForMaterial(row.material_id).length === 0"
                                    class="w-full p-2 text-xs rounded-lg bg-white border border-gray-200 outline-none focus:border-emerald-500 disabled:bg-gray-100 disabled:text-gray-400">
                              <option [ngValue]="null">All / None</option>
                              @for (sub of getSubCategoriesForMaterial(row.material_id); track sub.id) {
                                <option [ngValue]="sub.id">{{ sub.name }}</option>
                              }
                            </select>
                          </div>

                          <!-- Thickness mm -->
                          <div class="col-span-6 sm:col-span-4">
                            <label class="block text-[10px] font-semibold text-gray-500 uppercase tracking-wider mb-1">Thk (mm)</label>
                            <input type="number" step="0.1" min="0.1" [(ngModel)]="row.thickness_mm" [name]="'thk_' + $index"
                                    placeholder="All / 2"
                                    class="w-full p-2 text-xs rounded-lg bg-white border border-gray-200 outline-none focus:border-emerald-500" />
                          </div>

                          <!-- Material Rate (₹/kg) -->
                          <div class="col-span-4 sm:col-span-4">
                            <label class="block text-[10px] font-semibold text-gray-500 uppercase tracking-wider mb-1">Mat Rate (₹/kg)</label>
                            <input type="number" step="0.01" min="0" [(ngModel)]="row.material_rate" [name]="'mat_rate_' + $index"
                                    placeholder="e.g. 450"
                                    class="w-full p-2 text-xs rounded-lg bg-white border border-gray-200 outline-none focus:border-emerald-500" />
                          </div>

                          <!-- Cutting Rate (₹/mm×thk) -->
                          <div class="col-span-4 sm:col-span-4">
                            <label class="block text-[10px] font-semibold text-gray-500 uppercase tracking-wider mb-1">Cut Rate (Laser)</label>
                            <input type="number" step="0.001" min="0" [(ngModel)]="row.cutting_rate" [name]="'cut_rate_' + $index"
                                    placeholder="e.g. 0.015"
                                    class="w-full p-2 text-xs rounded-lg bg-white border border-gray-200 outline-none focus:border-emerald-500" />
                          </div>

                          <!-- Cutting Rate (Waterjet) -->
                          <div class="col-span-4 sm:col-span-4">
                            <label class="block text-[10px] font-semibold text-gray-500 uppercase tracking-wider mb-1">Cut Rate (Waterjet)</label>
                            <input type="number" step="0.001" min="0" [(ngModel)]="row.waterjet_cutting_rate" [name]="'wj_cut_rate_' + $index"
                                    placeholder="e.g. 0.05"
                                    class="w-full p-2 text-xs rounded-lg bg-white border border-gray-200 outline-none focus:border-emerald-500" />
                          </div>

                          <!-- Delete button -->
                          <div class="col-span-2 sm:col-span-12 flex justify-end">
                            <button type="button" (click)="removeMaterialRateRow($index)"
                                    class="text-rose-500 hover:text-rose-700 p-1 rounded hover:bg-rose-50 text-xs flex items-center gap-1">
                              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                              <span>Remove</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    }
                  </div>
                }
              </div>
            }

            <div class="flex justify-end gap-3 pt-3">
              <button type="button" (click)="showCreateModal.set(false)" class="px-4 py-2 border border-gray-200 rounded-lg hover:bg-gray-50 font-semibold">Cancel</button>
              <button type="submit" class="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 rounded-lg font-bold text-white">Save</button>
            </div>
          </form>
        </div>
      </div>

      <!-- Delete Confirmation Modal -->
      <div *ngIf="deleteConfirmId() !== null" class="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
        <div class="w-full max-w-sm p-6 bg-white border border-gray-200 shadow-sm rounded-2xl flex flex-col items-center text-center">
          <div class="w-16 h-16 bg-rose-100 text-rose-600 rounded-full flex items-center justify-center mb-4">
            <svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path></svg>
          </div>
          <h3 class="font-bold text-gray-900 text-xl mb-2">Delete Customer</h3>
          <p class="text-gray-500 text-sm mb-6">Are you sure you want to delete this customer? This action cannot be undone.</p>
          <div class="flex gap-3 w-full">
            <button type="button" (click)="closeDeleteModals()" [disabled]="deleting()" class="flex-1 px-4 py-2.5 border border-gray-200 text-gray-700 hover:bg-gray-50 rounded-lg font-semibold transition-all text-sm disabled:opacity-50">Cancel</button>
            <button type="button" (click)="confirmDelete()" [disabled]="deleting()" class="flex-1 px-4 py-2.5 bg-rose-600 hover:bg-rose-500 text-white rounded-lg font-bold shadow-lg shadow-rose-600/20 transition-all text-sm disabled:opacity-50">
              {{ deleting() ? 'Deleting...' : 'Delete' }}
            </button>
          </div>
        </div>
      </div>

      <!-- Cannot Delete Modal -->
      <div *ngIf="deleteBlockedMessage()" class="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
        <div class="w-full max-w-md p-6 bg-white border border-gray-200 shadow-sm rounded-2xl flex flex-col items-center text-center">
          <div class="w-16 h-16 bg-amber-100 text-amber-600 rounded-full flex items-center justify-center mb-4">
            <span class="material-symbols-outlined text-[32px]">link_off</span>
          </div>
          <h3 class="font-bold text-gray-900 text-xl mb-2">Cannot Delete Customer</h3>
          <p class="text-gray-600 text-sm mb-6 leading-relaxed">{{ deleteBlockedMessage() }}</p>
          <button type="button" (click)="closeDeleteModals()"
                  class="w-full px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg font-bold transition-all text-sm">
            OK
          </button>
        </div>
      </div>

    </div>
  `
})
export class CustomersComponent implements OnInit, OnDestroy {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  readonly privacy = inject(CustomerPrivacyService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly notification = inject(NotificationService);
  private readonly destroy$ = new Subject<void>();
  private readonly search$ = new Subject<void>();
  private readonly reload$ = new Subject<void>();

  customers = signal<CustomerItem[]>([]);
  selectedLedgerCustomerId = signal<number | null>(null);
  searchQuery = '';
  outstandingFilter = '';
  blockedFilter = '';
  sortBy = 'created_at';
  sortOrder: 'asc' | 'desc' = 'desc';
  readonly pageSizeOptions = [5, 10, 25, 50];
  showCreateModal = signal<boolean>(false);
  deleteConfirmId = signal<number | null>(null);
  deleteBlockedMessage = signal<string | null>(null);
  deleting = signal(false);
  loading = signal(false);
  total = signal(0);
  pageIndex = signal(0);
  pageSize = signal(25);
  totalPages = computed(() => Math.max(1, Math.ceil(this.total() / this.pageSize()) || 1));
  pageRangeStart = computed(() => this.total() === 0 ? 0 : this.pageIndex() * this.pageSize() + 1);
  pageRangeEnd = computed(() => Math.min(this.total(), (this.pageIndex() + 1) * this.pageSize()));

  // New customer form variables
  editCustomerId: number | null = null;
  newCompany = '';
  newName = '';
  newMobile = '';
  newAlternateMobile = '';
  newEmail = '';
  newGST = '';
  newAddress = '';
  newRates: Record<'cutting_rate', string> = {
    cutting_rate: '',
  };
  readonly rateFields = [
    { key: 'cutting_rate' as const, label: 'Cutting Rate (₹ per mm × thickness)', placeholder: 'e.g. 0.015' },
  ];

  
  availableMaterials = signal<MaterialOptionItem[]>([]);
  customerMaterialRates: CustomerMaterialRateItem[] = [];

  loadMaterials() {
    this.api.get<{ materials: MaterialOptionItem[] }>('materials?limit=1000').subscribe({
      next: (res) => {
        this.availableMaterials.set(res?.materials || []);
      },
      error: (err) => console.error('Failed to load materials:', err)
    });
  }

  getSubCategoriesForMaterial(materialId: number | ''): MaterialSubCategoryOption[] {
    if (!materialId) return [];
    const mat = this.availableMaterials().find(m => m.id === Number(materialId));
    return mat?.sub_categories?.filter(s => s.is_active !== false) || [];
  }

  addMaterialRateRow() {
    this.customerMaterialRates.push({
      material_id: '',
      sub_category_id: null,
      thickness_mm: '',
      material_rate: '',
      cutting_rate: '',
      waterjet_cutting_rate: '',
    });
  }

  removeMaterialRateRow(index: number) {
    this.customerMaterialRates.splice(index, 1);
  }

  onMaterialChanged(row: CustomerMaterialRateItem) {
    row.sub_category_id = null;
    const mat = this.availableMaterials().find(m => m.id === Number(row.material_id));
    if (mat && mat.material_rate != null && (!row.material_rate || row.material_rate === '')) {
      row.material_rate = mat.material_rate;
    }
  }

  canManageCustomerRate(): boolean {
    return this.auth.hasPermission('customers.rate.manage');
  }

  // Invoice & Payment State
  selectedInvoiceId = signal<number | null>(null);

  ngOnInit() {
    const fetchCustomers = () => {
      this.loading.set(true);
      return this.api.get<CustomerListResponse>('customers', this.buildQueryParams());
    };

    this.search$
      .pipe(debounceTime(300), switchMap(fetchCustomers), takeUntil(this.destroy$))
      .subscribe(this.handleCustomerResponse());

    this.reload$
      .pipe(switchMap(fetchCustomers), takeUntil(this.destroy$))
      .subscribe(this.handleCustomerResponse());

    this.loadCustomers();
    this.loadMaterials();

    const isBlocked = this.route.snapshot.queryParamMap.get('is_blocked');
    if (isBlocked === 'true') {
      this.blockedFilter = 'true';
      this.onFilterChange();
    }

    const ledgerId = this.route.snapshot.queryParamMap.get('ledger');
    if (ledgerId) {
      this.viewLedger(parseInt(ledgerId, 10));
    }
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private handleCustomerResponse() {
    return {
      next: (res: CustomerListResponse) => {
        const total = res.total ?? 0;
        const limit = res.limit ?? this.pageSize();
        const page = Math.max(1, res.page ?? 1);
        const lastPage = Math.max(1, res.totalPages ?? (Math.ceil(total / (limit || 1)) || 1));

        if (total > 0 && page > lastPage) {
          this.pageIndex.set(lastPage - 1);
          this.pageSize.set(limit);
          this.reload$.next();
          return;
        }

        this.customers.set(res.customers ?? []);
        this.total.set(total);
        this.pageIndex.set(page - 1);
        this.pageSize.set(limit);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.notification.error('Failed to load customers.');
      },
    };
  }

  buildQueryParams() {
    const params: Record<string, string | number> = {
      page: this.pageIndex() + 1,
      limit: this.pageSize(),
      sortBy: this.sortBy,
      sortOrder: this.sortOrder.toUpperCase(),
    };
    if (this.searchQuery.trim()) {
      params['search'] = this.searchQuery.trim();
    }
    if (this.outstandingFilter) {
      params['has_outstanding'] = this.outstandingFilter;
    }
    if (this.blockedFilter) {
      params['is_blocked'] = this.blockedFilter;
    }
    return params;
  }

  onSortDropdownChange() {
    if (this.sortBy === 'created_at' || this.sortBy === 'outstanding_amount') {
      this.sortOrder = 'desc';
    } else {
      this.sortOrder = 'asc';
    }
    this.onFilterChange();
  }

  onSort(column: string) {
    if (this.sortBy === column) {
      this.sortOrder = this.sortOrder === 'asc' ? 'desc' : 'asc';
    } else {
      this.sortBy = column;
      this.sortOrder = 'asc';
    }
    this.pageIndex.set(0);
    this.reload$.next();
  }

  onFilterChange() {
    this.pageIndex.set(0);
    this.reload$.next();
  }

  onSearchChange() {
    this.pageIndex.set(0);
    this.search$.next();
  }

  onPageSizeChange(size: number | string) {
    const nextSize = Number(size);
    if (!Number.isFinite(nextSize) || nextSize === this.pageSize()) return;
    this.pageSize.set(nextSize);
    this.pageIndex.set(0);
    this.reload$.next();
  }

  goToPage(index: number) {
    const next = Math.min(this.totalPages() - 1, Math.max(0, index));
    if (next === this.pageIndex()) return;
    this.pageIndex.set(next);
    this.reload$.next();
  }

  loadCustomers(debounced = false) {
    if (debounced) {
      this.search$.next();
      return;
    }
    this.reload$.next();
  }

  trackCustomer(_index: number, customer: CustomerItem): number {
    return customer.id;
  }

  trackInvoice(_index: number, invoice: LedgerInvoice): number {
    return invoice.id;
  }

  viewCustomer(id: number): void {
    this.router.navigate(['/customers', id]);
  }

  viewLedger(id: number): void {
    this.selectedLedgerCustomerId.set(id);
  }

  closeLedger(): void {
    this.selectedLedgerCustomerId.set(null);
  }

  onLedgerPaymentRecorded(): void {
    this.reload$.next();
  }

  isAdminUser(): boolean {
    return isAdminRole(this.auth.currentUser());
  }

  toggleCustomerNames(): void {
    const next = !this.privacy.hideCustomerNames();
    this.privacy.setHidden(next).subscribe({
      next: () => {
        this.notification.success(
          next
            ? 'Customer names are hidden. Initials are shown instead.'
            : 'Customer names are visible again.'
        );
      },
      error: () => this.notification.error('Could not update customer name visibility.'),
    });
  }

  openAddModal() {
    this.editCustomerId = null;
    this.newCompany = '';
    this.newName = '';
    this.newMobile = '';
    this.newAlternateMobile = '';
    this.newEmail = '';
    this.newGST = '';
    this.newAddress = '';
    this.newRates = {
      cutting_rate: '',
    };
    this.customerMaterialRates = [];
    this.showCreateModal.set(true);
  }

  openEditModal(c: CustomerItem) {
    this.editCustomerId = c.id;
    this.newCompany = c.company_name;
    this.newName = c.name || '';
    this.newMobile = c.mobile;
    this.newAlternateMobile = c.alternate_mobile || '';
    this.newEmail = c.email || '';
    this.newGST = c.gst_number || '';
    this.newAddress = c.address || '';
    this.newRates = {
      cutting_rate: c.cutting_rate ?? '',
    };
    this.customerMaterialRates = [];
    this.showCreateModal.set(true);

    if (this.canManageCustomerRate()) {
      this.api.get<any>(`customers/${c.id}`).subscribe({
        next: (res) => {
          const cust = res?.customer || res;
          if (cust?.material_rates && Array.isArray(cust.material_rates)) {
            this.customerMaterialRates = cust.material_rates.map((mr: any) => ({
              id: mr.id,
              material_id: mr.material_id,
              material_name: mr.material_name,
              sub_category_id: mr.sub_category_id ?? null,
              sub_category_name: mr.sub_category_name,
              thickness_mm: mr.thickness_mm ?? '',
              material_rate: mr.material_rate ?? '',
              cutting_rate: mr.cutting_rate ?? '',
              waterjet_cutting_rate: mr.waterjet_cutting_rate ?? '',
            }));
          }
        },
        error: () => {}
      });
    }
  }

  promptDeleteCustomer(id: number) {
    this.deleteBlockedMessage.set(null);
    this.deleteConfirmId.set(id);
  }

  closeDeleteModals() {
    this.deleteConfirmId.set(null);
    this.deleteBlockedMessage.set(null);
    this.deleting.set(false);
  }

  confirmDelete() {
    const id = this.deleteConfirmId();
    if (!id || this.deleting()) return;

    this.deleting.set(true);
    this.api.delete(`customers/${id}`).subscribe({
      next: () => {
        this.deleting.set(false);
        this.closeDeleteModals();
        this.notification.success('Customer deleted successfully!');
        this.loadCustomers();
      },
      error: (err: any) => {
        this.deleting.set(false);
        this.deleteConfirmId.set(null);
        const msg = err?.error?.error || 'Unable to delete this customer.';
        this.deleteBlockedMessage.set(msg);
      }
    });
  }

  onSaveCustomer() {
    if (!this.newCompany || !this.newMobile) {
      this.notification.error('Please fill in all required fields.');
      return;
    }

    if (!/^\d{10}$/.test(this.newMobile)) {
      this.notification.error('Please enter a valid 10-digit mobile number.');
      return;
    }

    if (this.newAlternateMobile && !/^\d{10}$/.test(this.newAlternateMobile)) {
      this.notification.error('Please enter a valid 10-digit alternate mobile number.');
      return;
    }

    if (this.newEmail && !/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(this.newEmail)) {
      this.notification.error('Correct email format required.');
      return;
    }

    const payload: Record<string, unknown> = {
      name: this.newName,
      company_name: this.newCompany,
      mobile: this.newMobile,
      alternate_mobile: this.newAlternateMobile,
      email: this.newEmail,
      gst_number: this.newGST,
      address: this.newAddress,
    };

    if (this.canManageCustomerRate()) {
      if (this.editCustomerId && this.newRates.cutting_rate) {
        payload['cutting_rate'] = this.newRates.cutting_rate.trim() || null;
      }

      payload['material_rates'] = this.customerMaterialRates
        .filter(r => r.material_id !== '' && r.material_id != null)
        .map(r => ({
          material_id: Number(r.material_id),
          sub_category_id: (r.sub_category_id !== null && r.sub_category_id !== '') ? Number(r.sub_category_id) : null,
          thickness_mm: (r.thickness_mm !== '' && r.thickness_mm != null) ? Number(r.thickness_mm) : null,
          material_rate: (r.material_rate !== '' && r.material_rate != null) ? Number(r.material_rate) : null,
          cutting_rate: (r.cutting_rate !== '' && r.cutting_rate != null) ? Number(r.cutting_rate) : null,
          waterjet_cutting_rate: (r.waterjet_cutting_rate !== '' && r.waterjet_cutting_rate != null) ? Number(r.waterjet_cutting_rate) : null,
        }));
    }

    if (this.editCustomerId) {
      this.api.put<any>(`customers/${this.editCustomerId}`, payload).subscribe({
        next: () => {
          this.notification.success('Customer updated successfully!');
          this.showCreateModal.set(false);
          this.loadCustomers();
        },
        error: (err) => this.notification.error(err?.error?.error || 'Error updating customer.')
      });
    } else {
      this.api.post<any>('customers', payload).subscribe({
        next: () => {
          this.notification.success('Customer registered successfully!');
          this.showCreateModal.set(false);
          this.loadCustomers();
        },
        error: (err) => this.notification.error(err?.error?.error || 'Error registering customer.')
      });
    }
  }

  // --- Invoice Viewing and Payment Modal Handlers ---
  
  openInvoice(invoiceId: number) {
    this.selectedInvoiceId.set(invoiceId);
  }

  closeInvoice() {
    this.selectedInvoiceId.set(null);
  }

  onInvoicePaymentRecorded() {
    // Refresh customers to update global outstanding balances
    this.reload$.next();
  }
}
