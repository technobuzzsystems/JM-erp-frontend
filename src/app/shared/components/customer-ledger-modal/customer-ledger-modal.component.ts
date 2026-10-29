import {
  Component,
  Input,
  Output,
  EventEmitter,
  OnInit,
  OnChanges,
  SimpleChanges,
  inject,
  signal,
  computed,
  ChangeDetectionStrategy
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../../core/services/api.service';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { CustomerNamePipe } from '../../../core/pipes/customer-name.pipe';

export interface LedgerInvoice {
  id: number;
  invoice_number: string;
  invoice_type: string;
  subtotal?: number;
  tax_amount?: number;
  total_amount: number;
  paid_amount?: number;
  balance_due?: number;
  status: 'Paid' | 'Partially Paid' | 'Unpaid' | string;
  created_at?: string;
}

export interface LedgerPayment {
  id: number;
  payment_code?: string;
  invoice_id?: number | null;
  amount: number;
  payment_mode: string;
  reference_no?: string;
  payment_date?: string;
  created_at?: string;
  is_advance?: boolean;
  allocation?: string;
}

export interface CustomerLedgerData {
  id: number;
  customer_code?: string;
  name: string;
  company_name: string;
  contact_person?: string;
  mobile: string;
  email?: string;
  gst_number?: string;
  address?: string;
  outstanding_amount: number;
  credit_balance?: number;
}

export interface CustomerLedgerResponse {
  customer?: CustomerLedgerData;
  invoices: LedgerInvoice[];
  payments: LedgerPayment[];
  outstanding_amount?: number;
  credit_balance?: number;
  pagination?: {
    invoices: { total: number; page: number; limit: number; totalPages: number };
    payments: { total: number; page: number; limit: number; totalPages: number };
  };
}

export interface StatementRow {
  date: string;
  refNo: string;
  type: 'Invoice' | 'Payment';
  invoiceType?: string;
  description: string;
  debit: number;
  credit: number;
  balance: number;
  status?: string;
  rawItem: LedgerInvoice | LedgerPayment;
}

type LedgerTab = 'invoices' | 'payments' | 'statement';
type InvoiceFilterStatus = 'all' | 'unpaid' | 'paid';

@Component({
  selector: 'app-customer-ledger-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, CustomerNamePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 backdrop-blur-md transition-all">
      <div class="w-full max-w-5xl rounded-3xl bg-white border border-slate-200/80 shadow-2xl flex flex-col max-h-[92vh] min-h-0 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        
        <!-- Top Header Bar -->
        <div class="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 text-white p-5 sm:px-7 shrink-0 flex flex-wrap items-center justify-between gap-4 border-b border-slate-800/80">
          <div class="flex items-center gap-3.5">
            <div class="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-400 to-emerald-600 flex items-center justify-center text-white font-bold text-xl shadow-lg shadow-emerald-500/20 ring-2 ring-emerald-400/30 shrink-0">
              {{ (customerData()?.company_name || 'C').charAt(0).toUpperCase() }}
            </div>
            <div>
              <div class="flex items-center gap-2 flex-wrap">
                <h3 class="font-bold text-lg sm:text-xl text-white tracking-tight">
                  {{ (customerData()?.company_name | customerName) || 'Account Ledger' }}
                </h3>
                @if (customerData()?.customer_code) {
                  <span class="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 text-[11px] font-mono font-medium border border-emerald-500/30">
                    {{ customerData()?.customer_code }}
                  </span>
                }
              </div>
              <div class="flex items-center gap-3 text-xs text-slate-300 mt-1 flex-wrap">
                @if (customerData()?.name) {
                  <span class="flex items-center gap-1">
                    <svg class="w-3.5 h-3.5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"/></svg>
                    {{ customerData()?.name | customerName }}
                  </span>
                }
                @if (customerData()?.mobile) {
                  <span class="flex items-center gap-1">
                    <svg class="w-3.5 h-3.5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"/></svg>
                    {{ customerData()?.mobile }}
                  </span>
                }
                @if (customerData()?.gst_number) {
                  <span class="flex items-center gap-1 font-mono text-[11px] text-slate-300 bg-slate-800/80 px-2 py-0.5 rounded">
                    GSTIN: {{ customerData()?.gst_number }}
                  </span>
                }
              </div>
            </div>
          </div>

          <div class="flex items-center gap-2.5 shrink-0 ml-auto sm:ml-0">
            <button type="button" (click)="openPaymentModal()"
                    class="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs flex items-center gap-1.5 shadow-md shadow-emerald-500/20 transition-all active:scale-95">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"/></svg>
              Record Payment
            </button>
            <button type="button" (click)="printStatement()" title="Print Account Statement"
                    class="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 transition-colors">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4H7v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"/></svg>
            </button>
            <button type="button" (click)="loadLedger()" [disabled]="loading()" title="Refresh Ledger"
                    class="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 transition-colors disabled:opacity-50">
              <svg class="w-4 h-4" [class.animate-spin]="loading()" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>
            </button>
            <button type="button" (click)="closeModal()" title="Close"
                    class="p-2 rounded-xl bg-slate-800 hover:bg-rose-500/20 text-slate-300 hover:text-rose-400 border border-slate-700 hover:border-rose-500/30 transition-all">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
            </button>
          </div>
        </div>

        <!-- Financial KPI Summary Cards Ribbon -->
        <div class="bg-slate-50/80 border-b border-slate-200/80 p-4 sm:px-7">
          <div class="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
            
            <!-- Card 1: Net Outstanding -->
            <div class="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-sm flex flex-col justify-between relative overflow-hidden group hover:border-rose-300 transition-all">
              <div class="flex items-center justify-between">
                <span class="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Net Outstanding</span>
                <span class="p-1.5 rounded-lg text-xs"
                      [ngClass]="outstandingAmount() > 0 ? 'bg-rose-50 text-rose-600' : 'bg-emerald-50 text-emerald-600'">
                  <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
                </span>
              </div>
              <div class="mt-2">
                <p class="text-lg sm:text-xl font-extrabold tracking-tight"
                   [ngClass]="outstandingAmount() > 0 ? 'text-rose-600' : 'text-emerald-600'">
                  ₹{{ outstandingAmount() | number:'1.2-2' }}
                </p>
                <div class="flex items-center gap-1.5 mt-1">
                  <span class="w-2 h-2 rounded-full" [ngClass]="outstandingAmount() > 0 ? 'bg-rose-500 animate-pulse' : 'bg-emerald-500'"></span>
                  <span class="text-[10px] font-medium" [ngClass]="outstandingAmount() > 0 ? 'text-rose-600' : 'text-emerald-600'">
                    {{ outstandingAmount() > 0 ? 'Pending Debit Due' : (creditBalance() > 0 ? 'Advance credit available' : 'All Dues Cleared') }}
                  </span>
                </div>
                @if (creditBalance() > 0) {
                  <p class="text-[10px] text-emerald-700 font-semibold mt-1.5">
                    Advance Credit: ₹{{ creditBalance() | number:'1.2-2' }}
                  </p>
                }
              </div>
            </div>

            <!-- Card 2: Unpaid Invoices -->
            <div class="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-sm flex flex-col justify-between hover:border-amber-300 transition-all">
              <div class="flex items-center justify-between">
                <span class="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Unpaid Invoices</span>
                <span class="p-1.5 rounded-lg bg-amber-50 text-amber-600 text-xs">
                  <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/></svg>
                </span>
              </div>
              <div class="mt-2">
                <p class="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight">
                  {{ unpaidInvoicesCount() }} <span class="text-xs font-normal text-slate-500">Invoices</span>
                </p>
                <p class="text-[10px] text-amber-600 font-medium mt-1">
                  ₹{{ unpaidInvoicesAmount() | number:'1.2-2' }} total pending
                </p>
              </div>
            </div>

            <!-- Card 3: Total Payments Received -->
            <div class="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-sm flex flex-col justify-between hover:border-emerald-300 transition-all">
              <div class="flex items-center justify-between">
                <span class="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Total Received</span>
                <span class="p-1.5 rounded-lg bg-emerald-50 text-emerald-600 text-xs">
                  <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
                </span>
              </div>
              <div class="mt-2">
                <p class="text-lg sm:text-xl font-extrabold text-emerald-700 tracking-tight">
                  ₹{{ totalPaymentsAmount() | number:'1.2-2' }}
                </p>
                <p class="text-[10px] text-slate-500 font-medium mt-1">
                  {{ payments().length }} payment receipts recorded
                </p>
              </div>
            </div>

            <!-- Card 4: Total Billed Volume -->
            <div class="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-sm flex flex-col justify-between hover:border-blue-300 transition-all">
              <div class="flex items-center justify-between">
                <span class="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Total Billed</span>
                <span class="p-1.5 rounded-lg bg-blue-50 text-blue-600 text-xs">
                  <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"/></svg>
                </span>
              </div>
              <div class="mt-2">
                <p class="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight">
                  ₹{{ totalInvoicedAmount() | number:'1.2-2' }}
                </p>
                <p class="text-[10px] text-slate-500 font-medium mt-1">
                  {{ invoices().length }} total tax/proforma invoices
                </p>
              </div>
            </div>

          </div>
        </div>

        <!-- Navigation Tabs & Toolbar -->
        <div class="px-5 sm:px-7 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-white">
          <div class="flex items-center gap-1.5 p-1 rounded-xl bg-slate-100 border border-slate-200/60">
            <button type="button" (click)="setActiveTab('invoices')"
                    class="px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-2"
                    [ngClass]="activeTab() === 'invoices'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'">
              <span>🧾 Invoices & Bills</span>
              <span class="px-1.5 py-0.2 rounded-full text-[10px] font-bold"
                    [ngClass]="activeTab() === 'invoices' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'">
                {{ invoices().length }}
              </span>
            </button>
            <button type="button" (click)="setActiveTab('payments')"
                    class="px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-2"
                    [ngClass]="activeTab() === 'payments'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'">
              <span>💳 Payment Receipts</span>
              <span class="px-1.5 py-0.2 rounded-full text-[10px] font-bold"
                    [ngClass]="activeTab() === 'payments' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'">
                {{ payments().length }}
              </span>
            </button>
            <button type="button" (click)="setActiveTab('statement')"
                    class="px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-2"
                    [ngClass]="activeTab() === 'statement'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'">
              <span>📊 Combined Statement</span>
            </button>
          </div>

          <!-- Controls when on Invoices tab -->
          @if (activeTab() === 'invoices') {
            <div class="flex items-center gap-2.5 flex-wrap">
              <div class="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg border border-slate-200/80 text-[11px] font-medium">
                <button type="button" (click)="setInvoiceFilter('all')"
                        class="px-2.5 py-1 rounded-md transition-all"
                        [ngClass]="invoiceFilter() === 'all' ? 'bg-white text-slate-900 font-bold shadow-xs' : 'text-slate-600 hover:text-slate-900'">
                  All ({{ invoices().length }})
                </button>
                <button type="button" (click)="setInvoiceFilter('unpaid')"
                        class="px-2.5 py-1 rounded-md transition-all"
                        [ngClass]="invoiceFilter() === 'unpaid' ? 'bg-rose-50 text-rose-700 font-bold shadow-xs' : 'text-slate-600 hover:text-rose-600'">
                  Unpaid ({{ unpaidInvoicesCount() }})
                </button>
                <button type="button" (click)="setInvoiceFilter('paid')"
                        class="px-2.5 py-1 rounded-md transition-all"
                        [ngClass]="invoiceFilter() === 'paid' ? 'bg-emerald-50 text-emerald-700 font-bold shadow-xs' : 'text-slate-600 hover:text-emerald-600'">
                  Paid ({{ paidInvoicesCount() }})
                </button>
              </div>

              <div class="relative">
                <input type="text" [(ngModel)]="searchQuery" placeholder="Search invoice #..."
                       class="pl-8 pr-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 placeholder-slate-400 outline-none focus:border-emerald-500 focus:bg-white w-40 sm:w-48 transition-all" />
                <svg class="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
              </div>
            </div>
          }
        </div>

        <!-- Scrollable Tab Content Area -->
        <div class="flex-1 min-h-0 overflow-y-auto p-5 sm:px-7 bg-slate-50/50">
          
          @if (loading()) {
            <div class="py-16 flex flex-col items-center justify-center gap-3 text-slate-500">
              <div class="w-8 h-8 rounded-full border-3 border-emerald-500/20 border-t-emerald-600 animate-spin"></div>
              <p class="text-xs font-medium">Loading ledger financial data...</p>
            </div>
          } @else {

            <!-- TAB 1: INVOICES LIST -->
            @if (activeTab() === 'invoices') {
              @if (!filteredInvoices().length) {
                <div class="py-16 text-center bg-white rounded-2xl border border-slate-200/80 p-8 shadow-xs">
                  <div class="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400 mx-auto mb-3">
                    <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/></svg>
                  </div>
                  <h4 class="font-bold text-slate-800 text-sm">No Invoices Found</h4>
                  <p class="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                    {{ searchQuery ? 'No invoices match your search keyword.' : 'There are no invoices matching the selected filter for this customer.' }}
                  </p>
                </div>
              } @else {
                <div class="space-y-2.5">
                  @for (inv of filteredInvoices(); track inv.id) {
                    <div class="bg-white rounded-2xl border border-slate-200/90 p-4 hover:border-emerald-400 hover:shadow-md transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 group">
                      
                      <!-- Left: Invoice Identity -->
                      <div class="flex items-start sm:items-center gap-3.5">
                        <div class="w-10 h-10 rounded-xl flex items-center justify-center text-slate-700 bg-slate-100 group-hover:bg-emerald-50 group-hover:text-emerald-700 transition-colors shrink-0">
                          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/></svg>
                        </div>
                        <div>
                          <div class="flex items-center gap-2 flex-wrap">
                            <span class="font-bold text-slate-900 group-hover:text-emerald-700 transition-colors text-sm">
                              {{ inv.invoice_number }}
                            </span>
                            <span class="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                              {{ inv.invoice_type }}
                            </span>
                            <span class="px-2 py-0.5 text-[10px] font-bold rounded-full flex items-center gap-1"
                                  [ngClass]="{
                                    'bg-emerald-50 text-emerald-700 border border-emerald-200': inv.status === 'Paid',
                                    'bg-amber-50 text-amber-700 border border-amber-200': inv.status === 'Partially Paid',
                                    'bg-rose-50 text-rose-700 border border-rose-200': inv.status === 'Unpaid'
                                  }">
                              <span class="w-1.5 h-1.5 rounded-full"
                                    [ngClass]="{
                                      'bg-emerald-500': inv.status === 'Paid',
                                      'bg-amber-500': inv.status === 'Partially Paid',
                                      'bg-rose-500': inv.status === 'Unpaid'
                                    }"></span>
                              {{ inv.status }}
                            </span>
                          </div>
                          <div class="flex items-center gap-3 text-xs text-slate-500 mt-1">
                            <span>Date: <strong class="text-slate-700 font-medium">{{ formatDate(inv.created_at) }}</strong></span>
                            @if (inv.subtotal) {
                              <span>• Taxable: ₹{{ inv.subtotal | number:'1.2-2' }}</span>
                            }
                            @if (inv.tax_amount) {
                              <span>• GST: ₹{{ inv.tax_amount | number:'1.2-2' }}</span>
                            }
                          </div>
                        </div>
                      </div>

                      <!-- Right: Amount & Action Buttons -->
                      <div class="flex items-center justify-between sm:justify-end gap-3.5 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                        <div class="text-left sm:text-right">
                          <span class="text-[10px] text-slate-400 font-semibold uppercase tracking-wider block">
                            {{ inv.status === 'Paid' ? 'Total Billed' : (inv.status === 'Partially Paid' ? 'Balance Due' : 'Total Billed') }}
                          </span>
                          <span class="font-extrabold text-base"
                                [ngClass]="inv.status === 'Paid' ? 'text-slate-900' : (invoiceBalanceDue(inv) > 0 ? 'text-rose-600' : 'text-slate-900')">
                            ₹{{ (inv.status === 'Paid' ? inv.total_amount : invoiceBalanceDue(inv)) | number:'1.2-2' }}
                          </span>
                          @if (inv.status === 'Partially Paid') {
                            <span class="block text-[10px] text-slate-400 mt-0.5">
                              of ₹{{ inv.total_amount | number:'1.2-2' }} billed
                            </span>
                          }
                        </div>
                        <div class="flex items-center gap-1.5 shrink-0">
                          <button type="button" (click)="onViewInvoice(inv.id)"
                                  class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1 transition-colors">
                            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/></svg>
                            View
                          </button>
                          @if (inv.status !== 'Paid') {
                            <button type="button" (click)="openPaymentForInvoice(inv)"
                                    class="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1 shadow-sm transition-all active:scale-95">
                              <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"/></svg>
                              Pay
                            </button>
                          }
                        </div>
                      </div>

                    </div>
                  }
                </div>
              }
            }

            <!-- TAB 2: PAYMENTS LIST -->
            @if (activeTab() === 'payments') {
              @if (!payments().length) {
                <div class="py-16 text-center bg-white rounded-2xl border border-slate-200/80 p-8 shadow-xs">
                  <div class="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400 mx-auto mb-3">
                    <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z"/></svg>
                  </div>
                  <h4 class="font-bold text-slate-800 text-sm">No Payment Records</h4>
                  <p class="text-xs text-slate-500 mt-1 max-w-sm mx-auto">No payments have been recorded for this customer yet.</p>
                  <button type="button" (click)="openPaymentModal()" class="mt-4 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-500 transition-colors">
                    + Record First Payment
                  </button>
                </div>
              } @else {
                <div class="space-y-2.5">
                  @for (pay of payments(); track pay.id) {
                    <div class="bg-white rounded-2xl border border-slate-200/90 p-4 hover:border-emerald-300 hover:shadow-md transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div class="flex items-center gap-3.5">
                        <div class="w-10 h-10 rounded-xl flex items-center justify-center text-emerald-600 bg-emerald-50 shrink-0">
                          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
                        </div>
                        <div>
                          <div class="flex items-center gap-2 flex-wrap">
                            <span class="font-bold text-slate-900 text-sm">
                              {{ pay.payment_code || ('RCP-' + pay.id) }}
                            </span>
                            <span class="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              {{ pay.payment_mode }}
                            </span>
                            @if (pay.is_advance || pay.invoice_id == null) {
                              <span class="px-2 py-0.5 rounded text-[10px] font-bold bg-violet-50 text-violet-700 border border-violet-200">
                                Advance
                              </span>
                            }
                            @if (pay.reference_no) {
                              <span class="text-[11px] font-mono text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                                Ref: {{ pay.reference_no }}
                              </span>
                            }
                          </div>
                          <p class="text-xs text-slate-500 mt-1">
                            Recorded on: <strong class="text-slate-700 font-medium">{{ formatDate(pay.payment_date || pay.created_at) }}</strong>
                          </p>
                        </div>
                      </div>

                      <div class="text-right">
                        <span class="text-[10px] text-slate-400 font-semibold uppercase tracking-wider block">Credit Amount</span>
                        <span class="font-extrabold text-base text-emerald-600">
                          +₹{{ pay.amount | number:'1.2-2' }}
                        </span>
                      </div>
                    </div>
                  }
                </div>
              }
            }

            <!-- TAB 3: COMBINED STATEMENT / TIMELINE -->
            @if (activeTab() === 'statement') {
              <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
                <div class="overflow-x-auto">
                  <table class="w-full text-left text-xs border-collapse min-w-[700px]">
                    <thead>
                      <tr class="bg-slate-50/90 text-slate-500 font-semibold border-b border-slate-200 uppercase tracking-wider text-[10px]">
                        <th class="py-3 px-4">Date</th>
                        <th class="py-3 px-4">Doc / Ref No</th>
                        <th class="py-3 px-4">Particulars</th>
                        <th class="py-3 px-4 text-right">Debit (+)</th>
                        <th class="py-3 px-4 text-right">Credit (-)</th>
                        <th class="py-3 px-4 text-right">Net Balance</th>
                      </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-100">
                      @for (row of statementTimeline(); track $index) {
                        <tr class="hover:bg-slate-50/80 transition-colors">
                          <td class="py-3 px-4 text-slate-600 font-medium">{{ formatDate(row.date) }}</td>
                          <td class="py-3 px-4">
                            <span class="font-bold font-mono" [ngClass]="row.type === 'Invoice' ? 'text-slate-800' : 'text-emerald-700'">
                              {{ row.refNo }}
                            </span>
                          </td>
                          <td class="py-3 px-4">
                            <div class="flex items-center gap-1.5">
                              <span class="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase"
                                    [ngClass]="row.type === 'Invoice' ? 'bg-blue-50 text-blue-700' : 'bg-emerald-50 text-emerald-700'">
                                {{ row.type }}
                              </span>
                              <span class="text-slate-700">{{ row.description }}</span>
                            </div>
                          </td>
                          <td class="py-3 px-4 text-right font-semibold text-slate-900">
                            {{ row.debit > 0 ? ('₹' + (row.debit | number:'1.2-2')) : '—' }}
                          </td>
                          <td class="py-3 px-4 text-right font-semibold text-emerald-600">
                            {{ row.credit > 0 ? ('₹' + (row.credit | number:'1.2-2')) : '—' }}
                          </td>
                          <td class="py-3 px-4 text-right font-extrabold"
                              [ngClass]="row.balance > 0 ? 'text-rose-600' : 'text-emerald-600'">
                            ₹{{ row.balance | number:'1.2-2' }}
                          </td>
                        </tr>
                      }
                      @if (!statementTimeline().length) {
                        <tr>
                          <td colspan="6" class="py-10 text-center text-slate-400 text-xs">
                            No ledger transactions recorded yet.
                          </td>
                        </tr>
                      }
                    </tbody>
                    @if (statementTimeline().length) {
                      <tfoot>
                        <tr class="bg-slate-100/80 font-bold border-t border-slate-200 text-slate-800">
                          <td colspan="3" class="py-3 px-4">Closing Balance</td>
                          <td class="py-3 px-4 text-right">₹{{ totalInvoicedAmount() | number:'1.2-2' }}</td>
                          <td class="py-3 px-4 text-right text-emerald-600">₹{{ totalPaymentsAmount() | number:'1.2-2' }}</td>
                          <td class="py-3 px-4 text-right text-sm"
                              [ngClass]="outstandingAmount() > 0 ? 'text-rose-600 font-extrabold' : 'text-emerald-600 font-extrabold'">
                            ₹{{ outstandingAmount() | number:'1.2-2' }}
                          </td>
                        </tr>
                      </tfoot>
                    }
                  </table>
                </div>
              </div>
            }

          }

        </div>

        <!-- Footer Bar -->
        <div class="px-5 sm:px-7 py-3 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0 text-xs text-slate-500">
          <div>
            Showing <strong class="text-slate-800">{{ activeTab() === 'invoices' ? filteredInvoices().length : (activeTab() === 'payments' ? payments().length : statementTimeline().length) }}</strong> items
          </div>
          <div class="flex items-center gap-2">
            <button type="button" (click)="closeModal()" class="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold transition-colors">
              Close
            </button>
          </div>
        </div>

      </div>
    </div>

    <!-- Quick Record Payment Modal (Nested Overlay) -->
    @if (showPaymentModal()) {
      <div class="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-100">
        <div class="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl p-6 flex flex-col space-y-4">
          <div class="flex items-center justify-between border-b border-slate-200 pb-3">
            <div>
              <h4 class="font-bold text-base text-slate-900">Record Customer Payment</h4>
              <p class="text-xs text-slate-500">{{ customerData()?.company_name | customerName }}</p>
            </div>
            <button type="button" (click)="closePaymentModal()" class="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100">
              ✕
            </button>
          </div>

          <div class="space-y-3 text-xs">
            <!-- Invoice target selector -->
            <div>
              <label class="font-semibold text-slate-700 block mb-1">Apply to Invoice</label>
              <select [(ngModel)]="selectedInvoiceId" (ngModelChange)="onPaymentInvoiceSelected($event)"
                      class="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-xs outline-none focus:border-emerald-500">
                <option [ngValue]="null">Advance / Prepaid (no invoice yet)</option>
                @for (inv of unpaidInvoicesList(); track inv.id) {
                  <option [ngValue]="inv.id">
                    {{ inv.invoice_number }} (Due: ₹{{ invoiceBalanceDue(inv) | number:'1.2-2' }})
                  </option>
                }
              </select>
            </div>

            <!-- Amount -->
            <div>
              <div class="flex justify-between items-center mb-1">
                <label class="font-semibold text-slate-700">Payment Amount (₹) *</label>
                @if (selectedInvoiceId) {
                  <button type="button" (click)="fillFullInvoiceAmount()" class="text-[10px] text-emerald-600 hover:underline font-bold">
                    Pay Full Due
                  </button>
                }
              </div>
              <input type="number" min="0.01" step="0.01" [(ngModel)]="paymentAmount" placeholder="Enter amount..."
                     class="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-bold text-sm outline-none focus:border-emerald-500" />
            </div>

            <!-- Payment Mode -->
            <div>
              <label class="font-semibold text-slate-700 block mb-1">Payment Mode *</label>
              <div class="grid grid-cols-3 gap-1.5">
                @for (mode of ['Cash', 'UPI', 'Bank Transfer', 'NEFT/RTGS', 'Cheque']; track mode) {
                  <button type="button" (click)="paymentMode = mode"
                          class="py-1.5 px-2 rounded-lg text-center text-xs font-semibold border transition-all"
                          [ngClass]="paymentMode === mode
                            ? 'bg-emerald-50 border-emerald-500 text-emerald-700 shadow-xs'
                            : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'">
                    {{ mode }}
                  </button>
                }
              </div>
            </div>

            <!-- Reference Number -->
            <div>
              <label class="font-semibold text-slate-700 block mb-1">Reference / UTR / Cheque No.</label>
              <input type="text" [(ngModel)]="paymentReference" placeholder="e.g. UTR12345678 or Cheque 00123"
                     class="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-xs outline-none focus:border-emerald-500" />
            </div>

            <!-- Payment Date -->
            <div>
              <label class="font-semibold text-slate-700 block mb-1">Payment Date *</label>
              <input type="date" [(ngModel)]="paymentDate"
                     class="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-xs outline-none focus:border-emerald-500" />
            </div>
          </div>

          <div class="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
            <button type="button" (click)="closePaymentModal()" [disabled]="paymentSubmitting()"
                    class="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors">
              Cancel
            </button>
            <button type="button" (click)="submitPayment()" [disabled]="paymentSubmitting() || !paymentAmount"
                    class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold disabled:opacity-50 flex items-center gap-1.5 shadow-sm">
              @if (paymentSubmitting()) {
                <div class="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                Saving...
              } @else {
                Confirm Payment
              }
            </button>
          </div>
        </div>
      </div>
    }
  `
})
export class CustomerLedgerModalComponent implements OnInit, OnChanges {
  @Input() customerId: number | null = null;
  @Input() customer: CustomerLedgerData | null = null;

  @Output() close = new EventEmitter<void>();
  @Output() viewInvoice = new EventEmitter<number>();
  @Output() paymentRecorded = new EventEmitter<void>();

  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly notification = inject(NotificationService);

  loading = signal(false);
  customerData = signal<CustomerLedgerData | null>(null);
  invoices = signal<LedgerInvoice[]>([]);
  payments = signal<LedgerPayment[]>([]);
  outstandingAmount = signal(0);
  creditBalance = signal(0);

  activeTab = signal<LedgerTab>('invoices');
  invoiceFilter = signal<InvoiceFilterStatus>('all');
  searchQuery = '';

  // Payment Modal State
  showPaymentModal = signal(false);
  selectedInvoiceId: number | null = null;
  paymentAmount: number | '' = '';
  paymentMode = 'UPI';
  paymentReference = '';
  paymentDate = new Date().toISOString().split('T')[0];
  paymentSubmitting = signal(false);

  // Computed metrics
  unpaidInvoicesList = computed(() => {
    return this.invoices().filter(inv => inv.status !== 'Paid');
  });

  unpaidInvoicesCount = computed(() => {
    return this.unpaidInvoicesList().length;
  });

  unpaidInvoicesAmount = computed(() => {
    return this.unpaidInvoicesList().reduce((sum, inv) => sum + this.invoiceBalanceDue(inv), 0);
  });

  paidInvoicesCount = computed(() => {
    return this.invoices().filter(inv => inv.status === 'Paid').length;
  });

  totalPaymentsAmount = computed(() => {
    return this.payments().reduce((sum, p) => sum + Number(p.amount || 0), 0);
  });

  totalInvoicedAmount = computed(() => {
    return this.invoices().reduce((sum, inv) => sum + Number(inv.total_amount || 0), 0);
  });

  filteredInvoices = computed(() => {
    let list = this.invoices();
    const filter = this.invoiceFilter();
    if (filter === 'unpaid') {
      list = list.filter(inv => inv.status !== 'Paid');
    } else if (filter === 'paid') {
      list = list.filter(inv => inv.status === 'Paid');
    }

    const query = this.searchQuery.trim().toLowerCase();
    if (query) {
      list = list.filter(inv =>
        inv.invoice_number?.toLowerCase().includes(query) ||
        inv.invoice_type?.toLowerCase().includes(query)
      );
    }
    return list;
  });

  // Statement Timeline (Sorted chronologically)
  statementTimeline = computed<StatementRow[]>(() => {
    const rows: StatementRow[] = [];

    // Add all invoices
    for (const inv of this.invoices()) {
      rows.push({
        date: inv.created_at || new Date().toISOString(),
        refNo: inv.invoice_number,
        type: 'Invoice',
        invoiceType: inv.invoice_type,
        description: `${inv.invoice_type} #${inv.invoice_number}`,
        debit: Number(inv.total_amount || 0),
        credit: 0,
        balance: 0,
        status: inv.status,
        rawItem: inv,
      });
    }

    // Add all payments
    for (const pay of this.payments()) {
      const isAdvance = pay.is_advance || pay.invoice_id == null;
      rows.push({
        date: pay.payment_date || pay.created_at || new Date().toISOString(),
        refNo: pay.payment_code || (`RCP-${pay.id}`),
        type: 'Payment',
        description: isAdvance
          ? `Advance / Prepaid via ${pay.payment_mode}${pay.reference_no ? ' (Ref: ' + pay.reference_no + ')' : ''}`
          : `Payment Received via ${pay.payment_mode}${pay.reference_no ? ' (Ref: ' + pay.reference_no + ')' : ''}`,
        debit: 0,
        credit: Number(pay.amount || 0),
        balance: 0,
        rawItem: pay,
      });
    }

    // Sort ascending by date to compute running balance
    rows.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    let running = 0;
    for (const row of rows) {
      running += (row.debit - row.credit);
      row.balance = running;
    }

    // Return in reverse (newest first) for user viewing
    return [...rows].reverse();
  });

  ngOnInit(): void {
    if (this.customer) {
      this.customerData.set(this.customer);
      this.outstandingAmount.set(this.customer.outstanding_amount || 0);
      this.creditBalance.set(this.customer.credit_balance || 0);
    }
    this.loadLedger();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['customerId'] && !changes['customerId'].firstChange) {
      this.loadLedger();
    }
    if (changes['customer'] && this.customer) {
      this.customerData.set(this.customer);
      this.outstandingAmount.set(this.customer.outstanding_amount || 0);
      this.creditBalance.set(this.customer.credit_balance || 0);
    }
  }

  loadLedger(): void {
    const id = this.customerId || this.customer?.id;
    if (!id) return;

    this.loading.set(true);
    // Request all invoices (unpaid_only: false) and payments with high limit for ledger
    this.api.get<CustomerLedgerResponse>(`customers/${id}/ledger`, {
      limit: 50,
      invoice_page: 1,
      payment_page: 1,
    }).subscribe({
      next: (res) => {
        if (res.customer) {
          this.customerData.set(res.customer);
        }
        this.invoices.set(res.invoices ?? []);
        this.payments.set(res.payments ?? []);
        this.outstandingAmount.set(res.outstanding_amount ?? res.customer?.outstanding_amount ?? 0);
        this.creditBalance.set(res.credit_balance ?? res.customer?.credit_balance ?? 0);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.notification.error('Failed to load customer ledger.');
      }
    });
  }

  setActiveTab(tab: LedgerTab): void {
    this.activeTab.set(tab);
  }

  setInvoiceFilter(filter: InvoiceFilterStatus): void {
    this.invoiceFilter.set(filter);
  }

  onViewInvoice(invoiceId: number): void {
    this.viewInvoice.emit(invoiceId);
  }

  closeModal(): void {
    this.close.emit();
  }

  /** Remaining amount still due on an invoice after payments. */
  invoiceBalanceDue(inv: LedgerInvoice): number {
    if (inv.balance_due != null && !Number.isNaN(Number(inv.balance_due))) {
      return Math.max(0, Number(inv.balance_due));
    }
    const total = Number(inv.total_amount || 0);
    const paid = Number(inv.paid_amount || 0);
    return Math.max(0, Math.round((total - paid) * 100) / 100);
  }

  openPaymentModal(): void {
    this.selectedInvoiceId = null;
    this.paymentAmount = this.outstandingAmount() > 0 ? this.outstandingAmount() : '';
    this.paymentMode = 'UPI';
    this.paymentReference = '';
    this.paymentDate = new Date().toISOString().split('T')[0];
    this.showPaymentModal.set(true);
  }

  openPaymentForInvoice(inv: LedgerInvoice): void {
    this.selectedInvoiceId = inv.id;
    this.paymentAmount = this.invoiceBalanceDue(inv);
    this.paymentMode = 'UPI';
    this.paymentReference = '';
    this.paymentDate = new Date().toISOString().split('T')[0];
    this.showPaymentModal.set(true);
  }

  onPaymentInvoiceSelected(invId: number | null): void {
    if (!invId) return;
    const inv = this.invoices().find(i => i.id === invId);
    if (inv) {
      this.paymentAmount = this.invoiceBalanceDue(inv);
    }
  }

  fillFullInvoiceAmount(): void {
    if (!this.selectedInvoiceId) return;
    const inv = this.invoices().find(i => i.id === this.selectedInvoiceId);
    if (inv) {
      this.paymentAmount = this.invoiceBalanceDue(inv);
    }
  }

  closePaymentModal(): void {
    this.showPaymentModal.set(false);
    this.selectedInvoiceId = null;
    this.paymentAmount = '';
  }

  submitPayment(): void {
    const id = this.customerId || this.customer?.id;
    if (!id || !this.paymentAmount) return;

    this.paymentSubmitting.set(true);
    this.api.post('payments', {
      invoice_id: this.selectedInvoiceId || undefined,
      customer_id: id,
      amount: Number(this.paymentAmount),
      payment_mode: this.paymentMode,
      reference_no: this.paymentReference,
      payment_date: this.paymentDate || new Date().toISOString().split('T')[0],
    }).subscribe({
      next: () => {
        this.notification.success('Payment recorded successfully.');
        this.paymentSubmitting.set(false);
        this.closePaymentModal();
        this.loadLedger();
        this.paymentRecorded.emit();
      },
      error: (err) => {
        this.paymentSubmitting.set(false);
        this.notification.error(err?.error?.error || 'Failed to record payment.');
      }
    });
  }

  printStatement(): void {
    const cust = this.customerData();
    const rows = this.statementTimeline();
    const printWindow = window.open('', '_blank', 'width=1000,height=800');
    if (!printWindow) {
      this.notification.error('Please allow popups to print statement.');
      return;
    }

    const totalDebit = this.totalInvoicedAmount();
    const totalCredit = this.totalPaymentsAmount();
    const netOutstanding = this.outstandingAmount();
    const generatedAt = new Date().toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
    const statementDate = new Date().toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });

    const html = `
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Account Statement - ${cust?.company_name || 'Customer'}</title>
        <style>
          *, *::before, *::after {
            box-sizing: border-box;
            margin: 0;
            padding: 0;
          }

          @page {
            size: A4 portrait;
            margin: 10mm 12mm 12mm 12mm;
          }

          html, body {
            width: 100%;
            background: #ffffff;
            color: #0f172a;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
            font-size: 12px;
            line-height: 1.4;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }

          .print-wrapper {
            width: 100%;
            max-width: 100%;
            margin: 0 auto;
            padding: 16px;
          }

          @media print {
            .print-wrapper {
              padding: 0;
            }
            .no-print {
              display: none !important;
            }
          }

          /* Top Header */
          .doc-header {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            border-bottom: 2.5px solid #0f172a;
            padding-bottom: 12px;
            margin-bottom: 16px;
          }
          .brand-title {
            font-size: 20px;
            font-weight: 800;
            letter-spacing: -0.5px;
            color: #047857;
            text-transform: uppercase;
          }
          .brand-subtitle {
            font-size: 11px;
            color: #64748b;
            margin-top: 3px;
            font-weight: 500;
          }
          .customer-heading {
            text-align: right;
          }
          .customer-company-name {
            font-size: 18px;
            font-weight: 800;
            color: #0f172a;
          }
          .customer-code-badge {
            display: inline-block;
            font-size: 11px;
            font-weight: 700;
            color: #334155;
            background: #f1f5f9;
            padding: 2px 8px;
            border-radius: 4px;
            margin-top: 3px;
          }

          /* Info Details Grid */
          .info-grid {
            display: grid;
            grid-template-columns: 1.2fr 1fr;
            gap: 16px;
            background: #f8fafc;
            border: 1px solid #e2e8f0;
            border-radius: 8px;
            padding: 12px 16px;
            margin-bottom: 16px;
          }
          .info-block h4 {
            font-size: 11px;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            color: #64748b;
            font-weight: 700;
            margin-bottom: 6px;
            border-bottom: 1px solid #e2e8f0;
            padding-bottom: 4px;
          }
          .info-row {
            display: flex;
            margin-bottom: 4px;
            font-size: 11.5px;
          }
          .info-label {
            width: 90px;
            color: #64748b;
            font-weight: 500;
            flex-shrink: 0;
          }
          .info-value {
            color: #0f172a;
            font-weight: 600;
            flex: 1;
          }

          /* Summary KPI Cards */
          .kpi-grid {
            display: grid;
            grid-template-columns: 1fr 1fr 1fr;
            gap: 12px;
            margin-bottom: 18px;
          }
          .kpi-card {
            background: #f8fafc;
            border: 1px solid #cbd5e1;
            border-radius: 8px;
            padding: 12px 14px;
          }
          .kpi-card.outstanding {
            background: #fff1f2;
            border-color: #fecdd3;
          }
          .kpi-card.payments {
            background: #f0fdf4;
            border-color: #bbf7d0;
          }
          .kpi-label {
            font-size: 10px;
            font-weight: 800;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            color: #64748b;
          }
          .kpi-card.outstanding .kpi-label {
            color: #9f1239;
          }
          .kpi-card.payments .kpi-label {
            color: #166534;
          }
          .kpi-value {
            font-size: 17px;
            font-weight: 800;
            margin-top: 4px;
            color: #0f172a;
          }
          .kpi-card.outstanding .kpi-value {
            color: #e11d48;
          }
          .kpi-card.payments .kpi-value {
            color: #059669;
          }
          .kpi-sub {
            font-size: 10px;
            color: #64748b;
            margin-top: 2px;
          }

          /* Transactions Table */
          .table-container {
            width: 100%;
            margin-bottom: 20px;
          }
          .ledger-table {
            width: 100%;
            border-collapse: collapse;
            table-layout: fixed;
            font-size: 11.5px;
          }
          .ledger-table thead {
            display: table-header-group;
          }
          .ledger-table tr {
            page-break-inside: avoid;
            page-break-after: auto;
          }
          .ledger-table th {
            background: #0f172a !important;
            color: #ffffff !important;
            padding: 9px 8px;
            font-size: 10.5px;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            border: 1px solid #0f172a;
          }
          .ledger-table td {
            padding: 8px 8px;
            border: 1px solid #e2e8f0;
            vertical-align: middle;
          }
          .ledger-table tbody tr:nth-child(even) {
            background-color: #f8fafc;
          }
          .col-date { width: 12%; text-align: left; }
          .col-ref { width: 18%; text-align: left; font-family: monospace; font-weight: 700; }
          .col-desc { width: 34%; text-align: left; }
          .col-debit { width: 12%; text-align: right; font-weight: 600; }
          .col-credit { width: 12%; text-align: right; font-weight: 600; color: #059669; }
          .col-balance { width: 12%; text-align: right; font-weight: 800; }

          .type-pill {
            display: inline-block;
            padding: 1px 6px;
            border-radius: 4px;
            font-size: 9.5px;
            font-weight: 700;
            text-transform: uppercase;
            margin-right: 4px;
          }
          .type-pill.invoice {
            background: #e0f2fe;
            color: #0369a1;
          }
          .type-pill.payment {
            background: #dcfce7;
            color: #15803d;
          }

          .ledger-table tfoot {
            display: table-footer-group;
          }
          .ledger-table tfoot tr td {
            background: #f1f5f9;
            font-weight: 800;
            border-top: 2px solid #0f172a;
            border-bottom: 2px solid #0f172a;
            padding: 10px 8px;
          }

          /* Signatures & Footer */
          .sign-section {
            display: flex;
            justify-content: space-between;
            margin-top: 36px;
            padding-top: 16px;
            page-break-inside: avoid;
          }
          .sign-box {
            text-align: center;
            width: 200px;
          }
          .sign-line {
            border-top: 1px dashed #64748b;
            margin-bottom: 6px;
            height: 35px;
          }
          .sign-label {
            font-size: 11px;
            font-weight: 700;
            color: #475569;
          }

          .doc-footer {
            margin-top: 28px;
            text-align: center;
            font-size: 10px;
            color: #94a3b8;
            border-top: 1px solid #e2e8f0;
            padding-top: 8px;
            page-break-inside: avoid;
          }
        </style>
      </head>
      <body>
        <div class="print-wrapper">
          <!-- Document Header -->
          <div class="doc-header">
            <div>
              <div class="brand-title">ACCOUNT STATEMENT</div>
              <div class="brand-subtitle">Statement Date: ${statementDate} | Generated: ${generatedAt}</div>
            </div>
            <div class="customer-heading">
              <div class="customer-company-name">${cust?.company_name || 'Customer Statement'}</div>
              <div class="customer-code-badge">Customer Code: ${cust?.customer_code || 'N/A'}</div>
            </div>
          </div>

          <!-- Info Details Grid -->
          <div class="info-grid">
            <div class="info-block">
              <h4>Customer Details</h4>
              <div class="info-row">
                <span class="info-label">Company:</span>
                <span class="info-value">${cust?.company_name || 'N/A'}</span>
              </div>
              <div class="info-row">
                <span class="info-label">Contact:</span>
                <span class="info-value">${cust?.name || 'N/A'} ${cust?.mobile ? '(' + cust.mobile + ')' : ''}</span>
              </div>
              <div class="info-row">
                <span class="info-label">Email:</span>
                <span class="info-value">${cust?.email || 'N/A'}</span>
              </div>
              <div class="info-row">
                <span class="info-label">Address:</span>
                <span class="info-value">${cust?.address || 'N/A'}</span>
              </div>
            </div>

            <div class="info-block">
              <h4>Statement Summary</h4>
              <div class="info-row">
                <span class="info-label">GSTIN / Tax ID:</span>
                <span class="info-value">${cust?.gst_number || 'N/A'}</span>
              </div>
              <div class="info-row">
                <span class="info-label">Statement As Of:</span>
                <span class="info-value">${statementDate}</span>
              </div>
              <div class="info-row">
                <span class="info-label">Total Entries:</span>
                <span class="info-value">${rows.length} transactions</span>
              </div>
              <div class="info-row">
                <span class="info-label">Account Status:</span>
                <span class="info-value" style="color: ${netOutstanding > 0 ? '#e11d48' : '#059669'}; font-weight: 800;">
                  ${netOutstanding > 0 ? 'Outstanding Debit Balance' : 'Account Settled / Clear'}
                </span>
              </div>
            </div>
          </div>

          <!-- KPI Summary Cards -->
          <div class="kpi-grid">
            <div class="kpi-card">
              <div class="kpi-label">Total Invoiced (Debit)</div>
              <div class="kpi-value">₹${totalDebit.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
              <div class="kpi-sub">${this.invoices().length} Invoices Tracked</div>
            </div>
            <div class="kpi-card payments">
              <div class="kpi-label">Total Received (Credit)</div>
              <div class="kpi-value">₹${totalCredit.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
              <div class="kpi-sub">${this.payments().length} Payments Credited</div>
            </div>
            <div class="kpi-card outstanding">
              <div class="kpi-label">Net Outstanding Balance</div>
              <div class="kpi-value">₹${netOutstanding.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
              <div class="kpi-sub">${netOutstanding > 0 ? 'Pending Settlement' : 'No Overdue Balance'}</div>
            </div>
          </div>

          <!-- Transactions Table -->
          <div class="table-container">
            <table class="ledger-table">
              <thead>
                <tr>
                  <th class="col-date">Date</th>
                  <th class="col-ref">Ref / Doc No</th>
                  <th class="col-desc">Particulars</th>
                  <th class="col-debit">Debit (+)</th>
                  <th class="col-credit">Credit (-)</th>
                  <th class="col-balance">Balance</th>
                </tr>
              </thead>
              <tbody>
                ${rows.map(r => `
                  <tr>
                    <td class="col-date">${this.formatDate(r.date)}</td>
                    <td class="col-ref">${r.refNo}</td>
                    <td class="col-desc">
                      <span class="type-pill ${r.type === 'Invoice' ? 'invoice' : 'payment'}">${r.type}</span>
                      <span>${r.description}</span>
                    </td>
                    <td class="col-debit">${r.debit > 0 ? '₹' + r.debit.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '—'}</td>
                    <td class="col-credit">${r.credit > 0 ? '₹' + r.credit.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '—'}</td>
                    <td class="col-balance" style="color: ${r.balance > 0 ? '#e11d48' : '#059669'};">
                      ₹${r.balance.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                  </tr>
                `).join('')}
                ${!rows.length ? `
                  <tr>
                    <td colspan="6" style="text-align: center; padding: 24px; color: #64748b;">
                      No ledger transactions found for this customer.
                    </td>
                  </tr>
                ` : ''}
              </tbody>
              ${rows.length ? `
                <tfoot>
                  <tr>
                    <td colspan="3" style="text-align: left;">CLOSING NET ACCOUNT BALANCE</td>
                    <td class="col-debit">₹${totalDebit.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    <td class="col-credit">₹${totalCredit.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    <td class="col-balance" style="color: ${netOutstanding > 0 ? '#e11d48' : '#059669'};">
                      ₹${netOutstanding.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                  </tr>
                </tfoot>
              ` : ''}
            </table>
          </div>

          <!-- Signatures Section -->
          <div class="sign-section">
            <div class="sign-box">
              <div class="sign-line"></div>
              <div class="sign-label">Prepared By (Accounts)</div>
            </div>
            <div class="sign-box">
              <div class="sign-line"></div>
              <div class="sign-label">Authorized Signatory</div>
            </div>
          </div>

          <!-- Footer -->
          <div class="doc-footer">
            This is a computer generated account statement from ERP Management System.
          </div>
        </div>

        <script>
          window.onload = function() {
            setTimeout(function() {
              window.print();
            }, 250);
          }
        </script>
      </body>
      </html>
    `;

    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();
  }

  formatDate(value?: string | null): string {
    if (!value) return 'N/A';
    return new Date(value).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  }
}
