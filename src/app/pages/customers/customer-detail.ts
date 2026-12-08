import { Component, OnDestroy, OnInit, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, debounceTime, switchMap, takeUntil } from 'rxjs';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import { EmailAdminService } from '../../features/email/services/email-admin.service';
import { isAdminRole } from '../../core/constants/role.constants';
import { CustomerLedgerModalComponent } from '../../shared/components/customer-ledger-modal/customer-ledger-modal.component';
import { InvoiceDetailsModalComponent } from '../../shared/components/invoice-details-modal/invoice-details-modal.component';
import { CustomerNamePipe } from '../../core/pipes/customer-name.pipe';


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

interface CustomerDetail {
  id: number;
  customer_code: string;
  name: string;
  company_name: string;
  contact_person?: string;
  mobile: string;
  alternate_mobile?: string | null;
  email?: string;
  gst_number?: string;
  address?: string;
  outstanding_amount: number;
  credit_balance?: number;
  cutting_rate?: string | null;
  material_rates?: CustomerMaterialRateItem[];
  is_blocked?: boolean;
  blocked_at?: string | null;
  blocked_reason?: string | null;
  created_at?: string;
}

interface CustomerJob {
  id: number;
  job_number: string;
  status: string;
  material_name: string;
  thickness_mm: number;
  job_date?: string;
  job_qty?: number | null;
  billing_date?: string;
  date_of_dispatch?: string;
  created_at?: string;
}

interface CustomerJobsResponse {
  customer_id: number;
  total: number;
  page: number;
  limit: number;
  jobCards: CustomerJob[];
}

interface LedgerInvoice {
  id: number;
  invoice_number: string;
  invoice_type: string;
  total_amount: number;
  status: string;
  invoice_date?: string;
}

interface LedgerPayment {
  id: number;
  payment_code?: string;
  amount: number;
  payment_mode: string;
  reference_no?: string;
  payment_date?: string;
}

interface CustomerLedgerResponse {
  invoices: LedgerInvoice[];
  payments: LedgerPayment[];
  outstanding_amount?: number;
  credit_balance?: number;
  customer?: { credit_balance?: number; outstanding_amount?: number };
  pagination?: {
    invoices: { total: number; page: number; limit: number; totalPages: number };
    payments: { total: number; page: number; limit: number; totalPages: number };
  };
}

type CustomerTab = 'info' | 'jobs' | 'invoices';

