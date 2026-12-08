import { Component, inject, signal, computed, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import { isDesignerRole, hasOperationalPermissions, canViewJobCharges } from '../../core/constants/role.constants';
import { Router, RouterLink } from '@angular/router';
import { DesignerDashboardComponent } from './designer-dashboard';
import { OperatorDashboardComponent } from './operator-dashboard';
import { CustomerNamePipe } from '../../core/pipes/customer-name.pipe';

interface JobCardItem {
  id: number;
  job_id: string;
  client: string;
  status: string;
  progress: number;
  material: string;
  operator: string;
  priority: string;
  deadline: string;
}

interface ReworkJobItem {
  id: number;
  job_id: string;
  client: string;
  status: string;
  remaining_qty?: number;
  material_source?: string;
  reason?: string | null;
  material: string;
}

interface BlockedJobItem {
  id: number;
  job_id: string;
  client: string;
  status: string;
  stage: string;
  reason: string;
  material: string;
  reported_material?: string | null;
  reported_thickness?: number | null;
  reported_qty?: number | null;
  reported_strokes?: number | null;
  blocked_at?: string | null;
  blocked_by?: string;
  priority: string;
}

interface PipelineStage {
  key: string;
  label: string;
  count: number;
  icon: string;
  route: string;
  statusParam?: string;
  color: string;
  jobNumbers: string[];
  jobs: JobCardItem[];
}

interface Workstation {
  id: number;
  code: string;
  name: string;
  type: string;
  capacity: string;
  status: string;
  activeJobsCount?: number;
  inProgressCount?: number;
  pendingCount?: number;
  runningJobNumber: string | null;
  runningJobId: number | null;
  clientName: string | null;
  material: string | null;
  operator: string;
  assignedJobs?: {
    id: number;
    job_number: string;
    status: string;
    customer_name: string;
    material: string;
    priority: string;
    created_at?: string;
  }[];
}

interface MaterialStat {
  material: string;
  count: number;
  percentage: number;
}

interface DashboardPeriod {
  from: string | null;
  to: string | null;
  label: string;
  is_current_month: boolean;
  is_all?: boolean;
}

interface DashboardData {
  period?: DashboardPeriod;
  totalRevenue: number;
  paidRevenue: number;
  totalOutstanding?: number;
  activeJobCards: number;
  pendingChargesCount: number;
  pendingInvoicingCount?: number;
  createdInvoicesCount?: number;
  pendingInquiries: number;
  totalCustomers: number;
  blockedCustomersCount?: number;
  activeMachines: number;
  oeePercentage: number;
  jobsInCutting: number;
  jobsInBending: number;
  jobsReadyDispatch: number;
  totalCompletedJobs: number;
  pipeline: PipelineStage[];
  workstations: Workstation[];
  materialDistribution: MaterialStat[];
  criticalJobs: JobCardItem[];
  blockedJobs?: BlockedJobItem[];
  blockedJobsCount?: number;
  reworkJobs?: ReworkJobItem[];
  reworkJobsCount?: number;
  pausedJobs?: any[];
  pausedJobsCount?: number;
  recentActivities: Array<{
    id: string;
    title: string;
    description: string;
    time: string;
    type: string;
    icon: string;
  }>;
}

function padDatePart(value: number): string {
  return String(value).padStart(2, '0');
}

function toYmd(date: Date): string {
  return `${date.getFullYear()}-${padDatePart(date.getMonth() + 1)}-${padDatePart(date.getDate())}`;
}

function currentMonthRange(): { from: string; to: string } {
  const now = new Date();
  return {
    from: toYmd(new Date(now.getFullYear(), now.getMonth(), 1)),
    to: toYmd(new Date(now.getFullYear(), now.getMonth() + 1, 0)),
  };
}

function formatDisplayDate(value: string): string {
  if (!value) return '';
  return new Date(`${value}T00:00:00`).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, DesignerDashboardComponent, OperatorDashboardComponent, CustomerNamePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (isDesigner()) {
      <app-designer-dashboard></app-designer-dashboard>
    } @else if (isOperator()) {
      <app-operator-dashboard></app-operator-dashboard>
    } @else {
      <div class="space-y-6 max-w-7xl mx-auto pb-12 animate-in fade-in duration-300">
        

        <div class="space-y-4 sm:space-y-6">

        <div class="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 shadow-xs">
          <div class="flex flex-col xl:flex-row xl:items-end xl:justify-between gap-4">
            <div class="min-w-0">
              <div class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider border"
                   [ngClass]="isCurrentMonthView()
                     ? 'bg-emerald-50 text-emerald-800 border-emerald-100'
                     : 'bg-blue-50 text-blue-800 border-blue-100'">
                <span class="material-symbols-outlined text-[15px]">calendar_month</span>
                {{ isCurrentMonthView() ? 'Current Month Status' : 'Custom Date Range' }}
              </div>
              <p class="text-sm font-semibold text-slate-800 mt-2">{{ periodLabel() }}</p>
              <p class="text-xs text-slate-500 mt-0.5">
                Dashboard loads this month by default. Select a date range and click Load to view other records.
              </p>
            </div>

            <div class="flex flex-col sm:flex-row sm:items-end gap-2.5">
              <label class="block">
                <span class="block text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1">From</span>
                <input type="date"
                       [ngModel]="fromDate()"
                       (ngModelChange)="fromDate.set($event)"
                       class="w-full sm:w-40 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-800 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15">
              </label>
              <label class="block">
                <span class="block text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1">To</span>
                <input type="date"
                       [ngModel]="toDate()"
                       (ngModelChange)="toDate.set($event)"
                       class="w-full sm:w-40 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-800 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15">
              </label>
              <button type="button"
                      (click)="applyDateFilter()"
                      [disabled]="dashboardLoading() || !fromDate() || !toDate()"
                      class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold shadow-sm shadow-emerald-600/20 transition-colors">
                {{ dashboardLoading() ? 'Loading…' : 'Load' }}
              </button>
              @if (!isCurrentMonthSelection()) {
                <button type="button"
                        (click)="resetToCurrentMonth()"
                        [disabled]="dashboardLoading()"
                        class="px-4 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors">
                  This Month
                </button>
              }
            </div>
          </div>
        </div>

        <!-- Core KPI Statistics Grid -->
        <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 sm:gap-5"
             [ngClass]="isBillingOnlyUser() ? (hasPermission('challan.independent.manage') ? 'xl:grid-cols-4' : 'xl:grid-cols-3') : 'xl:grid-cols-6'">
          
          <!-- Card 1: Active Job Cards (shop floor) -->
          @if ((hasPermission('jobcards.view') || isAdmin()) && !isBillingOnlyUser()) {
            <a [routerLink]="jobRegisterLink()"
               class="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs hover:border-emerald-300 hover:shadow-md transition-all group flex flex-col justify-between cursor-pointer">
              <div class="flex items-center justify-between">
                <span class="text-xs font-semibold text-slate-500 uppercase tracking-wider">Active Job Cards</span>
                <div class="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center border border-emerald-100 group-hover:bg-emerald-100 transition-colors">
                  <span class="material-symbols-outlined text-[20px]">receipt_long</span>
                </div>
              </div>

              <div class="mt-3">
                <div class="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                  {{ dashboardData()?.activeJobCards || 0 }}
                </div>
                <div class="flex items-center gap-2 mt-1.5 text-[11px] text-slate-500">
                  <span class="font-semibold text-emerald-700">{{ dashboardData()?.jobsInCutting || 0 }}</span> in Cutting •
                  <span class="font-semibold text-blue-700">{{ dashboardData()?.jobsInBending || 0 }}</span> in Bending
                </div>
              </div>
            </a>
          }

          @if (isBillingOnlyUser() && canViewCharges()) {
            <a routerLink="/production/charges"
               class="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs hover:border-amber-300 hover:shadow-md transition-all group flex flex-col justify-between cursor-pointer">
              <div class="flex items-center justify-between">
                <span class="text-xs font-semibold text-slate-500 uppercase tracking-wider">Pending Charges</span>
                <div class="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center border border-amber-100 group-hover:bg-amber-100 transition-colors">
                  <span class="material-symbols-outlined text-[20px]">payments</span>
                </div>
              </div>
              <div class="mt-3">
                <div class="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                  {{ pendingChargesTotal() }}
                </div>
                <div class="mt-1.5 text-[11px] text-slate-500 font-medium">
                  Jobs waiting for add charges
                </div>
              </div>
            </a>
          }

          @if (isBillingOnlyUser() && hasPermission('challan.independent.manage')) {
            <a [routerLink]="['/production/invoicing/delivery-challans']" [queryParams]="{ create: '1' }"
               class="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs hover:border-teal-300 hover:shadow-md transition-all group flex flex-col justify-between cursor-pointer">
              <div class="flex items-center justify-between">
                <span class="text-xs font-semibold text-slate-500 uppercase tracking-wider">Delivery Challan</span>
                <div class="w-9 h-9 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center border border-teal-100 group-hover:bg-teal-100 transition-colors">
                  <span class="material-symbols-outlined text-[20px]">local_shipping</span>
                </div>
              </div>
              <div class="mt-3">
                <div class="text-lg font-bold text-slate-900 tracking-tight">
                  + Create Challan
                </div>
                <div class="mt-1.5 text-[11px] text-slate-500 font-medium">
                  Generate independent Delivery Challan
                </div>
              </div>
            </a>
          }

          @if (isBillingOnlyUser() && hasPermission('production.invoicing.view')) {
            <a routerLink="/production/invoicing/pending"
               class="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs hover:border-emerald-300 hover:shadow-md transition-all group flex flex-col justify-between cursor-pointer">
              <div class="flex items-center justify-between">
                <span class="text-xs font-semibold text-slate-500 uppercase tracking-wider">Pending Invoicing</span>
                <div class="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center border border-emerald-100 group-hover:bg-emerald-100 transition-colors">
                  <span class="material-symbols-outlined text-[20px]">receipt_long</span>
                </div>
              </div>
              <div class="mt-3">
                <div class="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                  {{ pendingInvoicingTotal() }}
                </div>
                <div class="mt-1.5 text-[11px] text-slate-500 font-medium">
                  Jobs ready to invoice
                </div>
              </div>
            </a>
          }

          @if (isBillingOnlyUser() && hasPermission('production.invoicing.view')) {
            <a routerLink="/production/invoicing/created"
               class="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs hover:border-blue-300 hover:shadow-md transition-all group flex flex-col justify-between cursor-pointer">
              <div class="flex items-center justify-between">
                <span class="text-xs font-semibold text-slate-500 uppercase tracking-wider">Created Invoices</span>
                <div class="w-9 h-9 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center border border-blue-100 group-hover:bg-blue-100 transition-colors">
                  <span class="material-symbols-outlined text-[20px]">description</span>
                </div>
              </div>
              <div class="mt-3">
                <div class="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                  {{ dashboardData()?.createdInvoicesCount || 0 }}
                </div>
                <div class="mt-1.5 text-[11px] text-slate-500 font-medium">
                  Invoices already generated
                </div>
              </div>
            </a>
          }

          <!-- Card 2: Customer Outstanding Remaining Balance -->
          @if (hasPermission('invoices.view') || isAdmin()) {
            <a routerLink="/customers"
               class="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs hover:border-blue-300 hover:shadow-md transition-all group flex flex-col justify-between cursor-pointer">
              <div class="flex items-center justify-between">
                <span class="text-xs font-semibold text-slate-500 uppercase tracking-wider">Customer Outstanding</span>
                <div class="w-9 h-9 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center border border-blue-100 group-hover:bg-blue-100 transition-colors">
                  <span class="material-symbols-outlined text-[20px]">account_balance_wallet</span>
                </div>
              </div>

              <div class="mt-3">
                <div class="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                  ₹{{ ((dashboardData()?.totalOutstanding ?? ((dashboardData()?.totalRevenue || 0) - (dashboardData()?.paidRevenue || 0)))) | number:'1.0-0' }}
                </div>
                <div class="flex items-center gap-1.5 mt-1.5 text-[11px] text-slate-500 flex-wrap">
                  <span>₹{{ (dashboardData()?.totalRevenue || 0) | number:'1.0-0' }} invoiced</span>
                  <span>•</span>
                  <span class="text-emerald-700 font-semibold">₹{{ (dashboardData()?.paidRevenue || 0) | number:'1.0-0' }} collected</span>
                </div>
              </div>
            </a>
          }

          <!-- Card 3: Pending Inquiries -->
          @if (hasPermission('inquiries.view') || isAdmin()) {
            <a routerLink="/inquiries"
               class="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs hover:border-purple-300 hover:shadow-md transition-all group flex flex-col justify-between cursor-pointer">
              <div class="flex items-center justify-between">
                <span class="text-xs font-semibold text-slate-500 uppercase tracking-wider">Pending Inquiries</span>
                <div class="w-9 h-9 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center border border-purple-100 group-hover:bg-purple-100 transition-colors">
                  <span class="material-symbols-outlined text-[20px]">contact_support</span>
                </div>
              </div>

              <div class="mt-3">
                <div class="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                  {{ dashboardData()?.pendingInquiries || 0 }}
                </div>
                <div class="mt-1.5 text-[11px] text-slate-500 font-medium">
                  Awaiting review & estimation
                </div>
              </div>
            </a>
          }

          <!-- Card 4: Jobs Ready / Dispatch -->
          @if (hasPermission('production.view') || isAdmin()) {
            <a routerLink="/job-cards" [queryParams]="{ status: 'Dispatch' }"
               class="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs hover:border-teal-300 hover:shadow-md transition-all group flex flex-col justify-between cursor-pointer">
              <div class="flex items-center justify-between">
                <span class="text-xs font-semibold text-slate-500 uppercase tracking-wider">Ready for Dispatch</span>
                <div class="w-9 h-9 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center border border-teal-100 group-hover:bg-teal-100 transition-colors">
                  <span class="material-symbols-outlined text-[20px]">local_shipping</span>
                </div>
              </div>

              <div class="mt-3">
                <div class="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                  {{ dashboardData()?.jobsReadyDispatch || 0 }}
                </div>
                <div class="flex items-center gap-1.5 mt-1.5 text-[11px] text-slate-500">
                  <span>Facility Efficiency:</span>
                  <span class="font-bold text-emerald-700">{{ dashboardData()?.oeePercentage || 92 }}%</span>
                </div>
              </div>
            </a>
          }

          <!-- Card 5: Blocked Customers -->
          @if (hasPermission('customers.view') || isAdmin()) {
            <a routerLink="/customers" [queryParams]="{ is_blocked: 'true' }"
               class="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs hover:border-red-300 hover:shadow-md transition-all group flex flex-col justify-between cursor-pointer">
              <div class="flex items-center justify-between">
                <span class="text-xs font-semibold text-slate-500 uppercase tracking-wider">Blocked Customers</span>
                <div class="w-9 h-9 rounded-xl bg-red-50 text-red-700 flex items-center justify-center border border-red-100 group-hover:bg-red-100 transition-colors">
                  <span class="material-symbols-outlined text-[20px]">block</span>
                </div>
              </div>

              <div class="mt-3">
                <div class="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                  {{ dashboardData()?.blockedCustomersCount || 0 }}
                </div>
                <div class="flex items-center gap-1.5 mt-1.5 text-[11px] text-slate-500">
                  <span>Out of {{ dashboardData()?.totalCustomers || 0 }} total</span>
                </div>
              </div>
            </a>
          }

          <!-- Card 6: QC Blocked Jobs -->
          @if (isAdmin()) {
            <a routerLink="/qc-blocked-jobs"
               class="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs hover:border-rose-300 hover:shadow-md transition-all group flex flex-col justify-between cursor-pointer">
              <div class="flex items-center justify-between">
                <span class="text-xs font-semibold text-slate-500 uppercase tracking-wider">QC Blocked</span>
                <div class="w-9 h-9 rounded-xl bg-rose-50 text-rose-700 flex items-center justify-center border border-rose-100 group-hover:bg-rose-100 transition-colors">
                  <span class="material-symbols-outlined text-[20px]">gpp_bad</span>
                </div>
              </div>

              <div class="mt-3">
                <div class="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                  {{ dashboardData()?.blockedJobsCount || 0 }}
                </div>
                <div class="flex items-center gap-1.5 mt-1.5 text-[11px] text-slate-500">
                  <span class="font-semibold text-rose-700">Requires Admin Action</span>
                </div>
              </div>
            </a>
          }

        </div>

      </div>

        <!-- QC Blocked Jobs (Admin view) -->
        @if (isAdmin() && (dashboardData()?.blockedJobsCount || 0) > 0) {
          <div class="bg-white border border-rose-200/80 rounded-2xl p-6 shadow-xs space-y-4">
            <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <div class="flex items-center gap-2">
                  <h2 class="text-sm sm:text-base font-bold text-slate-900">QC Blocked Jobs</h2>
                  <span class="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-xs font-bold">
                    {{ dashboardData()?.blockedJobsCount }}
                  </span>
                </div>
                <p class="text-xs text-slate-400 mt-0.5">
                  Cutting or Bending QC rejected. Admin must approve before recut and Cutting QC, or the next process.
                </p>
              </div>
              <a routerLink="/qc-blocked-jobs"
                 class="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer">
                <span>Open Action Queue</span>
                <span class="material-symbols-outlined text-[14px]">arrow_forward</span>
              </a>
            </div>

            <div class="overflow-x-auto">
              <table class="w-full text-left">
                <thead>
                  <tr class="border-b border-slate-100 text-[11px] uppercase tracking-wider text-slate-400">
                    <th class="pb-2 pr-3 font-semibold">Job</th>
                    <th class="pb-2 pr-3 font-semibold">Customer</th>
                    <th class="pb-2 pr-3 font-semibold">Stage</th>
                    <th class="pb-2 pr-3 font-semibold">Reason</th>
                    <th class="pb-2 pr-3 font-semibold">Blocked</th>
                    <th class="pb-2 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  @for (job of dashboardData()?.blockedJobs || []; track job.id) {
                    <tr class="border-b border-slate-50 last:border-0">
                      <td class="py-3 pr-3">
                        <button type="button" (click)="openJobCard(job.id)"
                                class="text-xs font-bold text-emerald-700 hover:underline cursor-pointer">
                          {{ job.job_id }}
                        </button>
                        <div class="text-[10px] text-slate-400 mt-0.5">{{ job.material }}</div>
                      </td>
                      <td class="py-3 pr-3 text-xs text-slate-700 font-medium">{{ job.client }}</td>
                      <td class="py-3 pr-3">
                        <span class="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 text-[10px] font-bold border border-rose-100">
                          {{ job.stage }}
                        </span>
                      </td>
                      <td class="py-3 pr-3 text-xs text-slate-600 max-w-[220px]">
                        <span class="line-clamp-2" [title]="job.reason">{{ job.reason }}</span>
                      </td>
                      <td class="py-3 pr-3 text-[11px] text-slate-500">
                        {{ job.blocked_at | date:'dd MMM yyyy, h:mm a' }}
                        <div class="text-[10px] text-slate-400">{{ job.blocked_by }}</div>
                      </td>
                      <td class="py-3 text-right">
                        <a routerLink="/qc-blocked-jobs"
                           class="inline-flex items-center px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-[10px] font-bold shadow-sm transition-colors no-underline">
                          Activate
                        </a>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        }

        @if (isAdmin() && (dashboardData()?.reworkJobsCount || 0) > 0) {
          <div class="bg-white border border-orange-200/80 rounded-2xl p-6 shadow-xs space-y-4">
            <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <div class="flex items-center gap-2">
                  <h2 class="text-sm sm:text-base font-bold text-slate-900">QC Rework Jobs</h2>
                  <span class="px-2 py-0.5 rounded-full bg-orange-100 text-orange-800 text-xs font-bold">
                    {{ dashboardData()?.reworkJobsCount }}
                  </span>
                </div>
                <p class="text-xs text-slate-400 mt-0.5">
                  QC has not passed yet. Remaining quantity, remarks, and every cutting/QC step are on the job card.
                </p>
              </div>
              <a routerLink="/job-cards" [queryParams]="{ status: 'QC Rework' }"
                 class="px-3 py-1.5 rounded-xl bg-orange-50 hover:bg-orange-100 text-orange-700 text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer">
                <span>View QC Rework</span>
                <span class="material-symbols-outlined text-[14px]">arrow_forward</span>
              </a>
            </div>

            <div class="overflow-x-auto">
              <table class="w-full text-left">
                <thead>
                  <tr class="border-b border-slate-100 text-[11px] uppercase tracking-wider text-slate-400">
                    <th class="pb-2 pr-3 font-semibold">Job</th>
                    <th class="pb-2 pr-3 font-semibold">Customer</th>
                    <th class="pb-2 pr-3 font-semibold">Stage</th>
                    <th class="pb-2 pr-3 font-semibold">Remaining</th>
                    <th class="pb-2 pr-3 font-semibold">Remark</th>
                    <th class="pb-2 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  @for (job of dashboardData()?.reworkJobs || []; track job.id) {
                    <tr class="border-b border-slate-50 last:border-0">
                      <td class="py-3 pr-3">
                        <button type="button" (click)="openJobCard(job.id)"
                                class="text-xs font-bold text-emerald-700 hover:underline cursor-pointer">
                          {{ job.job_id }}
                        </button>
                        <div class="text-[10px] text-slate-400 mt-0.5">{{ job.material }}</div>
                      </td>
                      <td class="py-3 pr-3 text-xs text-slate-700 font-medium">{{ job.client }}</td>
                      <td class="py-3 pr-3">
                        <span class="px-2 py-0.5 rounded-full bg-orange-50 text-orange-700 text-[10px] font-bold border border-orange-100">
                          QC Rework
                        </span>
                        <div class="text-[10px] text-slate-400 mt-0.5">{{ job.status }}</div>
                      </td>
                      <td class="py-3 pr-3 text-xs font-semibold text-slate-800">
                        {{ job.remaining_qty || '—' }} pcs
                        <div class="text-[10px] text-slate-400">{{ job.material_source }}</div>
                      </td>
                      <td class="py-3 pr-3 text-xs text-slate-600 max-w-[220px]">
                        <span class="line-clamp-2" [title]="job.reason">{{ job.reason || '—' }}</span>
                      </td>
                      <td class="py-3 text-right">
                        <button type="button" (click)="openJobCard(job.id)"
                                class="inline-flex items-center px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-[10px] font-bold shadow-sm transition-colors">
                          Open Job Card
                        </button>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        }

        <!-- Paused Jobs (Admin view) -->
        @if (isAdmin() && (dashboardData()?.pausedJobsCount || 0) > 0) {
          <div class="bg-white border border-amber-200/80 rounded-2xl p-6 shadow-xs space-y-4">
            <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <div class="flex items-center gap-2">
                  <h2 class="text-sm sm:text-base font-bold text-slate-900">Paused Jobs</h2>
                  <span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-xs font-bold">
                    {{ dashboardData()?.pausedJobsCount }}
                  </span>
                </div>
                <p class="text-xs text-slate-400 mt-0.5">
                  Jobs stopped by operators during production.
                </p>
              </div>
            </div>

            <div class="overflow-x-auto">
              <table class="w-full text-left">
                <thead>
                  <tr class="border-b border-slate-100 text-[11px] uppercase tracking-wider text-slate-400">
                    <th class="pb-2 pr-3 font-semibold">Job</th>
                    <th class="pb-2 pr-3 font-semibold">Customer</th>
                    <th class="pb-2 pr-3 font-semibold">Stage</th>
                    <th class="pb-2 pr-3 font-semibold">Reason</th>
                    <th class="pb-2 pr-3 font-semibold">Operator</th>
                    <th class="pb-2 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  @for (job of dashboardData()?.pausedJobs || []; track job.id) {
                    <tr class="border-b border-slate-50 last:border-0">
                      <td class="py-3 pr-3">
                        <button type="button" (click)="openJobCard(job.id)"
                                class="text-xs font-bold text-emerald-700 hover:underline cursor-pointer">
                          {{ job.job_id }}
                        </button>
                        <div class="text-[10px] text-slate-400 mt-0.5">{{ job.material }}</div>
                      </td>
                      <td class="py-3 pr-3 text-xs text-slate-700 font-medium">{{ job.client }}</td>
                      <td class="py-3 pr-3">
                        <span class="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[10px] font-bold border border-amber-100">
                          {{ job.stage }}
                        </span>
                      </td>
                      <td class="py-3 pr-3 text-xs text-slate-600 max-w-[220px]">
                        <span class="font-semibold">{{ job.reason }}</span>
                        <div class="text-[10px] text-slate-500 mt-0.5" *ngIf="job.note">{{ job.note }}</div>
                      </td>
                      <td class="py-3 pr-3 text-[11px] text-slate-500">
                        {{ job.paused_by }}
                      </td>
                      <td class="py-3 text-right">
                        <button type="button" (click)="openJobCard(job.id)"
                                class="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-[10px] font-bold shadow-sm transition-colors">
                          View
                        </button>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        }

        <!-- Production Workflow Pipeline with Direct Navigation to Job Cards -->
        @if (hasPermission('production.view') || isAdmin() || isBillingOnlyUser()) {
          <div class="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-xs space-y-4">
            <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h2 class="text-sm sm:text-base font-bold text-slate-900">
                  {{ isBillingOnlyUser() ? 'Billing Queue' : 'Production Workflow Pipeline' }}
                </h2>
                <p class="text-xs text-slate-400 mt-0.5">
                  {{ isBillingOnlyUser()
                    ? 'Jobs waiting for charges or invoice'
                    : 'Showing ' + periodLabel() + '. Click any stage to view matching job cards' }}
                </p>
              </div>

              <div class="flex items-center gap-2">
                <a [routerLink]="jobRegisterLink()"
                   class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer">
                  <span>{{ isBillingOnlyUser() ? 'Open Invoicing' : 'View All Job Cards' }}</span>
                  <span class="material-symbols-outlined text-[14px]">arrow_forward</span>
                </a>
              </div>
            </div>

            <!-- Pipeline Stage Cards -->
            <div class="grid gap-2.5"
                 [ngClass]="isBillingOnlyUser() ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-10'">
              @for (stage of visiblePipeline(); track stage.key) {
                <div (click)="navigateToStageJobCards(stage)"
                     class="p-3 rounded-xl border border-slate-200/80 bg-slate-50/40 hover:bg-emerald-50/40 hover:border-emerald-300 hover:shadow-sm transition-all text-left flex flex-col justify-between cursor-pointer select-none relative group">
                  
                  <div class="flex items-center justify-between w-full mb-2">
                    <span class="material-symbols-outlined text-[18px] text-slate-400 group-hover:text-emerald-700 transition-colors">
                      {{ stage.icon }}
                    </span>
                    <span class="px-2 py-0.5 rounded-full text-[11px] font-bold"
                          [ngClass]="{
                            'bg-red-100 text-red-700 shadow-sm border border-red-200': (stage.key === 'charges' || stage.key === 'qc-blocked') && stage.count > 0,
                            'bg-orange-100 text-orange-800 shadow-sm border border-orange-200': stage.key === 'qc-rework' && stage.count > 0,
                            'bg-emerald-100 text-emerald-800': stage.count > 0 && stage.key !== 'charges' && stage.key !== 'qc-rework',
                            'bg-slate-200/70 text-slate-600': stage.count === 0
                          }">
                      {{ stage.count }}
                    </span>
                  </div>

                  <div>
                    <div class="flex items-center justify-between">
                      <h4 class="text-xs font-bold text-slate-800 leading-tight group-hover:text-emerald-700 transition-colors">
                        {{ stage.label }}
                      </h4>
                      <span class="material-symbols-outlined text-[14px] text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity">
                        chevron_right
                      </span>
                    </div>
                    
                    @if (stage.jobNumbers && stage.jobNumbers.length > 0) {
                      <div class="mt-1.5 flex flex-wrap gap-1">
                        <span (click)="navigateToJobSearch(stage.jobNumbers[0], stage, $event)"
                              title="Search this job card"
                              class="text-[10px] font-bold text-emerald-700 bg-emerald-100/90 hover:bg-emerald-200 px-1.5 py-0.5 rounded truncate max-w-full cursor-pointer transition-colors shadow-2xs">
                          {{ stage.jobNumbers[0] }}
                        </span>
                        @if (stage.jobNumbers.length > 1) {
                          <span class="text-[9px] text-slate-400 font-semibold self-center">+{{ stage.jobNumbers.length - 1 }} more</span>
                        }
                      </div>
                    } @else {
                      <p class="text-[10px] text-slate-400 mt-1">0 jobs</p>
                    }
                  </div>
                </div>
              }
            </div>
          </div>
        }

        <!-- Main Middle Section: Filtered Active Jobs & Workstation Statuses (2 cols) vs Material Mix & Activity (1 col) -->
        <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          <!-- Left Columns: Selected Stage Jobs Table & Workstations -->
          <div class="space-y-6" [ngClass]="(hasPermission('production.view') || isAdmin()) ? 'lg:col-span-2' : 'lg:col-span-3'">
            
            <!-- Live Active Jobs Table (Filtered by selected stage or showing all) -->
            @if (hasPermission('jobcards.view') || isAdmin()) {
              <div class="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-xs space-y-4">
                <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div>
                    <div class="flex items-center gap-2">
                      <h3 class="font-bold text-slate-900 text-sm sm:text-base">
                        @if (selectedStage()) {
                          {{ selectedStage()?.label }} Jobs
                        } @else if (isBillingOnlyUser()) {
                          Jobs Awaiting Billing
                        } @else {
                          Live Active Jobs
                        }
                      </h3>
                      <span class="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-xs font-bold">
                        {{ totalMatchingJobsCount() }}
                      </span>
                    </div>
                    <p class="text-xs text-slate-400 mt-0.5">
                      @if (selectedStage()) {
                        Showing top 10 job cards at the <strong>{{ selectedStage()?.label }}</strong> stage.
                      } @else if (isBillingOnlyUser()) {
                        Jobs waiting for add charges or invoice (showing top 10).
                      } @else {
                        Real-time status of jobs currently on the shop floor (showing top 10).
                      }
                    </p>
                  </div>

                  <div class="flex items-center gap-3">
                    @if (selectedStage()) {
                      <button type="button" (click)="openStageWorkflow(selectedStage()!)"
                              class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-semibold transition-all cursor-pointer">
                        <span>Go to {{ selectedStage()?.label }} Queue</span>
                        <span class="material-symbols-outlined text-[16px]">arrow_forward</span>
                      </button>
                    } @else {
                      <a [routerLink]="jobRegisterLink()"
                         class="text-xs font-semibold text-emerald-700 hover:text-emerald-800 transition-colors cursor-pointer">
                        {{ isBillingOnlyUser() ? 'Open invoicing queue →' : 'View All in Register →' }}
                      </a>
                    }
                  </div>
                </div>

                <div class="overflow-x-auto border border-slate-100 rounded-xl">
                  <table class="w-full text-left text-xs border-collapse min-w-[620px]">
                    <thead>
                      <tr class="bg-slate-50/80 text-slate-500 font-semibold border-b border-slate-200/80">
                        <th class="py-3 px-4">Job Number</th>
                        <th class="py-3 px-4">Client</th>
                        <th class="py-3 px-4">Material</th>
                        <th class="py-3 px-4 text-center">Status</th>
                        <th class="py-3 px-4">Progress</th>
                      </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-100">
                      @for (job of displayedJobs(); track job.id) {
                        <tr class="hover:bg-emerald-50/30 transition-colors cursor-pointer"
                            (click)="openJobCard(job.id)">
                          <td class="py-3 px-4 font-semibold text-emerald-700 hover:text-emerald-800">
                            {{ job.job_id }}
                          </td>
                          <td class="py-3 px-4 text-slate-800 font-medium truncate max-w-[150px]">
                            {{ job.client }}
                          </td>
                          <td class="py-3 px-4 text-slate-500 text-[11px]">
                            {{ job.material }}
                          </td>
                          <td class="py-3 px-4 text-center">
                            <span class="px-2.5 py-0.5 text-[10px] font-semibold uppercase rounded-md"
                                  [ngClass]="{
                                    'bg-emerald-100 text-emerald-800 border border-emerald-200': job.status === 'Ready to Dispatch' || job.status === 'Completed',
                                    'bg-blue-100 text-blue-800 border border-blue-200': job.status === 'Cutting' || job.status === 'Bending',
                                    'bg-indigo-100 text-indigo-800 border border-indigo-200': job.status.includes('QC'),
                                    'bg-amber-100 text-amber-800 border border-amber-200': job.status === 'Pending' || job.status === 'Charges'
                                  }">
                              {{ job.status }}
                            </span>
                          </td>
                          <td class="py-3 px-4 min-w-[120px]">
                            <div class="flex items-center gap-2">
                              <div class="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                <div class="h-full bg-emerald-500 rounded-full transition-all duration-500" [style.width.%]="job.progress"></div>
                              </div>
                              <span class="text-[11px] font-semibold text-slate-600">{{ job.progress }}%</span>
                            </div>
                          </td>
                        </tr>
                      } @empty {
                        <tr>
                          <td colspan="5" class="py-10 text-center text-slate-400 text-xs">
                            @if (selectedStage()) {
                              No active jobs in <strong>{{ selectedStage()?.label }}</strong> stage right now.
                            } @else if (isBillingOnlyUser()) {
                              No jobs are waiting for charges or invoicing.
                            } @else {
                              No active jobs currently in production.
                            }
                          </td>
                        </tr>
                      }
                    </tbody>
                  </table>

                  @if (totalMatchingJobsCount() > 10) {
                    <div class="px-4 py-3 bg-slate-50/80 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                      <span>Showing top <strong>10</strong> of <strong>{{ totalMatchingJobsCount() }}</strong> active jobs</span>
                      <a [routerLink]="jobRegisterLink()" class="font-semibold text-emerald-700 hover:text-emerald-800 flex items-center gap-1">
                        <span>View all {{ totalMatchingJobsCount() }} in register</span>
                        <span class="material-symbols-outlined text-[15px]">arrow_forward</span>
                      </a>
                    </div>
                  }
                </div>
              </div>
            }

            <!-- Workstation & Machine Health Live Monitor -->
            @if (hasPermission('machines.view') || hasPermission('production.view') || isAdmin()) {
              <div class="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-xs space-y-4">
                <div class="flex items-center justify-between">
                  <div>
                    <h3 class="font-bold text-slate-900 text-sm sm:text-base">Workstation & Machine Status</h3>
                    <p class="text-xs text-slate-400 mt-0.5">Live shop floor machine status and currently executing job cards</p>
                  </div>
                  <a routerLink="/machines" class="text-xs font-semibold text-emerald-700 hover:text-emerald-800 transition-colors">
                    Manage Machines →
                  </a>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  @for (machine of dashboardData()?.workstations; track machine.id) {
                    <div class="p-4 rounded-xl border border-slate-200/70 bg-slate-50/40 hover:border-emerald-300 transition-all flex flex-col justify-between">
                      <div class="flex items-start justify-between gap-2 mb-3">
                        <div class="flex items-center gap-2.5">
                          <div class="w-8 h-8 rounded-lg flex items-center justify-center border shrink-0"
                               [ngClass]="{
                                 'bg-emerald-50 text-emerald-700 border-emerald-200': machine.status === 'Active' && (machine.activeJobsCount || 0) > 0,
                                 'bg-slate-100 text-slate-600 border-slate-200': (machine.activeJobsCount || 0) === 0
                               }">
                            <span class="material-symbols-outlined text-[18px]">
                              {{ machine.type === 'Laser' ? 'precision_manufacturing' : 'hardware' }}
                            </span>
                          </div>
                          <div>
                            <h4 class="font-bold text-xs text-slate-900 leading-tight">{{ machine.name }}</h4>
                            <span class="text-[10px] text-slate-400">{{ machine.capacity }}</span>
                          </div>
                        </div>

                        <div class="flex items-center gap-1.5 shrink-0">
                          <button *ngIf="(machine.activeJobsCount || 0) > 0"
                                  type="button"
                                  (click)="viewWorkstationJobs(machine)"
                                  title="View Assigned Jobs"
                                  class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100 hover:border-blue-300 transition-colors flex items-center gap-1 cursor-pointer">
                            <span class="material-symbols-outlined text-[12px]">tune</span>
                            <span>Load: {{ machine.activeJobsCount }}</span>
                          </button>
                          <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold"
                                [ngClass]="{
                                  'bg-emerald-100 text-emerald-800 border border-emerald-200': machine.status === 'Active',
                                  'bg-slate-100 text-slate-700 border border-slate-200': machine.status !== 'Active'
                                }">
                            <span class="w-1.5 h-1.5 rounded-full"
                                  [ngClass]="machine.status === 'Active' ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'"></span>
                            {{ machine.status }}
                          </span>
                        </div>
                      </div>

                      <!-- Current Assigned Load & Running Job or Idle -->
                      <div class="pt-2.5 border-t border-slate-200/60 text-xs">
                        @if ((machine.activeJobsCount || 0) > 0) {
                          <div class="flex items-center justify-between text-[11px] font-medium text-slate-700 mb-2 pb-1.5 border-b border-slate-100">
                            <span class="flex items-center gap-1 text-slate-500 text-[10px]">
                              <span class="material-symbols-outlined text-[13px] text-blue-600">tune</span>
                              <span>Machine Load:</span>
                            </span>
                            <button type="button"
                                    (click)="viewWorkstationJobs(machine)"
                                    class="text-blue-700 hover:text-blue-900 font-bold text-[11px] inline-flex items-center gap-1 hover:underline cursor-pointer group">
                              <span>{{ machine.activeJobsCount }} {{ machine.activeJobsCount === 1 ? 'Job' : 'Jobs' }}</span>
                              <span class="text-[10px] text-slate-400 font-normal">
                                ({{ machine.inProgressCount || 0 }} cutting, {{ machine.pendingCount || 0 }} queued)
                              </span>
                              <span class="material-symbols-outlined text-[13px] text-blue-600 group-hover:translate-x-0.5 transition-transform">open_in_new</span>
                            </button>
                          </div>

                          @if (machine.runningJobNumber) {
                            <div class="flex items-center justify-between text-[11px] mb-1">
                              <span class="text-slate-400">
                                {{ (machine.inProgressCount || 0) > 0 ? 'Cutting Job:' : 'Next in Queue:' }}
                              </span>
                              <button type="button"
                                      (click)="openJobCard(machine.runningJobId || 0)"
                                      class="font-bold text-emerald-700 hover:underline cursor-pointer">
                                {{ machine.runningJobNumber }}
                              </button>
                            </div>
                            <div class="flex items-center justify-between text-[11px] text-slate-600">
                              <span class="truncate max-w-[140px] font-medium">{{ machine.clientName || 'Customer' }}</span>
                              <span class="text-slate-500 text-[10px]">{{ machine.material }}</span>
                            </div>
                            <div class="mt-1.5 text-[10px] text-slate-400 flex items-center gap-1">
                              <span class="material-symbols-outlined text-[13px]">person</span>
                              <span>Operator: {{ machine.operator }}</span>
                            </div>
                          }
                        } @else {
                          <div class="py-2.5 text-center text-slate-400 text-xs flex items-center justify-center gap-1.5">
                            <span class="material-symbols-outlined text-[15px] text-emerald-500">check_circle</span>
                            <span>0 Active Jobs • Machine Idle</span>
                          </div>
                        }
                      </div>
                    </div>
                  }
                </div>
              </div>
            }

          </div>

          <!-- Right 1 Column: Material Processing Breakdown & Live Activity Stream -->
          <div class="space-y-6">
            
            <!-- Material Processing Distribution Analytics -->
            @if (hasPermission('production.view') || isAdmin()) {
              <div class="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-xs space-y-4">
                <div>
                  <h3 class="font-bold text-slate-900 text-sm">Material Mix</h3>
                  <p class="text-xs text-slate-400 mt-0.5">Top materials processed across cutting & bending</p>
                </div>

                <div class="space-y-3.5">
                  @for (mat of dashboardData()?.materialDistribution; track mat.material) {
                    <div class="space-y-1.5">
                      <div class="flex items-center justify-between text-xs font-semibold">
                        <span class="text-slate-700 truncate max-w-[170px]">{{ mat.material }}</span>
                        <div class="flex items-center gap-2">
                          <span class="text-slate-400 text-[11px]">{{ mat.count }} jobs</span>
                          <span class="text-emerald-700 font-bold">{{ mat.percentage }}%</span>
                        </div>
                      </div>
                      <div class="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div class="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all duration-700"
                             [style.width.%]="mat.percentage"></div>
                      </div>
                    </div>
                  }
                </div>
              </div>
            }

            <!-- Dynamic Recent Activities Feed -->
            @if (hasPermission('production.view') || isAdmin()) {
              <div class="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-xs space-y-4">
                <div class="flex items-center justify-between">
                  <h3 class="font-bold text-slate-900 text-sm">Recent Activity</h3>
                  <span class="text-[11px] font-semibold text-slate-400">Live Log</span>
                </div>

                <div class="divide-y divide-slate-100">
                  @for (activity of dashboardData()?.recentActivities; track activity.id) {
                    <div class="py-3 flex items-start gap-3">
                      <div class="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 border"
                           [ngClass]="{
                             'bg-emerald-50 text-emerald-600 border-emerald-100': activity.type === 'success',
                             'bg-blue-50 text-blue-600 border-blue-100': activity.type === 'invoice',
                             'bg-purple-50 text-purple-600 border-purple-100': activity.type === 'inquiry',
                             'bg-slate-50 text-slate-600 border-slate-200': activity.type === 'general' || activity.type === 'info'
                           }">
                        <span class="material-symbols-outlined text-[16px]">{{ activity.icon }}</span>
                      </div>
                      <div class="flex-1 min-w-0">
                        <div class="flex items-center justify-between gap-2">
                          <span class="text-xs font-semibold text-slate-900 truncate">{{ activity.title }}</span>
                          <span class="text-[10px] text-slate-400 shrink-0 font-medium">{{ activity.time }}</span>
                        </div>
                        <p class="text-[11px] text-slate-500 mt-0.5 line-clamp-2 leading-relaxed">
                          {{ activity.description }}
                        </p>
                      </div>
                    </div>
                  } @empty {
                    <div class="py-6 text-center text-slate-400 text-xs">
                      No recent activities logged today.
                    </div>
                  }
                </div>
              </div>
            }

          </div>

        </div>

        <!-- Workstation Assigned Jobs Modal -->
        <div *ngIf="selectedWorkstationForJobs()" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-fade-in">
          <div class="w-full max-w-3xl max-h-[85vh] rounded-2xl bg-white border border-slate-200 shadow-2xl flex flex-col overflow-hidden">
            
            <!-- Modal Header -->
            <div class="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/80">
              <div class="flex items-center gap-3">
                <div class="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center border border-blue-200">
                  <span class="material-symbols-outlined text-[22px]">
                    {{ selectedWorkstationForJobs()?.type === 'Laser' ? 'precision_manufacturing' : 'hardware' }}
                  </span>
                </div>
                <div>
                  <div class="flex items-center gap-2">
                    <h3 class="font-bold text-base text-slate-900">{{ selectedWorkstationForJobs()?.name }}</h3>
                    <span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-100 text-blue-800 border border-blue-200">
                      {{ selectedWorkstationForJobs()?.assignedJobs?.length || selectedWorkstationForJobs()?.activeJobsCount || 0 }} Active Jobs
                    </span>
                  </div>
                  <p class="text-xs text-slate-500 mt-0.5">
                    {{ selectedWorkstationForJobs()?.code }} • 
                    {{ selectedWorkstationForJobs()?.capacity }} • 
                    {{ selectedWorkstationForJobs()?.type }} Workstation
                  </p>
                </div>
              </div>

              <button type="button" 
                      (click)="selectedWorkstationForJobs.set(null)" 
                      class="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 rounded-xl transition-colors cursor-pointer">
                <span class="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <!-- Modal Content: Jobs Table -->
            <div class="p-6 overflow-y-auto flex-1 space-y-4">
              @if (selectedWorkstationForJobs()?.assignedJobs && (selectedWorkstationForJobs()?.assignedJobs?.length || 0) > 0) {
                <div class="rounded-xl border border-slate-200/80 overflow-hidden shadow-2xs">
                  <table class="w-full text-left text-xs">
                    <thead class="bg-slate-50/90 text-slate-500 font-semibold border-b border-slate-200/80">
                      <tr>
                        <th class="py-3 px-4">Job Number</th>
                        <th class="py-3 px-4">Customer</th>
                        <th class="py-3 px-4">Material / Spec</th>
                        <th class="py-3 px-4">Status</th>
                        <th class="py-3 px-4">Priority</th>
                        <th class="py-3 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-100 text-slate-700">
                      @for (job of selectedWorkstationForJobs()?.assignedJobs; track job.id) {
                        <tr class="hover:bg-blue-50/40 transition-colors">
                          <td class="py-3 px-4 font-bold">
                            <button type="button"
                                    (click)="openJobCard(job.id); selectedWorkstationForJobs.set(null)"
                                    class="text-blue-700 hover:text-blue-900 hover:underline flex items-center gap-1.5 cursor-pointer">
                              <span class="material-symbols-outlined text-[15px] text-blue-600">receipt_long</span>
                              <span>{{ job.job_number }}</span>
                            </button>
                          </td>
                          <td class="py-3 px-4 font-medium text-slate-800">
                            {{ job.customer_name | customerName }}
                          </td>
                          <td class="py-3 px-4 text-slate-600">
                            {{ job.material }}
                          </td>
                          <td class="py-3 px-4">
                            <span class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border"
                                  [ngClass]="{
                                    'bg-emerald-50 text-emerald-700 border-emerald-200': job.status === 'Cutting' || job.status === 'Bending',
                                    'bg-amber-50 text-amber-700 border-amber-200': job.status === 'Pending',
                                    'bg-blue-50 text-blue-700 border-blue-200': job.status === 'In Progress'
                                  }">
                              <span class="w-1.5 h-1.5 rounded-full mr-1"
                                    [ngClass]="{
                                      'bg-emerald-500 animate-pulse': job.status === 'Cutting' || job.status === 'Bending',
                                      'bg-amber-400': job.status === 'Pending',
                                      'bg-blue-500': job.status === 'In Progress'
                                    }"></span>
                              {{ job.status }}
                            </span>
                          </td>
                          <td class="py-3 px-4">
                            <span class="text-[11px] font-medium"
                                  [ngClass]="{
                                    'text-rose-600 font-bold': job.priority === 'Urgent',
                                    'text-amber-600 font-semibold': job.priority === 'High',
                                    'text-slate-500': job.priority === 'Normal' || !job.priority
                                  }">
                              {{ job.priority || 'Normal' }}
                            </span>
                          </td>
                          <td class="py-3 px-4 text-right">
                            <button type="button"
                                    (click)="openJobCard(job.id); selectedWorkstationForJobs.set(null)"
                                    class="px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 hover:border-blue-300 rounded-lg text-slate-700 hover:text-blue-700 font-semibold text-[11px] inline-flex items-center gap-1 shadow-2xs transition-all cursor-pointer">
                              <span>Open</span>
                              <span class="material-symbols-outlined text-[13px]">arrow_forward</span>
                            </button>
                          </td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              } @else {
                <div class="py-12 text-center bg-slate-50 rounded-xl border border-slate-200/60 p-6">
                  <div class="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 mx-auto flex items-center justify-center mb-2">
                    <span class="material-symbols-outlined text-2xl">check_circle</span>
                  </div>
                  <h4 class="text-sm font-bold text-slate-800">Workstation is Idle</h4>
                  <p class="text-xs text-slate-500 mt-1">No active cutting or bending jobs currently assigned to this machine.</p>
                </div>
              }
            </div>

            <!-- Modal Footer -->
            <div class="px-6 py-3.5 bg-slate-50/80 border-t border-slate-100 flex items-center justify-between">
              <span class="text-xs text-slate-500">
                Showing {{ selectedWorkstationForJobs()?.assignedJobs?.length || 0 }} assigned jobs
              </span>
              <div class="flex items-center gap-2.5">
                <button type="button" 
                        (click)="selectedWorkstationForJobs.set(null)"
                        class="px-4 py-2 border border-slate-200 bg-white hover:bg-slate-100 rounded-xl text-xs font-semibold text-slate-700 transition-colors cursor-pointer">
                  Close
                </button>
              </div>
            </div>

          </div>
        </div>

      </div>
    }
  `
})
export class DashboardComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly notification = inject(NotificationService);

  public dashboardData = signal<DashboardData | null>(null);
  public pendingChargesCount = signal(0);
  public selectedStageKey = signal<string | null>(null);
  public unblockingJobId = signal<number | null>(null);
  public dashboardLoading = signal(false);
  public fromDate = signal(currentMonthRange().from);
  public toDate = signal(currentMonthRange().to);
  public appliedFromDate = signal(currentMonthRange().from);
  public appliedToDate = signal(currentMonthRange().to);

  public isCurrentMonthView = computed(() => {
    const current = currentMonthRange();
    return this.appliedFromDate() === current.from && this.appliedToDate() === current.to;
  });

  public isCurrentMonthSelection = computed(() => {
    const current = currentMonthRange();
    return this.fromDate() === current.from && this.toDate() === current.to;
  });

  public periodLabel = computed(() => {
    const apiLabel = this.dashboardData()?.period?.label;
    if (apiLabel) return apiLabel;
    if (this.isCurrentMonthView()) {
      return new Date().toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
    }
    return `${formatDisplayDate(this.appliedFromDate())} – ${formatDisplayDate(this.appliedToDate())}`;
  });

  public selectedStage = computed(() => {
    const key = this.selectedStageKey();
    if (!key) return null;
    const stages = this.dashboardData()?.pipeline || [];
    return stages.find(s => s.key === key) || null;
  });

  public visiblePipeline = computed(() => {
    const pipeline = this.dashboardData()?.pipeline || [];
    if (this.isBillingOnlyUser()) {
      return pipeline.filter(s => s.key === 'charges' || s.key === 'invoicing');
    }
    return pipeline;
  });

  public billingJobs = computed(() => {
    const stages = this.visiblePipeline();
    return stages.flatMap(stage => stage.jobs || []);
  });

  public totalMatchingJobsCount = computed(() => {
    const stage = this.selectedStage();
    if (stage && stage.jobs) {
      return stage.count || stage.jobs.length;
    }
    if (this.isBillingOnlyUser()) {
      return this.billingJobs().length;
    }
    return this.dashboardData()?.activeJobCards || this.dashboardData()?.criticalJobs?.length || 0;
  });

  public displayedJobs = computed(() => {
    const stage = this.selectedStage();
    if (stage && stage.jobs) {
      return stage.jobs.slice(0, 10);
    }
    if (this.isBillingOnlyUser()) {
      return this.billingJobs().slice(0, 10);
    }
    const list = this.dashboardData()?.criticalJobs || [];
    return list.slice(0, 10);
  });

  get todayFormatted(): string {
    return new Date().toLocaleDateString('en-IN', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  }

  get currentUser() {
    return this.auth.currentUser;
  }

  hasPermission(code: string): boolean {
    return this.auth.hasPermission(code);
  }

  hasAnyPermission(...codes: string[]): boolean {
    return this.auth.hasAnyPermission(...codes);
  }

  isDesigner() {
    return isDesignerRole(this.auth);
  }

  isOperator(): boolean {
    return hasOperationalPermissions(this.auth);
  }

  isBillingUser(): boolean {
    return this.hasPermission('production.charges.view')
      || this.hasPermission('production.charges.manage')
      || this.hasPermission('production.invoicing.view')
      || this.hasPermission('production.invoicing.manage');
  }

  isBillingOnlyUser(): boolean {
    return this.isBillingUser() && !this.isAdmin() && !this.hasPermission('production.view');
  }

  canLoadDashboard(): boolean {
    return this.isAdmin()
      || this.hasPermission('production.view')
      || this.hasPermission('jobcards.view')
      || this.isBillingUser();
  }

  jobRegisterLink(): string {
    if (this.auth.hasPermission('jobcards.create')) {
      return '/job-cards';
    }
    return this.fallbackJobListRoute();
  }

  pendingChargesTotal(): number {
    return this.dashboardData()?.pendingChargesCount ?? this.pendingChargesCount();
  }

  pendingInvoicingTotal(): number {
    return this.dashboardData()?.pendingInvoicingCount
      ?? this.visiblePipeline().find(s => s.key === 'invoicing')?.count
      ?? 0;
  }

  isAdmin(): boolean {
    const user = this.currentUser();
    return user?.role?.toLowerCase() === 'admin' || user?.role_code?.toLowerCase() === 'admin';
  }

  canViewCharges(): boolean {
    return canViewJobCharges(this.auth);
  }

  ngOnInit() {
    if (!this.isDesigner() && !this.isOperator()) {
      if (this.canViewCharges()) {
        this.fetchPendingChargesCount();
      }
      if (this.canLoadDashboard()) {
        this.fetchAdminDashboard();
      }
    }
  }

  navigateToNewJob() {
    this.router.navigate(['/job-cards/new']);
  }

  navigateToStageJobCards(stage: PipelineStage) {
    if (stage.route && stage.route !== '/job-cards') {
      this.router.navigate([stage.route]);
      return;
    }
    if (!this.auth.hasPermission('jobcards.create')) {
      this.router.navigateByUrl(this.fallbackJobListRoute());
      return;
    }
    const status = stage.statusParam || stage.label;
    this.router.navigate(['/job-cards'], {
      queryParams: { status }
    });
  }

  navigateToJobSearch(jobNumber: string, stage: PipelineStage, event: MouseEvent) {
    event.stopPropagation();
    if (!this.auth.hasPermission('jobcards.create')) {
      this.router.navigateByUrl(this.fallbackJobListRoute());
      return;
    }
    this.router.navigate(['/job-cards'], {
      queryParams: { search: jobNumber }
    });
  }

  selectStage(stage: PipelineStage) {
    if (this.selectedStageKey() === stage.key) {
      // Toggle off if already selected
      this.selectedStageKey.set(null);
    } else {
      this.selectedStageKey.set(stage.key);
    }
  }

  clearStageFilter() {
    this.selectedStageKey.set(null);
  }

  openStageWorkflow(stage: PipelineStage) {
    if (stage.route) {
      this.router.navigateByUrl(stage.route);
    }
  }

  openJobCard(jobId: number) {
    if (!jobId) return;
    if (this.auth.hasPermission('jobcards.create') || this.auth.hasPermission('production.charges.manage') || this.auth.hasPermission('production.invoicing.manage')) {
      this.router.navigate(['/job-cards', jobId]);
      return;
    }
    this.router.navigate(['/production/job-cards', jobId, 'view']);
  }

  private fallbackJobListRoute(): string {
    if (this.auth.hasPermission('production.invoicing.view')) {
      return '/production/invoicing/pending';
    }
    if (this.auth.hasPermission('production.charges.view')) {
      return '/production/charges';
    }
    return '/dashboard';
  }

  formatDate(value?: string | null): string {
    if (!value) return '—';
    return new Date(value).toLocaleDateString('en-IN', {
      month: 'short',
      day: 'numeric'
    });
  }

  selectedWorkstationForJobs = signal<Workstation | null>(null);

  viewWorkstationJobs(ws: Workstation) {
    this.selectedWorkstationForJobs.set(ws);
  }

  fetchPendingChargesCount() {
    this.api.get<{ total?: number }>('job-cards', {
      workflow_stage: 'charges',
      page: 1,
      limit: 1,
    }).subscribe({
      next: (res) => this.pendingChargesCount.set(res.total ?? 0),
      error: () => this.pendingChargesCount.set(0),
    });
  }

  fetchAdminDashboard() {
    const from = this.fromDate();
    const to = this.toDate();
    if (!from || !to) {
      this.notification.error('Please select both From and To dates.');
      return;
    }
    if (from > to) {
      this.notification.error('From date cannot be after To date.');
      return;
    }

    this.dashboardLoading.set(true);
    this.api.get<DashboardData>('dashboard/admin', {
      from_date: from,
      to_date: to,
    }).subscribe({
      next: (data) => {
        this.dashboardData.set(data);
        this.appliedFromDate.set(from);
        this.appliedToDate.set(to);
        this.dashboardLoading.set(false);
      },
      error: (err) => {
        this.dashboardLoading.set(false);
        console.error('Failed to load admin dashboard:', err);
        this.notification.error('Failed to load dashboard records.');
      }
    });
  }

  applyDateFilter() {
    this.fetchAdminDashboard();
  }

  resetToCurrentMonth() {
    const current = currentMonthRange();
    this.fromDate.set(current.from);
    this.toDate.set(current.to);
    this.fetchAdminDashboard();
  }

  activateBlockedJob(job: BlockedJobItem) {
    if (!job?.id || this.unblockingJobId()) return;
    this.unblockingJobId.set(job.id);
    this.api.post(`job-cards/${job.id}/unblock-qc`, {}).subscribe({
      next: () => {
        this.notification.success(`Job ${job.job_id} activated. It can now proceed to the next stage.`);
        this.unblockingJobId.set(null);
        this.fetchAdminDashboard();
      },
      error: (err: { error?: { error?: string } }) => {
        this.unblockingJobId.set(null);
        this.notification.error(err?.error?.error || 'Failed to activate job card.');
      },
    });
  }
}