@Component({
  selector: 'app-customer-detail',
  standalone: true,
  imports: [CommonModule, FormsModule, CustomerLedgerModalComponent, InvoiceDetailsModalComponent, CustomerNamePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6 max-w-7xl mx-auto pb-10">
      
      <!-- Back Navigation & Top Bar -->
      <div class="space-y-3">
        <button type="button" (click)="goBack()"
                class="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 transition-colors group cursor-pointer">
          <svg class="w-3.5 h-3.5 transition-transform group-hover:-translate-x-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          <span>Back to Customers</span>
        </button>

        <!-- Customer Hero Banner -->
        <div class="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs">
          <div class="flex items-start gap-4">
            <!-- Monogram Initial Avatar -->
            <div class="w-12 h-12 rounded-xl bg-emerald-600 text-white font-bold text-lg flex items-center justify-center shrink-0 shadow-sm uppercase tracking-tight">
              {{ (customer()?.company_name || 'C').charAt(0) }}
            </div>
            
            <div>
              <div class="flex items-center flex-wrap gap-2.5">
                <h1 class="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                  {{ (customer()?.company_name | customerName) || 'Customer Details' }}
                </h1>
                @if (customer()?.customer_code) {
                  <span class="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-slate-700 text-xs font-semibold">
                    {{ customer()?.customer_code }}
                  </span>
                }
                @if (customer()?.is_blocked) {
                  <span class="px-2 py-0.5 rounded-md bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold uppercase tracking-wide">
                    Blocked
                  </span>
                }
              </div>

              <div class="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                <span>Contact: <strong class="font-semibold text-slate-800">{{ (customer()?.name | customerName) || '—' }}</strong></span>
                <span class="text-slate-300 hidden sm:inline">•</span>
                <span>Phone: <strong class="font-semibold text-slate-800">{{ customer()?.mobile || '—' }}</strong></span>
                @if (customer()?.email) {
                  <span class="text-slate-300 hidden sm:inline">•</span>
                  <span>Email: <strong class="font-semibold text-slate-800">{{ customer()?.email }}</strong></span>
                }
              </div>
            </div>
          </div>

          <!-- Quick Stats & Ledger Action -->
          @if (customer()) {
            <div class="flex flex-wrap items-center gap-3 shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-100">
              <div class="bg-slate-50 border border-slate-200/80 rounded-xl px-4 py-2 flex flex-col items-start min-w-[130px]">
                <span class="text-[10px] uppercase font-semibold tracking-wider text-slate-400">Outstanding</span>
                <span class="text-base font-bold text-slate-900">
                  ₹{{ (customer()?.outstanding_amount || 0) | number:'1.2-2' }}
                </span>
              </div>

              <button type="button" (click)="openLedger()"
                      class="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-sm shadow-emerald-600/20 flex items-center gap-2 transition-all cursor-pointer">
                <svg class="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                </svg>
                <span>View Ledger</span>
              </button>

              @if (canSendPaymentReminder()) {
                <button type="button"
                        (click)="sendPaymentReminder()"
                        [disabled]="sendingReminder() || !hasOutstanding() || !!customer()?.is_blocked"
                        class="px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold shadow-sm shadow-amber-600/20 flex items-center gap-2 transition-all cursor-pointer">
                  <svg class="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                  </svg>
                  <span>{{ sendingReminder() ? 'Sending…' : 'Send Payment Reminder' }}</span>
                </button>
              }

              @if (customer()?.is_blocked && canUnblockCustomer()) {
                <button type="button"
                        (click)="unblockCustomer()"
                        [disabled]="unblocking()"
                        class="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-semibold shadow-sm flex items-center gap-2 transition-all cursor-pointer">
                  <span>{{ unblocking() ? 'Unblocking…' : 'Unblock Customer' }}</span>
                </button>
              }
            </div>
          }
        </div>
      </div>

      @if (customer()?.is_blocked) {
        <div class="px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs">
          <strong>Customer blocked.</strong>
          {{ customer()?.blocked_reason || 'Overdue unpaid invoice.' }}
          Only Admin can unblock this account.
        </div>
      }

      <!-- Loading / Not Found States -->
      @if (loadingCustomer()) {
        <div class="py-16 text-center text-slate-400 text-sm bg-white border border-slate-200/80 rounded-2xl">
          <div class="inline-block animate-spin rounded-full h-6 w-6 border-2 border-slate-300 border-t-emerald-600 mb-2"></div>
          <p>Loading customer profile...</p>
        </div>
      } @else if (!customer()) {
        <div class="py-16 text-center text-slate-500 text-sm rounded-2xl bg-white border border-slate-200 shadow-xs">
          Customer not found.
        </div>
      } @else {
        <!-- Main Content Area -->
        <div class="space-y-5">
          
          <!-- Segmented Tab Navigation -->
          <div class="border-b border-slate-200 flex items-center gap-6 text-sm font-medium">
            <button type="button" (click)="setActiveTab('info')"
                    class="pb-3 px-1 border-b-2 transition-colors flex items-center gap-2 text-xs font-semibold cursor-pointer"
                    [ngClass]="activeTab() === 'info'
                      ? 'border-emerald-600 text-emerald-700'
                      : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
              <span>Customer Information</span>
            </button>

            <button type="button" (click)="setActiveTab('jobs')"
                    class="pb-3 px-1 border-b-2 transition-colors flex items-center gap-2 text-xs font-semibold cursor-pointer"
                    [ngClass]="activeTab() === 'jobs'
                      ? 'border-emerald-600 text-emerald-700'
                      : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
              </svg>
              <span>Job Cards</span>
              <span class="px-2 py-0.5 rounded-full text-[10px] font-bold transition-colors"
                    [ngClass]="activeTab() === 'jobs' ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600'">
                {{ jobsTotal() }}
              </span>
            </button>

            <button type="button" (click)="setActiveTab('invoices')"
                    class="pb-3 px-1 border-b-2 transition-colors flex items-center gap-2 text-xs font-semibold cursor-pointer"
                    [ngClass]="activeTab() === 'invoices'
                      ? 'border-emerald-600 text-emerald-700'
                      : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              <span>Invoices</span>
              <span class="px-2 py-0.5 rounded-full text-[10px] font-bold transition-colors"
                    [ngClass]="activeTab() === 'invoices' ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600'">
                {{ invoiceTotal() }}
              </span>
            </button>
          </div>

          <!-- Tab 1: Customer Information -->
          @if (activeTab() === 'info') {
            <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
              
              <!-- Left 2 Cols: Details & Recent Payments -->
              <div class="lg:col-span-2 space-y-6">
                
                <!-- Company & Contact Profile -->
                <div class="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-xs">
                  <div class="flex items-center justify-between pb-4 border-b border-slate-100">
                    <div>
                      <h3 class="font-bold text-sm text-slate-900">Company & Contact Profile</h3>
                      <p class="text-xs text-slate-400 mt-0.5">Primary business details and registered address</p>
                    </div>
                  </div>

                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-5">
                    
                    <div class="p-3.5 rounded-xl bg-slate-50/70 border border-slate-100">
                      <span class="text-[11px] font-medium text-slate-400 block mb-1 uppercase tracking-wider">Company Name</span>
                      <span class="font-semibold text-slate-900 text-sm block">{{ (customer()?.company_name | customerName) || '—' }}</span>
                    </div>

                    <div class="p-3.5 rounded-xl bg-slate-50/70 border border-slate-100">
                      <span class="text-[11px] font-medium text-slate-400 block mb-1 uppercase tracking-wider">Contact Person</span>
                      <span class="font-semibold text-slate-900 text-sm block">{{ (customer()?.name | customerName) || '—' }}</span>
                    </div>

                    <div class="p-3.5 rounded-xl bg-slate-50/70 border border-slate-100">
                      <span class="text-[11px] font-medium text-slate-400 block mb-1 uppercase tracking-wider">Mobile Phone</span>
                      <span class="font-semibold text-slate-900 text-sm block">{{ customer()?.mobile || '—' }}</span>
                    </div>

                    <div class="p-3.5 rounded-xl bg-slate-50/70 border border-slate-100">
                      <span class="text-[11px] font-medium text-slate-400 block mb-1 uppercase tracking-wider">Alternate Mobile</span>
                      <span class="font-semibold text-slate-900 text-sm block">{{ customer()?.alternate_mobile || '—' }}</span>
                    </div>

                    <div class="p-3.5 rounded-xl bg-slate-50/70 border border-slate-100">
                      <span class="text-[11px] font-medium text-slate-400 block mb-1 uppercase tracking-wider">Email Address</span>
                      <span class="font-semibold text-slate-900 text-sm block truncate">{{ customer()?.email || '—' }}</span>
                    </div>

                    <div class="p-3.5 rounded-xl bg-slate-50/70 border border-slate-100">
                      <span class="text-[11px] font-medium text-slate-400 block mb-1 uppercase tracking-wider">GSTIN Number</span>
                      @if (customer()?.gst_number) {
                        <span class="font-semibold text-slate-900 text-sm block">{{ customer()?.gst_number }}</span>
                      } @else {
                        <span class="text-slate-400 text-sm">Not Provided</span>
                      }
                    </div>

                    <div class="p-3.5 rounded-xl bg-slate-50/70 border border-slate-100">
                      <span class="text-[11px] font-medium text-slate-400 block mb-1 uppercase tracking-wider">Customer Code</span>
                      <span class="font-semibold text-slate-900 text-sm block">{{ customer()?.customer_code || '—' }}</span>
                    </div>

                    <div class="sm:col-span-2 p-3.5 rounded-xl bg-slate-50/70 border border-slate-100">
                      <span class="text-[11px] font-medium text-slate-400 block mb-1 uppercase tracking-wider">Registered Address</span>
                      <span class="font-medium text-slate-800 text-xs sm:text-sm block leading-relaxed">
                        {{ customer()?.address || 'No registered address on file.' }}
                      </span>
                    </div>

                  </div>
                </div>

                <!-- Recent Payments Section -->
                <div class="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-xs">
                  <div class="flex items-center justify-between pb-4 border-b border-slate-100">
                    <div>
                      <h3 class="font-bold text-sm text-slate-900">Recent Payment Transactions</h3>
                      <p class="text-xs text-slate-400 mt-0.5">Latest receipts recorded for this account</p>
                    </div>
                    <button type="button" (click)="openLedger()"
                            class="text-xs font-semibold text-emerald-700 hover:text-emerald-800 transition-colors cursor-pointer">
                      View All Receipts →
                    </button>
                  </div>

                  @if (payments().length) {
                    <div class="divide-y divide-slate-100 pt-1">
                      @for (pay of payments(); track pay.id) {
                        <div class="py-3.5 flex items-center justify-between gap-4">
                          <div class="flex items-center gap-3">
                            <div class="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-100">
                              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
                              </svg>
                            </div>
                            <div>
                              <div class="flex items-center gap-2">
                                <span class="text-xs font-semibold text-slate-800">{{ pay.payment_mode }}</span>
                                @if (pay.reference_no) {
                                  <span class="text-[11px] text-slate-400">Ref: {{ pay.reference_no }}</span>
                                }
                              </div>
                              <span class="text-[11px] text-slate-400">{{ formatDate(pay.payment_date) }}</span>
                            </div>
                          </div>

                          <div class="text-right text-sm font-bold text-emerald-700">
                            +₹{{ pay.amount | number:'1.2-2' }}
                          </div>
                        </div>
                      }
                    </div>
                  } @else {
                    <div class="py-8 text-center text-slate-400 text-xs">
                      No payments recorded yet for this customer.
                    </div>
                  }
                </div>

              </div>

              <!-- Right 1 Col: Rate Settings & Financial Summary -->
              <div class="space-y-6">
                
                <!-- Customer Rate Master -->
                @if (canManageCustomerRate()) {
                  <div class="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-xs space-y-4">
                    <div>
                      <div class="flex items-center justify-between">
                        <h3 class="font-bold text-sm text-slate-900">Customer Material & Rate Master</h3>
                        <button type="button" (click)="addMaterialRateRow()"
                                class="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-lg text-xs font-semibold flex items-center gap-1 border border-emerald-200 transition-colors">
                          <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"></path></svg>
                          Add Material
                        </button>
                      </div>
                      <p class="text-xs text-slate-400 mt-1">
                        Configure customer-specific materials, rates (₹/kg), and cutting rates.
                      </p>
                    </div>

                    @if (customerMaterialRates.length === 0) {
                      <div class="p-3 bg-slate-50 border border-dashed border-slate-200 rounded-xl text-center text-slate-400 text-xs">
                        No customer-specific materials configured. Click "+ Add Material" to configure.
                      </div>
                    } @else {
                      <div class="space-y-3">
                        @for (row of customerMaterialRates; track $index) {
                          <div class="p-3 bg-slate-50/80 border border-slate-200 rounded-xl space-y-2 text-xs">
                            <div class="grid grid-cols-12 gap-2 items-center">
                              <!-- Material -->
                              <div class="col-span-12 sm:col-span-6">
                                <label class="block text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Material</label>
                                <select [(ngModel)]="row.material_id" (ngModelChange)="onMaterialChanged(row)"
                                        class="w-full p-2 text-xs rounded-lg bg-white border border-slate-200 outline-none focus:border-emerald-500 font-medium">
                                  <option value="">Select Material</option>
                                  @for (mat of availableMaterials(); track mat.id) {
                                    <option [value]="mat.id">{{ mat.material_name }}</option>
                                  }
                                </select>
                              </div>

                              <!-- Sub Category -->
                              <div class="col-span-12 sm:col-span-6">
                                <label class="block text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Sub-Category</label>
                                <select [(ngModel)]="row.sub_category_id"
                                        [disabled]="getSubCategoriesForMaterial(row.material_id).length === 0"
                                        class="w-full p-2 text-xs rounded-lg bg-white border border-slate-200 outline-none focus:border-emerald-500 disabled:bg-slate-100 disabled:text-slate-400">
                                  <option [ngValue]="null">All / None</option>
                                  @for (sub of getSubCategoriesForMaterial(row.material_id); track sub.id) {
                                    <option [ngValue]="sub.id">{{ sub.name }}</option>
                                  }
                                </select>
                              </div>

                              <!-- Thickness mm -->
                              <div class="col-span-6 sm:col-span-3">
                                <label class="block text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Thk (mm)</label>
                                <input type="number" step="0.1" min="0.1" [(ngModel)]="row.thickness_mm"
                                       placeholder="All"
                                       class="w-full p-2 text-xs rounded-lg bg-white border border-slate-200 outline-none focus:border-emerald-500" />
                              </div>

                              <!-- Material Rate (₹/kg) -->
                              <div class="col-span-6 sm:col-span-3">
                                <label class="block text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Mat (₹/kg)</label>
                                <input type="number" step="0.01" min="0" [(ngModel)]="row.material_rate"
                                       placeholder="Rate"
                                       class="w-full p-2 text-xs rounded-lg bg-white border border-slate-200 outline-none focus:border-emerald-500" />
                              </div>

                              <!-- Cutting Rate -->
                              <div class="col-span-6 sm:col-span-3">
                                <label class="block text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Cut Rate (Laser)</label>
                                <input type="number" step="0.001" min="0" [(ngModel)]="row.cutting_rate"
                                       placeholder="Rate"
                                       class="w-full p-2 text-xs rounded-lg bg-white border border-slate-200 outline-none focus:border-emerald-500" />
                              </div>

                              <!-- Cutting Rate (Waterjet) -->
                              <div class="col-span-6 sm:col-span-3">
                                <label class="block text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Cut Rate (Waterjet)</label>
                                <input type="number" step="0.001" min="0" [(ngModel)]="row.waterjet_cutting_rate"
                                       placeholder="e.g. 0.05"
                                       class="w-full p-2 text-xs rounded-lg bg-white border border-slate-200 outline-none focus:border-emerald-500" />
                              </div>

                              <div class="col-span-12 flex justify-end">
                                <button type="button" (click)="removeMaterialRateRow($index)"
                                        class="text-rose-500 hover:text-rose-700 text-[11px] font-semibold flex items-center gap-1 hover:underline">
                                  Remove
                                </button>
                              </div>
                            </div>
                          </div>
                        }
                      </div>
                    }

                    <div class="space-y-3 pt-2 border-t border-slate-100">
                      @for (field of rateFields; track field.key) {
                        <div>
                          <label class="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
                            {{ field.label }}
                          </label>
                          <div class="relative">
                            <span class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm font-semibold">₹</span>
                            <input type="text" inputmode="decimal"
                                   [(ngModel)]="editRates[field.key]"
                                   [placeholder]="field.placeholder"
                                   class="w-full pl-8 pr-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-sm font-semibold outline-none focus:bg-white focus:border-emerald-500 transition-all" />
                          </div>
                        </div>
                      }

                      <button type="button" (click)="saveCustomerRates()" [disabled]="savingRate()"
                              class="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-sm shadow-emerald-600/20 disabled:opacity-50 transition-all flex items-center justify-center gap-2 cursor-pointer">
                        @if (savingRate()) {
                          <span class="w-3.5 h-3.5 border-2 border-white/20 border-t-white rounded-full animate-spin"></span>
                        }
                        <span>{{ savingRate() ? 'Saving...' : 'Save Customer Rates' }}</span>
                      </button>

                      <p class="text-[11px] text-slate-400 leading-relaxed pt-1">
                        After cutting QC or bending QC, jobs without a PO go to Add Charges. These rates pre-fill that cost breakdown. Jobs with a PO skip charges and go straight to invoicing.
                      </p>
                    </div>
                  </div>
                }

                <!-- Financial Summary Quick Card -->
                <div class="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-xs">
                  <h3 class="font-bold text-sm text-slate-900 mb-3">Account Summary</h3>
                  
                  <div class="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-2">
                    <div class="flex justify-between items-center text-xs">
                      <span class="text-slate-500">Outstanding Balance:</span>
                      <span class="font-bold text-slate-900 text-sm">
                        ₹{{ (customer()?.outstanding_amount || 0) | number:'1.2-2' }}
                      </span>
                    </div>
                    @if ((customer()?.credit_balance || 0) > 0) {
                      <div class="flex justify-between items-center text-xs">
                        <span class="text-slate-500">Advance Credit:</span>
                        <span class="font-bold text-emerald-700 text-sm">
                          ₹{{ (customer()?.credit_balance || 0) | number:'1.2-2' }}
                        </span>
                      </div>
                    }
                    <div class="flex justify-between items-center text-xs pt-2 border-t border-slate-200/60">
                      <span class="text-slate-500">Total Invoices:</span>
                      <span class="font-semibold text-slate-800">{{ invoiceTotal() }}</span>
                    </div>
                    <div class="flex justify-between items-center text-xs">
                      <span class="text-slate-500">Total Job Cards:</span>
                      <span class="font-semibold text-slate-800">{{ jobsTotal() }}</span>
                    </div>
                  </div>

                  <button type="button" (click)="openLedger()"
                          class="w-full mt-4 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer">
                    <svg class="w-4 h-4 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    <span>Open Detailed Ledger</span>
                  </button>
                </div>

              </div>

            </div>
          }

          <!-- Tab 2: Job Cards -->
          @if (activeTab() === 'jobs') {
            <div class="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-xs space-y-5">
              
              <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <h3 class="font-bold text-sm text-slate-900">Job Cards History</h3>
                  <p class="text-xs text-slate-400 mt-0.5">Click any record to inspect full job workflow</p>
                </div>

                <div class="w-full sm:w-72 relative">
                  <svg class="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                  <input type="text" [(ngModel)]="jobSearchQuery" (ngModelChange)="onJobSearchChange()"
                         placeholder="Search job number, material..."
                         class="w-full pl-9 pr-4 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 outline-none focus:bg-white focus:border-emerald-500 transition-all" />
                </div>
              </div>

              @if (loadingJobs()) {
                <div class="py-16 text-center text-slate-400 text-xs">
                  <div class="inline-block animate-spin rounded-full h-5 w-5 border-2 border-slate-300 border-t-emerald-600 mb-2"></div>
                  <p>Loading jobs...</p>
                </div>
              } @else if (!jobs().length) {
                <div class="py-16 text-center text-slate-400 text-xs">
                  No job cards found for this customer.
                </div>
              } @else {
                <div class="overflow-x-auto border border-slate-100 rounded-xl">
                  <table class="w-full text-left text-xs border-collapse min-w-[680px]">
                    <thead>
                      <tr class="bg-slate-50/80 text-slate-500 font-semibold border-b border-slate-200/80">
                        <th class="py-3 px-4">Job Number</th>
                        <th class="py-3 px-4">Date</th>
                        <th class="py-3 px-4">Material & Thickness</th>
                        <th class="py-3 px-4 text-center">Qty</th>
                        <th class="py-3 px-4 text-center">Status</th>
                        <th class="py-3 px-4">Dispatch Date</th>
                      </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-100">
                      @for (job of jobs(); track job.id) {
                        <tr class="hover:bg-slate-50/80 cursor-pointer transition-colors"
                            (click)="openJobCard(job.id)">
                          <td class="py-3 px-4 font-semibold text-emerald-700 hover:text-emerald-800">{{ job.job_number }}</td>
                          <td class="py-3 px-4 text-slate-600">{{ formatDate(job.job_date || job.created_at) }}</td>
                          <td class="py-3 px-4 text-slate-700 font-medium">{{ job.material_name }} / {{ job.thickness_mm }}mm</td>
                          <td class="py-3 px-4 text-slate-800 text-center font-semibold">{{ job.job_qty ?? '—' }}</td>
                          <td class="py-3 px-4 text-center">
                            <span class="px-2.5 py-0.5 text-[10px] font-semibold uppercase rounded-md bg-slate-100 text-slate-700 border border-slate-200">
                              {{ job.status }}
                            </span>
                          </td>
                          <td class="py-3 px-4 text-slate-500">{{ formatDate(job.date_of_dispatch) }}</td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>

                <!-- Pagination -->
                <div class="flex items-center justify-between pt-2 text-xs text-slate-500">
                  <span>Showing {{ jobs().length }} of {{ jobsTotal() }} jobs</span>
                  <div class="flex items-center gap-2">
                    <button type="button" [disabled]="jobsPage() <= 1 || loadingJobs()" (click)="goJobsPage(jobsPage() - 1)"
                            class="px-3 py-1.5 rounded-lg border border-slate-200 disabled:opacity-40 hover:bg-slate-50 transition-colors cursor-pointer">
                      Previous
                    </button>
                    <span class="font-medium text-slate-700">Page {{ jobsPage() }} / {{ jobsTotalPages() }}</span>
                    <button type="button" [disabled]="jobsPage() >= jobsTotalPages() || loadingJobs()" (click)="goJobsPage(jobsPage() + 1)"
                            class="px-3 py-1.5 rounded-lg border border-slate-200 disabled:opacity-40 hover:bg-slate-50 transition-colors cursor-pointer">
                      Next
                    </button>
                  </div>
                </div>
              }

            </div>
          }

          <!-- Tab 3: Invoices -->
          @if (activeTab() === 'invoices') {
            <div class="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-xs space-y-5">
              
              <div class="flex items-center justify-between">
                <div>
                  <h3 class="font-bold text-sm text-slate-900">Invoices</h3>
                  <p class="text-xs text-slate-400 mt-0.5">Tax and proforma invoices issued for this customer</p>
                </div>
                <span class="px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 text-xs font-semibold">
                  {{ invoiceTotal() }} Invoices
                </span>
              </div>

              @if (loadingInvoices()) {
                <div class="py-16 text-center text-slate-400 text-xs">
                  <div class="inline-block animate-spin rounded-full h-5 w-5 border-2 border-slate-300 border-t-emerald-600 mb-2"></div>
                  <p>Loading invoices...</p>
                </div>
              } @else if (!invoices().length) {
                <div class="py-16 text-center text-slate-400 text-xs">
                  No invoices found for this customer.
                </div>
              } @else {
                <div class="overflow-x-auto border border-slate-100 rounded-xl">
                  <table class="w-full text-left text-xs border-collapse min-w-[640px]">
                    <thead>
                      <tr class="bg-slate-50/80 text-slate-500 font-semibold border-b border-slate-200/80">
                        <th class="py-3 px-4">Invoice No</th>
                        <th class="py-3 px-4">Type</th>
                        <th class="py-3 px-4 text-right">Total Amount</th>
                        <th class="py-3 px-4 text-center">Status</th>
                        <th class="py-3 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-100">
                      @for (inv of invoices(); track inv.id) {
                        <tr class="hover:bg-slate-50/80 transition-colors">
                          <td class="py-3.5 px-4 font-semibold text-emerald-700 hover:text-emerald-800 cursor-pointer"
                              (click)="openInvoice(inv.id)">
                            {{ inv.invoice_number }}
                          </td>
                          <td class="py-3.5 px-4 text-slate-600">{{ inv.invoice_type }}</td>
                          <td class="py-3.5 px-4 text-right font-bold text-slate-900">₹{{ inv.total_amount | number:'1.2-2' }}</td>
                          <td class="py-3.5 px-4 text-center">
                            <span class="px-2.5 py-0.5 text-[10px] font-semibold uppercase rounded-md"
                                  [ngClass]="{
                                    'bg-emerald-100 text-emerald-800 border border-emerald-200': inv.status === 'Paid',
                                    'bg-amber-100 text-amber-800 border border-amber-200': inv.status === 'Partially Paid',
                                    'bg-slate-100 text-slate-600 border border-slate-200': inv.status === 'Unpaid'
                                  }">
                              {{ inv.status }}
                            </span>
                          </td>
                          <td class="py-3.5 px-4 text-right">
                            <button type="button" (click)="openInvoice(inv.id)"
                                    class="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 transition-colors cursor-pointer">
                              <span>View</span>
                              <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7" />
                              </svg>
                            </button>
                          </td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>

                <!-- Pagination -->
                <div class="flex items-center justify-between pt-2 text-xs text-slate-500">
                  <span>Showing {{ invoices().length }} of {{ invoiceTotal() }} invoices</span>
                  <div class="flex items-center gap-2">
                    <button type="button" [disabled]="invoicePage() <= 1 || loadingInvoices()" (click)="goInvoicePage(invoicePage() - 1)"
                            class="px-3 py-1.5 rounded-lg border border-slate-200 disabled:opacity-40 hover:bg-slate-50 transition-colors cursor-pointer">
                      Previous
                    </button>
                    <span class="font-medium text-slate-700">Page {{ invoicePage() }} / {{ invoiceTotalPages() }}</span>
                    <button type="button" [disabled]="invoicePage() >= invoiceTotalPages() || loadingInvoices()" (click)="goInvoicePage(invoicePage() + 1)"
                            class="px-3 py-1.5 rounded-lg border border-slate-200 disabled:opacity-40 hover:bg-slate-50 transition-colors cursor-pointer">
                      Next
                    </button>
                  </div>
                </div>
              }

            </div>
          }


        </div>
      }

      <!-- Modals -->
      @if (showLedgerModal()) {
        <app-customer-ledger-modal
          [customerId]="customerId"
          [customer]="customer()"
          (close)="closeLedger()"
          (viewInvoice)="openInvoice($event)"
          (paymentRecorded)="onLedgerPaymentRecorded()">
        </app-customer-ledger-modal>
      }

      @if (selectedInvoiceId()) {
        <app-invoice-details-modal
          [invoiceId]="selectedInvoiceId()"
          [customerId]="customerId"
          (close)="closeInvoice()"
          (paymentRecorded)="onInvoicePaymentRecorded()">
        </app-invoice-details-modal>
      }

    </div>
  `,
})
export class CustomerDetailComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly notification = inject(NotificationService);
  private readonly emailService = inject(EmailAdminService);
  private readonly destroy$ = new Subject<void>();
  private readonly jobsReload$ = new Subject<void>();
  private readonly jobSearch$ = new Subject<void>();
  private readonly invoicesReload$ = new Subject<void>();
  customerId = 0;

  readonly tabs: { key: CustomerTab; label: string }[] = [
    { key: 'info', label: 'Customer Information' },
    { key: 'jobs', label: 'Job Cards' },
    { key: 'invoices', label: 'Invoices' },
  ];

  customer = signal<CustomerDetail | null>(null);
  jobs = signal<CustomerJob[]>([]);
  invoices = signal<LedgerInvoice[]>([]);
  payments = signal<LedgerPayment[]>([]);
  loadingCustomer = signal(true);
  loadingJobs = signal(false);
  loadingInvoices = signal(false);
  jobsTotal = signal(0);
  jobsPage = signal(1);
  jobsLimit = signal(10);
  jobsTotalPages = signal(1);
  invoiceTotal = signal(0);
  invoicePage = signal(1);
  invoiceLimit = signal(10);
  invoiceTotalPages = signal(1);
  jobSearchQuery = '';
  readonly rateFields = [
    { key: 'cutting_rate' as const, label: 'Cutting Rate (₹ per mm × thickness)', placeholder: 'e.g. 0.015' },
  ];
  editRates: Record<'cutting_rate', string> = {
    cutting_rate: '',
  };
  savingRate = signal(false);
  activeTab = signal<CustomerTab>('info');

  showLedgerModal = signal(false);
  selectedInvoiceId = signal<number | null>(null);
  sendingReminder = signal(false);
  unblocking = signal(false);

  
  availableMaterials = signal<MaterialOptionItem[]>([]);
  customerMaterialRates: CustomerMaterialRateItem[] = [];

  loadMaterials(): void {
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

  addMaterialRateRow(): void {
    this.customerMaterialRates.push({
      material_id: '',
      sub_category_id: null,
      thickness_mm: '',
      material_rate: '',
      cutting_rate: '',
      waterjet_cutting_rate: '',
    });
  }

  removeMaterialRateRow(index: number): void {
    this.customerMaterialRates.splice(index, 1);
  }

  onMaterialChanged(row: CustomerMaterialRateItem): void {
    row.sub_category_id = null;
    const mat = this.availableMaterials().find(m => m.id === Number(row.material_id));
    if (mat && mat.material_rate != null && (!row.material_rate || row.material_rate === '')) {
      row.material_rate = mat.material_rate;
    }
  }

  canManageCustomerRate(): boolean {
    return this.auth.hasPermission('customers.rate.manage');
  }

  canSendPaymentReminder(): boolean {
    return this.auth.hasPermission('email.settings.manage')
      || this.auth.hasPermission('customers.view');
  }

  canUnblockCustomer(): boolean {
    return this.auth.hasPermission('customers.edit');
  }

  hasOutstanding(): boolean {
    return Number(this.customer()?.outstanding_amount || 0) > 0;
  }

  sendPaymentReminder(): void {
    if (!this.customerId || !this.hasOutstanding()) {
      this.notification.error('No outstanding amount for this customer');
      return;
    }
    if (this.customer()?.is_blocked) {
      this.notification.error('Customer is blocked. Unblock first to send reminders.');
      return;
    }
    if (!this.customer()?.email) {
      this.notification.error('Customer has no email address');
      return;
    }

    this.sendingReminder.set(true);
    this.emailService.sendManualReminder({ customer_id: this.customerId }).subscribe({
      next: (res) => {
        this.sendingReminder.set(false);
        if (res.success) {
          const count = res.sent || 1;
          this.notification.success(
            count > 1
              ? `Payment reminders sent (${count} invoices)`
              : 'Payment reminder sent to customer'
          );
        } else {
          this.notification.error(res.reason || res.error || 'Reminder was not sent');
        }
      },
      error: (err) => {
        this.sendingReminder.set(false);
        this.notification.error(this.emailService.extractErrorMessage(err, 'Failed to send reminder'));
      },
    });
  }

  unblockCustomer(): void {
    if (!this.customerId || !this.canUnblockCustomer()) return;
    this.unblocking.set(true);
    this.api.post<CustomerDetail>(`customers/${this.customerId}/unblock`, {}).subscribe({
      next: (customer) => {
        this.customer.set(customer);
        this.unblocking.set(false);
        this.notification.success('Customer unblocked successfully');
      },
      error: (err) => {
        this.unblocking.set(false);
        const msg = (err as { error?: { error?: string } })?.error?.error || 'Failed to unblock customer';
        this.notification.error(msg);
      },
    });
  }

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    if (!idParam) {
      this.loadingCustomer.set(false);
      return;
    }
    this.customerId = parseInt(idParam, 10);

    this.loadCustomer();
    this.loadMaterials();
    this.setupJobsLoader();
    this.setupInvoicesLoader();
    this.loadRecentPayments();
    this.jobsReload$.next();
    this.invoicesReload$.next();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  setActiveTab(tab: CustomerTab): void {
    this.activeTab.set(tab);
    if (tab === 'invoices' && !this.loadingInvoices() && !this.invoices().length && this.invoiceTotal() === 0) {
      this.invoicesReload$.next();
    }
  }

  private loadCustomer(): void {
    this.api.get<CustomerDetail>(`customers/${this.customerId}`).subscribe({
      next: (customer) => {
        this.customer.set(customer);
        this.setEditRatesFromCustomer(customer);
        this.loadingCustomer.set(false);
      },
      error: () => {
        this.loadingCustomer.set(false);
        this.notification.error('Failed to load customer.');
      },
    });
  }

  private loadRecentPayments(): void {
    this.api.get<CustomerLedgerResponse>(`customers/${this.customerId}/ledger`, {
      payment_page: 1,
      invoice_page: 1,
      limit: 5,
    }).subscribe({
      next: (res) => {
        this.payments.set(res.payments ?? []);
        // Keep tab/account summary badge accurate even before Invoices tab is opened
        if (res.pagination?.invoices?.total != null) {
          this.invoiceTotal.set(res.pagination.invoices.total);
        }
        const credit = res.credit_balance ?? res.customer?.credit_balance;
        if (credit != null && this.customer()) {
          this.customer.update((c) => c ? { ...c, credit_balance: credit } : c);
        }
      },
      error: () => {},
    });
  }

  private setupJobsLoader(): void {
    this.jobsReload$
      .pipe(
        switchMap(() => {
          this.loadingJobs.set(true);
          const params: Record<string, string | number> = {
            page: this.jobsPage(),
            limit: this.jobsLimit(),
          };
          if (this.jobSearchQuery.trim()) {
            params['search'] = this.jobSearchQuery.trim();
          }
          return this.api.get<CustomerJobsResponse>(`customers/${this.customerId}/jobs`, params);
        }),
        takeUntil(this.destroy$)
      )
      .subscribe({
        next: (res) => {
          this.jobs.set(res.jobCards ?? []);
          this.jobsTotal.set(res.total ?? 0);
          this.jobsPage.set(res.page ?? 1);
          this.jobsTotalPages.set(Math.max(1, Math.ceil((res.total ?? 0) / (res.limit || 10))));
          this.loadingJobs.set(false);
        },
        error: () => {
          this.loadingJobs.set(false);
          this.notification.error('Failed to load customer jobs.');
        },
      });

    this.jobSearch$
      .pipe(debounceTime(300), takeUntil(this.destroy$))
      .subscribe(() => {
        this.jobsPage.set(1);
        this.jobsReload$.next();
      });
  }


  private setupInvoicesLoader(): void {
    this.invoicesReload$
      .pipe(
        switchMap(() => {
          this.loadingInvoices.set(true);
          return this.api.get<CustomerLedgerResponse>(`customers/${this.customerId}/ledger`, {
            invoice_page: this.invoicePage(),
            payment_page: 1,
            limit: this.invoiceLimit(),
          });
        }),
        takeUntil(this.destroy$)
      )
      .subscribe({
        next: (res) => {
          this.invoices.set(res.invoices ?? []);
          this.invoiceTotal.set(res.pagination?.invoices?.total ?? 0);
          this.invoicePage.set(res.pagination?.invoices?.page ?? 1);
          this.invoiceTotalPages.set(res.pagination?.invoices?.totalPages ?? 1);
          this.loadingInvoices.set(false);
        },
        error: () => {
          this.loadingInvoices.set(false);
          this.notification.error('Failed to load invoices.');
        },
      });
  }

  goBack(): void {
    this.router.navigate(['/customers']);
  }

  openLedger(): void {
    this.showLedgerModal.set(true);
  }

  closeLedger(): void {
    this.showLedgerModal.set(false);
  }

  onLedgerPaymentRecorded(): void {
    this.loadCustomer();
    this.loadRecentPayments();
    if (this.activeTab() === 'invoices') {
      this.invoicesReload$.next();
    }
  }

  setEditRatesFromCustomer(customer: CustomerDetail): void {
    this.editRates = {
      cutting_rate: customer.cutting_rate ?? '',
    };
    if (customer.material_rates && Array.isArray(customer.material_rates)) {
      this.customerMaterialRates = customer.material_rates.map((mr) => ({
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
    } else {
      this.customerMaterialRates = [];
    }
  }

  private parseRatePayload(value: string): string | null {
    const trimmed = value.trim();
    return trimmed ? trimmed : null;
  }

  saveCustomerRates(): void {
    const customer = this.customer();
    if (!customer?.id || !this.canManageCustomerRate()) return;

    this.savingRate.set(true);
    const formattedRates = this.customerMaterialRates
      .filter(r => r.material_id !== '' && r.material_id != null)
      .map(r => ({
        material_id: Number(r.material_id),
        sub_category_id: (r.sub_category_id !== null && r.sub_category_id !== '') ? Number(r.sub_category_id) : null,
        thickness_mm: (r.thickness_mm !== '' && r.thickness_mm != null) ? Number(r.thickness_mm) : null,
        material_rate: (r.material_rate !== '' && r.material_rate != null) ? Number(r.material_rate) : null,
        cutting_rate: (r.cutting_rate !== '' && r.cutting_rate != null) ? Number(r.cutting_rate) : null,
        waterjet_cutting_rate: (r.waterjet_cutting_rate !== '' && r.waterjet_cutting_rate != null) ? Number(r.waterjet_cutting_rate) : null,
      }));

    this.api.put<CustomerDetail>(`customers/${customer.id}`, {
      cutting_rate: this.parseRatePayload(this.editRates.cutting_rate),
      material_rates: formattedRates,
    }).subscribe({
      next: (updated) => {
        this.customer.set(updated);
        this.setEditRatesFromCustomer(updated);
        this.savingRate.set(false);
        this.notification.success('Customer rates saved.');
      },
      error: (err) => {
        this.savingRate.set(false);
        this.notification.error(err?.error?.error || 'Failed to save customer rates.');
      },
    });
  }

  openJobCard(jobId: number): void {
    const returnTo = `/customers/${this.customerId}`;
    if (this.auth.hasPermission('jobcards.create')) {
      this.router.navigate(['/job-cards', jobId], { queryParams: { returnTo } });
      return;
    }
    this.router.navigate(['/production/job-cards', jobId, 'view'], { queryParams: { returnTo } });
  }

  onJobSearchChange(): void {
    this.jobSearch$.next();
  }

  goJobsPage(page: number): void {
    if (page < 1 || page > this.jobsTotalPages()) return;
    this.jobsPage.set(page);
    this.jobsReload$.next();
  }

  goInvoicePage(page: number): void {
    if (page < 1 || page > this.invoiceTotalPages()) return;
    this.invoicePage.set(page);
    this.invoicesReload$.next();
  }

  openInvoice(invoiceId: number): void {
    this.selectedInvoiceId.set(invoiceId);
  }

  closeInvoice(): void {
    this.selectedInvoiceId.set(null);
  }

  onInvoicePaymentRecorded(): void {
    this.loadCustomer();
    this.loadRecentPayments();
    if (this.activeTab() === 'invoices') {
      this.invoicesReload$.next();
    }
  }

  formatDate(value?: string | null): string {
    if (!value) return '—';
    return new Date(value).toLocaleDateString('en-IN');
  }
}
