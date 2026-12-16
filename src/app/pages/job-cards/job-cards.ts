import * as XLSX from 'xlsx';
import { Component, inject, signal, OnInit, OnDestroy, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subject, switchMap, debounceTime, takeUntil } from 'rxjs';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import { extractListItems } from '../../core/utils/api-response.helper';
import { RouterLink, ActivatedRoute, Router } from '@angular/router';
import { jobCardDisplayStatus, jobCardStatusAt, machineDisplayName, cuttingOperatorName } from '../../features/job-card/models/job-card.model';
import { CustomerNamePipe } from '../../core/pipes/customer-name.pipe';
import { CustomerPrivacyService } from '../../core/services/customer-privacy.service';

interface JobCardListResponse {
  total: number;
  page: number;
  limit: number;
  jobCards: any[];
  period?: { from?: string | null; to?: string | null };
  summary?: {
    total: number;
    running: number;
    completed: number;
    pendingQc: number;
    dispatchReady: number;
    qcBlocked: number;
    qcRework?: number;
  };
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

@Component({
  selector: 'app-job-cards',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, MatPaginatorModule, CustomerNamePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    .operator-menu-backdrop {
      position: fixed;
      inset: 0;
      z-index: 9998;
    }
    .operator-menu-panel {
      position: fixed;
      z-index: 9999;
      width: 280px;
      overflow-y: auto;
      overflow-x: hidden;
      overscroll-behavior: contain;
      scrollbar-width: thin;
      scrollbar-color: #94a3b8 transparent;
    }
    .operator-menu-panel::-webkit-scrollbar {
      width: 8px;
    }
    .operator-menu-panel::-webkit-scrollbar-thumb {
      background: #94a3b8;
      border-radius: 8px;
    }
  `],
  template: `
    <div class="space-y-6 pb-12">
      
      <!-- Summary KPI Cards & Actions -->
      <div class="grid grid-cols-2 lg:grid-cols-8 gap-3">
        <div (click)="setQuickFilter('')"
             class="bg-white rounded-[12px] p-2.5 border shadow-sm hover:shadow-md transition-all relative overflow-hidden group cursor-pointer"
             [ngClass]="filterStatus === '' && !filterQcBlocked && !filterQcRework ? 'border-blue-500 ring-2 ring-blue-500/20' : 'border-gray-200'">
          <div class="absolute -right-4 -top-4 w-12 h-12 bg-blue-500/10 rounded-full group-hover:scale-150 transition-transform duration-500"></div>
          <div class="flex justify-between items-center relative z-10">
            <div>
              <p class="text-[9px] font-semibold text-gray-500 uppercase tracking-wider mb-0.5">Total Jobs</p>
              <h3 class="text-lg font-bold text-gray-900 leading-none">{{ stats.total }}</h3>
            </div>
            <span class="material-symbols-outlined text-blue-500 text-[20px]">data_usage</span>
          </div>
        </div>

        <div (click)="setQuickFilter('Cutting')"
             class="bg-white rounded-[12px] p-2.5 border shadow-sm hover:shadow-md transition-all relative overflow-hidden group cursor-pointer"
             [ngClass]="filterStatus === 'Cutting' || filterStatus === 'Bending' ? 'border-amber-500 ring-2 ring-amber-500/20' : 'border-gray-200'">
          <div class="absolute -right-4 -top-4 w-12 h-12 bg-amber-500/10 rounded-full group-hover:scale-150 transition-transform duration-500"></div>
          <div class="flex justify-between items-center relative z-10">
            <div>
              <p class="text-[9px] font-semibold text-gray-500 uppercase tracking-wider mb-0.5">Running</p>
              <h3 class="text-lg font-bold text-gray-900 leading-none">{{ stats.running }}</h3>
            </div>
            <span class="material-symbols-outlined text-amber-500 text-[20px]">precision_manufacturing</span>
          </div>
        </div>

        <div (click)="setQuickFilter('Completed')"
             class="bg-white rounded-[12px] p-2.5 border shadow-sm hover:shadow-md transition-all relative overflow-hidden group cursor-pointer"
             [ngClass]="filterStatus === 'Completed' ? 'border-emerald-500 ring-2 ring-emerald-500/20' : 'border-gray-200'">
          <div class="absolute -right-4 -top-4 w-12 h-12 bg-emerald-500/10 rounded-full group-hover:scale-150 transition-transform duration-500"></div>
          <div class="flex justify-between items-center relative z-10">
            <div>
              <p class="text-[9px] font-semibold text-gray-500 uppercase tracking-wider mb-0.5">Completed</p>
              <h3 class="text-lg font-bold text-gray-900 leading-none">{{ stats.completed }}</h3>
            </div>
            <span class="material-symbols-outlined text-emerald-500 text-[20px]">task_alt</span>
          </div>
        </div>

        <div (click)="setQuickFilter('Cutting QC')"
             class="bg-white rounded-[12px] p-2.5 border shadow-sm hover:shadow-md transition-all relative overflow-hidden group cursor-pointer"
             [ngClass]="filterStatus === 'Cutting QC' || filterStatus === 'Bending QC' ? 'border-purple-500 ring-2 ring-purple-500/20' : 'border-gray-200'">
          <div class="absolute -right-4 -top-4 w-12 h-12 bg-purple-500/10 rounded-full group-hover:scale-150 transition-transform duration-500"></div>
          <div class="flex justify-between items-center relative z-10">
            <div>
              <p class="text-[9px] font-semibold text-gray-500 uppercase tracking-wider mb-0.5">Pending QC</p>
              <h3 class="text-lg font-bold text-gray-900 leading-none">{{ stats.pendingQc }}</h3>
            </div>
            <span class="material-symbols-outlined text-purple-500 text-[20px]">fact_check</span>
          </div>
        </div>

        <div (click)="setQuickFilter('QC Blocked')"
             class="bg-white rounded-[12px] p-2.5 border shadow-sm hover:shadow-md transition-all relative overflow-hidden group cursor-pointer"
             [ngClass]="filterQcBlocked ? 'border-rose-500 ring-2 ring-rose-500/20' : 'border-gray-200'">
          <div class="absolute -right-4 -top-4 w-12 h-12 bg-rose-500/10 rounded-full group-hover:scale-150 transition-transform duration-500"></div>
          <div class="flex justify-between items-center relative z-10">
            <div>
              <p class="text-[9px] font-semibold text-gray-500 uppercase tracking-wider mb-0.5">QC Blocked</p>
              <h3 class="text-lg font-bold text-gray-900 leading-none">{{ stats.qcBlocked }}</h3>
            </div>
            <span class="material-symbols-outlined text-rose-500 text-[20px]">gpp_bad</span>
          </div>
        </div>

        <div (click)="setQuickFilter('QC Rework')"
             class="bg-white rounded-[12px] p-2.5 border shadow-sm hover:shadow-md transition-all relative overflow-hidden group cursor-pointer"
             [ngClass]="filterQcRework ? 'border-orange-500 ring-2 ring-orange-500/20' : 'border-gray-200'">
          <div class="absolute -right-4 -top-4 w-12 h-12 bg-orange-500/10 rounded-full group-hover:scale-150 transition-transform duration-500"></div>
          <div class="flex justify-between items-center relative z-10">
            <div>
              <p class="text-[9px] font-semibold text-gray-500 uppercase tracking-wider mb-0.5">QC Rework</p>
              <h3 class="text-lg font-bold text-gray-900 leading-none">{{ stats.qcRework }}</h3>
            </div>
            <span class="material-symbols-outlined text-orange-500 text-[20px]">replay</span>
          </div>
        </div>

        <div (click)="setQuickFilter('Dispatch')"
             class="bg-white rounded-[12px] p-2.5 border shadow-sm hover:shadow-md transition-all relative overflow-hidden group cursor-pointer"
             [ngClass]="filterStatus === 'Dispatch' ? 'border-cyan-500 ring-2 ring-cyan-500/20' : 'border-gray-200'">
          <div class="absolute -right-4 -top-4 w-12 h-12 bg-cyan-500/10 rounded-full group-hover:scale-150 transition-transform duration-500"></div>
          <div class="flex justify-between items-center relative z-10">
            <div>
              <p class="text-[9px] font-semibold text-gray-500 uppercase tracking-wider mb-0.5">Dispatch Ready</p>
              <h3 class="text-lg font-bold text-gray-900 leading-none">{{ stats.dispatchReady }}</h3>
            </div>
            <span class="material-symbols-outlined text-cyan-500 text-[20px]">local_shipping</span>
          </div>
        </div>
        
        <!-- Create Job Card Button (Action Card) -->
        <a *ngIf="canCreateJobCard()" routerLink="/job-cards/new"
           class="bg-emerald-600 hover:bg-emerald-500 text-white rounded-[12px] p-2 shadow-sm shadow-emerald-600/20 transition-all relative overflow-hidden group flex flex-col items-center justify-center hover:-translate-y-0.5 active:translate-y-0 cursor-pointer min-h-[56px] border border-emerald-500/50">
          <div class="absolute -right-4 -top-4 w-12 h-12 bg-white/10 rounded-full group-hover:scale-150 transition-transform duration-500"></div>
          <div class="flex items-center gap-1.5 relative z-10 font-bold">
            <span class="material-symbols-outlined text-[18px]">add_box</span>
            <span class="text-[11px] uppercase tracking-wide">Create Job</span>
          </div>
        </a>
      </div>

      <!-- Premium Filter Toolbar -->
      <div class="bg-white p-3 rounded-[18px] border border-gray-200 shadow-sm space-y-3">
        <div class="flex flex-col xl:flex-row gap-4 items-center">
          <div class="w-full xl:w-1/3 relative group">
            <span class="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-[16px] group-focus-within:text-emerald-500 transition-colors">search</span>
            <input type="text"
                   [(ngModel)]="searchQuery"
                   (ngModelChange)="onSearchChange()"
                   placeholder="Search job number, customer, material..."
                   class="w-full pl-9 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none transition-all text-xs font-medium text-gray-900 placeholder-gray-400" />
          </div>
          
          <div class="w-full xl:w-2/3 grid grid-cols-2 md:grid-cols-5 gap-3">
            <div class="relative">
              <span class="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-[16px]">rule</span>
              <select [(ngModel)]="filterStatus" (ngModelChange)="onFilterStatusChange()"
                      class="w-full pl-9 pr-8 py-2 bg-gray-50 border border-gray-200 rounded-xl outline-none appearance-none text-xs font-medium text-gray-700 cursor-pointer focus:border-emerald-500 transition-colors">
                <option value="">All Statuses</option>
                <option value="Pending">Pending</option>
                <option value="Cutting">Cutting</option>
                <option value="Cutting QC">Cutting QC</option>
                <option value="Bending">Bending</option>
                <option value="Bending QC">Bending QC</option>
                <option value="Charges">Charges</option>
                <option value="Invoicing">Invoicing</option>
                <option value="Dispatch">Dispatch</option>
                <option value="Completed">Completed</option>
                <option value="QC Blocked">QC Blocked</option>
                <option value="QC Rework">QC Rework</option>
              </select>
            </div>
            <div class="relative">
              <span class="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-[16px]">precision_manufacturing</span>
              <select [(ngModel)]="filterMachine" (ngModelChange)="onFilterChange()"
                      class="w-full pl-9 pr-8 py-2 bg-gray-50 border border-gray-200 rounded-xl outline-none appearance-none text-xs font-medium text-gray-700 cursor-pointer focus:border-emerald-500 transition-colors">
                <option value="">All Machines</option>
                <option *ngFor="let m of machines()" [value]="m.id">{{ m.name }} {{ m.capacity ? '(' + m.capacity + ')' : '' }}</option>
              </select>
            </div>
            <div class="relative">
              <div *ngIf="operatorMenuOpen()"
                   class="operator-menu-backdrop"
                   (click)="operatorMenuOpen.set(false)"></div>
              <button type="button"
                      (click)="toggleOperatorMenu($event)"
                      class="relative w-full pl-9 pr-8 py-2 bg-gray-50 border border-gray-200 rounded-xl outline-none text-xs font-medium text-gray-700 cursor-pointer focus:border-emerald-500 transition-colors text-left">
                <span class="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-[16px]">engineering</span>
                {{ operatorFilterLabel() }}
                <span class="material-symbols-outlined absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 text-[16px]">expand_more</span>
              </button>
              <div *ngIf="operatorMenuOpen()"
                   class="operator-menu-panel bg-white border border-gray-200 rounded-xl shadow-xl py-1"
                   [style.top.px]="operatorMenuPos().top"
                   [style.left.px]="operatorMenuPos().left"
                   [style.max-height.px]="operatorMenuPos().maxHeight"
                   (wheel)="onOperatorMenuWheel($event)">
                <button type="button"
                        (click)="selectOperatorFilter('')"
                        class="w-full text-left px-3 py-1.5 text-xs hover:bg-gray-50"
                        [class.font-semibold]="!filterOperator"
                        [class.text-emerald-700]="!filterOperator">
                  All Operators
                </button>
                <ng-container *ngIf="allOperatorsGrouped().cutting.length">
                  <div class="px-3 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-gray-400">Cutting Operators</div>
                  <button *ngFor="let op of allOperatorsGrouped().cutting"
                          type="button"
                          (click)="selectOperatorFilter('cutting:' + op.id)"
                          class="w-full text-left px-3 py-1.5 text-xs hover:bg-gray-50"
                          [class.font-semibold]="filterOperator === 'cutting:' + op.id"
                          [class.text-emerald-700]="filterOperator === 'cutting:' + op.id">
                    {{ op.full_name }}
                  </button>
                </ng-container>
                <ng-container *ngIf="allOperatorsGrouped().designer.length">
                  <div class="px-3 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-gray-400">Designers</div>
                  <div *ngFor="let op of allOperatorsGrouped().designer"
                       class="flex items-center gap-1 px-1 hover:bg-gray-50">
                    <button type="button"
                            (click)="selectOperatorFilter('designer:' + op.id)"
                            class="flex-1 min-w-0 truncate text-left px-2 py-1.5 text-xs"
                            [class.font-semibold]="filterOperator === 'designer:' + op.id"
                            [class.text-emerald-700]="filterOperator === 'designer:' + op.id">
                      {{ op.full_name }}
                    </button>
                    <button type="button"
                            (click)="downloadDesignerDailyReport(op.id, op.full_name || op.username); $event.stopPropagation()"
                            class="shrink-0 mr-1 p-1 rounded-md text-rose-500 hover:bg-rose-50 hover:text-rose-600"
                            title="Download {{ op.full_name }} daily report">
                      <span class="material-symbols-outlined text-[16px] leading-none">picture_as_pdf</span>
                    </button>
                  </div>
                </ng-container>
                <ng-container *ngIf="allOperatorsGrouped().bending.length">
                  <div class="px-3 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-gray-400">Bending Operators</div>
                  <button *ngFor="let op of allOperatorsGrouped().bending"
                          type="button"
                          (click)="selectOperatorFilter('bending:' + op.id)"
                          class="w-full text-left px-3 py-1.5 text-xs hover:bg-gray-50"
                          [class.font-semibold]="filterOperator === 'bending:' + op.id"
                          [class.text-emerald-700]="filterOperator === 'bending:' + op.id">
                    {{ op.full_name }}
                  </button>
                </ng-container>
              </div>
            </div>
            <div class="relative">
              <span class="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-[16px]">layers</span>
              <select [(ngModel)]="filterMaterial" (ngModelChange)="onFilterChange()"
                      class="w-full pl-9 pr-8 py-2 bg-gray-50 border border-gray-200 rounded-xl outline-none appearance-none text-xs font-medium text-gray-700 cursor-pointer focus:border-emerald-500 transition-colors">
                <option value="">All Materials</option>
                <optgroup *ngFor="let material of materials()" [label]="material.material_name">
                  <option [value]="material.material_name">
                    {{ material.material_name }} (All)
                  </option>
                  <option *ngFor="let sub of activeSubCategories(material)" [value]="material.material_name + '|' + sub.name">
                    ├─ {{ sub.name }}
                  </option>
                </optgroup>
              </select>
            </div>
            <div class="relative flex items-center col-span-2 gap-2">
              <div class="relative flex-1 flex items-center">
                <span class="material-symbols-outlined absolute left-3 text-gray-400 text-[16px] z-10">calendar_month</span>
                <input type="date" [(ngModel)]="filterStartDate" (ngModelChange)="onDateFilterChange()" class="w-1/2 pl-9 pr-2 py-2 bg-gray-50 border border-gray-200 rounded-l-xl outline-none text-xs font-medium text-gray-700 focus:border-emerald-500 transition-colors" title="From date">
                <input type="date" [(ngModel)]="filterEndDate" (ngModelChange)="onDateFilterChange()" class="w-1/2 px-2 py-2 bg-gray-50 border border-gray-200 border-l-0 rounded-r-xl outline-none text-xs font-medium text-gray-700 focus:border-emerald-500 transition-colors" title="To date">
              </div>
              @if (!isCurrentMonthFilter()) {
                <button type="button" (click)="resetToCurrentMonth()" class="h-full px-3 bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 rounded-xl text-[11px] font-bold whitespace-nowrap">
                  This Month
                </button>
              }
              <button (click)="downloadDailyReport()" [disabled]="!filterStartDate" class="h-full px-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl flex items-center gap-1.5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-sm border border-emerald-700/50" title="Download Daily Production Report (Requires Start Date)">
                <span class="material-symbols-outlined text-[18px]">picture_as_pdf</span>
                <span class="text-xs font-bold tracking-wide">PDF</span>
              </button>
              <button (click)="downloadTodayReport()" class="h-full px-3 bg-blue-600 hover:bg-blue-500 text-white rounded-xl flex items-center gap-1.5 transition-colors shadow-sm border border-blue-700/50" title="Download Today's Report">
                <span class="material-symbols-outlined text-[18px]">today</span>
                <span class="text-xs font-bold tracking-wide">Today's</span>
              </button>
            </div>
          </div>
        </div>

        <div class="flex items-center gap-2 pt-1 flex-wrap">
          <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border"
                [ngClass]="isCurrentMonthFilter() ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-blue-50 text-blue-700 border-blue-200'">
            {{ isCurrentMonthFilter() ? 'Current month' : 'Custom date range' }}
          </span>
          @if (filterStatus) {
            <span class="text-[11px] text-gray-500 font-medium">Status:</span>
            <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
              <span>{{ filterStatus }}</span>
              <button type="button" (click)="setQuickFilter('')" class="hover:text-emerald-900 cursor-pointer text-sm leading-none">×</button>
            </span>
          }
        </div>
      </div>

      <!-- Job Cards Table View -->
      <div class="bg-white border border-gray-200 rounded-[18px] shadow-sm overflow-hidden">
        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse">
            <thead>
              <tr class="bg-gray-50/50 border-b border-gray-200 text-[11px] font-semibold text-gray-800 uppercase tracking-wider">
                <th class="py-2 px-3 whitespace-nowrap cursor-pointer hover:bg-gray-100 transition-colors" (click)="onSort('job_number')">
                  Job Reference <span *ngIf="sortBy === 'job_number'" class="inline-block">{{ sortOrder === 'asc' ? '↑' : '↓' }}</span>
                </th>
                <th class="py-2 px-3 whitespace-nowrap cursor-pointer hover:bg-gray-100 transition-colors" (click)="onSort('job_date')">
                  Date <span *ngIf="sortBy === 'job_date' || sortBy === 'created_at'" class="inline-block">{{ sortOrder === 'asc' ? '↑' : '↓' }}</span>
                </th>
                <th class="py-2 px-3 whitespace-nowrap cursor-pointer hover:bg-gray-100 transition-colors" (click)="onSort('customer')">
                  Customer <span *ngIf="sortBy === 'customer'" class="inline-block">{{ sortOrder === 'asc' ? '↑' : '↓' }}</span>
                </th>
                <th class="py-2 px-3 whitespace-nowrap cursor-pointer hover:bg-gray-100 transition-colors" (click)="onSort('material_name')">
                  Material / Thickness <span *ngIf="sortBy === 'material_name'" class="inline-block">{{ sortOrder === 'asc' ? '↑' : '↓' }}</span>
                </th>
                <th class="py-2 px-3 whitespace-nowrap cursor-pointer hover:bg-gray-100 transition-colors" (click)="onSort('machine_no')">
                  Machine & Operator <span *ngIf="sortBy === 'machine_no'" class="inline-block">{{ sortOrder === 'asc' ? '↑' : '↓' }}</span>
                </th>
                <th class="py-2 px-3 whitespace-nowrap cursor-pointer hover:bg-gray-100 transition-colors" (click)="onSort('status')">
                  Status <span *ngIf="sortBy === 'status'" class="inline-block">{{ sortOrder === 'asc' ? '↑' : '↓' }}</span>
                </th>
                <th class="py-2 px-3 whitespace-nowrap">Status Date</th>
                <th class="py-2 px-3 text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-gray-100 text-sm">
              <ng-container *ngFor="let card of jobCards(); trackBy: trackJobCard">
                <!-- Main Row -->
                <tr class="hover:bg-emerald-50/30 transition-colors group">
                  <td class="py-2 px-3 align-middle">
                    <div>
                      <a [routerLink]="['/job-cards', card.id]" class="text-sm font-medium text-gray-900 hover:text-emerald-600 transition-colors tracking-tight no-underline">{{ card.job_number }}</a>
                    </div>
                  </td>
                  <td class="py-2 px-3 align-middle text-gray-600 font-mono text-[11px] whitespace-nowrap">
                    {{ (card.created_at || card.job_date) | date:'dd MMM yyyy, h:mm a' }}
                  </td>
                  <td class="py-2 px-3 align-middle">
                    <div class="flex items-center gap-2">
                      <span class="font-medium text-gray-900 truncate max-w-[200px]" [title]="(card.customer?.company_name || card.customer?.name) | customerName">
                        {{ (card.customer?.company_name || card.customer?.name) | customerName }}
                      </span>
                    </div>
                  </td>
                  <td class="py-2 px-3 align-middle">
                    <div class="flex flex-col">
                      <span class="font-medium text-gray-900">{{ card.material_name }}<span *ngIf="card.sub_material_name" class="text-emerald-700 font-semibold text-xs ml-1">({{ card.sub_material_name }})</span></span>
                      <span class="text-[11px] text-gray-500">{{ card.thickness_mm }}mm • {{ card.gas_type }}</span>
                    </div>
                  </td>
                  <td class="py-2 px-3 align-middle">
                    <div class="flex flex-col">
                      <span class="font-medium text-gray-900">{{ getMachineName(card) }}</span>
                      <span class="text-[11px] text-gray-500 truncate max-w-[150px]">{{ cuttingOperatorName(card) }}</span>
                    </div>
                  </td>
                  <td class="py-2 px-3 align-middle">
                    <span class="px-2 py-0.5 text-[10px] font-semibold uppercase rounded-full tracking-wider border whitespace-nowrap inline-block"
                          [ngClass]="{
                            'bg-rose-50 text-rose-600 border-rose-200': card.is_qc_blocked,
                            'bg-orange-50 text-orange-700 border-orange-200': !card.is_qc_blocked && card.qc_rework,
                            'bg-amber-50 text-amber-600 border-amber-200': card.is_paused && !card.is_qc_blocked && !card.qc_rework,
                            'bg-orange-50 text-orange-600 border-orange-200': !card.is_paused && !card.is_qc_blocked && !card.qc_rework && card.status === 'Pending',
                            'bg-blue-50 text-blue-600 border-blue-200': !card.is_paused && !card.is_qc_blocked && !card.qc_rework && (card.status === 'Cutting' || card.status === 'Bending'),
                            'bg-purple-50 text-purple-600 border-purple-200': !card.is_paused && !card.is_qc_blocked && !card.qc_rework && (card.status === 'Cutting QC' || card.status === 'Bending QC'),
                            'bg-cyan-50 text-cyan-600 border-cyan-200': !card.is_paused && !card.is_qc_blocked && !card.qc_rework && (card.status === 'Dispatch' || card.status === 'Invoicing'),
                            'bg-emerald-50 text-emerald-600 border-emerald-200': !card.is_paused && !card.is_qc_blocked && !card.qc_rework && card.status === 'Completed',
                            'bg-red-50 text-red-600 border-red-200': !card.is_paused && !card.is_qc_blocked && !card.qc_rework && card.status === 'Cancelled'
                          }">
                      {{ displayJobStatus(card) }}
                    </span>
                  </td>
                  <td class="py-2 px-3 align-middle text-gray-600 font-mono text-[11px] whitespace-nowrap">
                    {{ displayJobStatusAt(card) | date:'dd MMM yyyy, h:mm a' }}
                  </td>
                  <td class="py-2 px-3 align-middle text-right">
                    <div class="flex items-center justify-end gap-1">
                      <a *ngIf="canEditJobCard(card)" [routerLink]="['/job-cards', card.id, 'edit']" title="Edit Job"
                         class="flex items-center justify-center w-7 h-7 rounded-lg text-gray-400 hover:bg-blue-50 hover:text-blue-600 transition-colors">
                        <span class="material-symbols-outlined text-[16px]">edit</span>
                      </a>
                      <button type="button" (click)="printJobCard(card.id, $event)" title="Print Job Card"
                              class="flex items-center justify-center w-7 h-7 rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-900 transition-colors">
                        <span class="material-symbols-outlined text-[16px]">print</span>
                      </button>
                    </div>
                  </td>
                </tr>


              </ng-container>

              <!-- Empty state inside table body -->
              <tr *ngIf="!loading() && !jobCards().length">
                <td colspan="8" class="px-6 py-16 text-center">
                  <span class="material-symbols-outlined text-5xl text-gray-300 mb-3 block">search_off</span>
                  <h3 class="text-base font-semibold text-gray-900 tracking-tight">No Job Cards Found</h3>
                  <p class="text-sm font-medium text-gray-500 mt-1">Adjust your filters or search query.</p>
                </td>
              </tr>
              
              <!-- Loading state inside table body -->
              <tr *ngIf="loading()">
                <td colspan="8" class="px-6 py-16 text-center">
                  <span class="w-8 h-8 rounded-full border-4 border-gray-100 border-t-emerald-500 animate-spin mb-3 inline-block"></span>
                  <span class="text-sm font-medium text-gray-500 uppercase tracking-widest block">Loading Job Cards...</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <mat-paginator
          *ngIf="total() > 0"
          class="bg-gray-50/50 border-t border-gray-200"
          [length]="total()"
          [pageIndex]="pageIndex()"
          [pageSize]="pageSize()"
          [pageSizeOptions]="pageSizeOptions"
          (page)="onPageChange($event)"
          showFirstLastButtons
        />
      </div>

      <!-- Create Job Card Modal -->
      <div *ngIf="showCreateModal()" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/40 backdrop-blur-sm">
        <div class="w-full max-w-2xl p-7 rounded-[24px] bg-white border border-gray-100 shadow-2xl max-h-[90vh] overflow-y-auto">
          <div class="flex items-center justify-between border-b border-gray-100 pb-4 mb-5">
            <h3 class="font-black text-xl text-gray-900 tracking-tight">Generate Custom Job Card</h3>
            <button type="button" (click)="showCreateModal.set(false)" class="w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-100 text-gray-500 transition-colors">
              <span class="material-symbols-outlined text-[20px]">close</span>
            </button>
          </div>
          
          <form (ngSubmit)="onCreateJobCard()" class="space-y-5 text-sm font-medium">
            <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label class="block text-gray-600 mb-1.5 text-xs font-bold uppercase tracking-wider">Select Customer</label>
                <div class="flex gap-2">
                  <select [(ngModel)]="formCustomerId" (change)="onCustomerSelect()" name="formCustomerId" required class="min-w-0 flex-1 p-3 rounded-xl bg-gray-50 border border-gray-200 outline-none text-gray-900 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all font-semibold">
                    <option value="" disabled>Choose customer...</option>
                    <option *ngFor="let c of customers()" [value]="c.id">{{ (c.name || c.company_name) | customerName }}</option>
                  </select>
                  <button type="button"
                          (click)="showCreateCustomerModal.set(true)"
                          class="h-[50px] w-[50px] shrink-0 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold transition-all shadow-md flex items-center justify-center"
                          title="Register new customer">
                    <span class="material-symbols-outlined">person_add</span>
                  </button>
                </div>
              </div>

              <div>
                <label class="block text-gray-600 mb-1.5 text-xs font-bold uppercase tracking-wider">Select Drawing</label>
                <div class="flex gap-2">
                  <select [(ngModel)]="formDrawingId" name="formDrawingId" class="min-w-0 flex-1 p-3 rounded-xl bg-gray-50 border border-gray-200 outline-none text-gray-900 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all font-semibold">
                    <option value="">Choose drawing...</option>
                    <option *ngFor="let d of drawings()" [value]="d.id">{{ d.drawing_code || ('#' + d.id) }} — {{ d.filename }} (v{{ d.version }})</option>
                  </select>
                  <button type="button"
                          (click)="triggerJobCardDrawingUpload()"
                          class="h-[50px] w-[50px] shrink-0 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold transition-all shadow-md flex items-center justify-center"
                          title="Upload drawing">
                    <span class="material-symbols-outlined">upload_file</span>
                  </button>
                </div>
              </div>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div>
                <label class="block text-gray-600 mb-1.5 text-xs font-bold uppercase tracking-wider">Programmer Name</label>
                <input type="text" [(ngModel)]="formProgrammer" name="formProgrammer" class="w-full p-3 rounded-xl bg-gray-50 border border-gray-200 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all font-semibold">
              </div>
              <div>
                <label class="block text-gray-600 mb-1.5 text-xs font-bold uppercase tracking-wider">Material Name</label>
                <select [(ngModel)]="formMaterial" name="formMaterial" required
                        (ngModelChange)="onFormMaterialChange()"
                        class="w-full p-3 rounded-xl bg-gray-50 border border-gray-200 outline-none text-gray-900 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all font-semibold">
                  <option value="" disabled>Select material...</option>
                  <option *ngFor="let material of materials()" [value]="material.material_name">
                    {{ material.material_name }}
                  </option>
                </select>
                <ng-container *ngIf="activeSubCategoriesByName(formMaterial).length">
                  <label class="block text-gray-600 mb-1.5 mt-4 text-xs font-bold uppercase tracking-wider">Sub-Categories (for {{ formMaterial }})</label>
                  <div class="rounded-xl bg-gray-50 border border-gray-200 p-3 max-h-40 overflow-auto space-y-2">
                    <label *ngFor="let sub of activeSubCategoriesByName(formMaterial)"
                           class="flex items-center gap-2 text-sm text-gray-800 cursor-pointer">
                      <input type="checkbox"
                             [checked]="isFormSubCategorySelected(sub.id)"
                             (change)="toggleFormSubCategory(sub.id)"
                             class="accent-emerald-500" />
                      <span class="font-medium">{{ sub.name }}</span>
                    </label>
                  </div>
                  <p *ngIf="formSubCategoryIds.length" class="text-[11px] text-emerald-700 mt-1.5 font-medium">
                    Selected: {{ selectedFormSubCategoryNames().join(', ') }}
                  </p>
                </ng-container>
              </div>
              <div>
                <label class="block text-gray-600 mb-1.5 text-xs font-bold uppercase tracking-wider">Thickness (mm)</label>
                <input type="number" step="0.01" [(ngModel)]="formThickness" name="formThickness" required class="w-full p-3 rounded-xl bg-gray-50 border border-gray-200 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all font-semibold">
              </div>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div>
                <label class="block text-gray-600 mb-1.5 text-xs font-bold uppercase tracking-wider">Gas Type</label>
                <select [(ngModel)]="formGas" name="formGas" class="w-full p-3 rounded-xl bg-gray-50 border border-gray-200 outline-none text-gray-900 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all font-semibold">
                  <option value="Oxygen">Oxygen</option>
                  <option value="Nitrogen">Nitrogen</option>
                  <option value="Air">Air</option>
                </select>
              </div>
              <div>
                <label class="block text-gray-600 mb-1.5 text-xs font-bold uppercase tracking-wider">Machine Assign</label>
                <select [(ngModel)]="formMachineNo" name="formMachineNo" class="w-full p-3 rounded-xl bg-gray-50 border border-gray-200 outline-none text-gray-900 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all font-semibold">
                  <option [ngValue]="null">Unassigned</option>
                  <option *ngFor="let m of machines()" [ngValue]="m.id">{{ m.name }} {{ m.capacity ? '(' + m.capacity + ')' : '' }}</option>
                </select>
                <p *ngIf="!machines().length" class="text-[11px] text-amber-600 mt-1">
                  No machines registered. Register machines under Production > Machines.
                </p>
              </div>
              <div>
                <label class="block text-gray-600 mb-1.5 text-xs font-bold uppercase tracking-wider">Cutting Operator</label>
                <select [(ngModel)]="formMachineOperatorId" name="formMachineOperatorId" required class="w-full p-3 rounded-xl bg-gray-50 border border-gray-200 outline-none text-gray-900 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all font-semibold">
                  <option value="">Select operator...</option>
                  <option *ngFor="let operator of machineOperators()" [value]="operator.id">{{ operator.full_name }} ({{ operator.username }})</option>
                </select>
              </div>
            </div>

            <!-- Bending details -->
            <div class="p-5 rounded-2xl bg-gray-50/50 border border-gray-200 space-y-4">
              <h4 class="font-bold text-gray-900 flex items-center gap-2">
                <span class="material-symbols-outlined text-[18px] text-emerald-600">construction</span>
                Bending Process Details
              </h4>
              <div class="grid grid-cols-1 md:grid-cols-3 gap-5">
                <div class="flex items-center gap-3 py-2">
                  <div class="relative flex items-center">
                    <input type="checkbox" [(ngModel)]="formBendingRequired" name="formBendingRequired" id="formBendingRequired" class="peer w-5 h-5 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer appearance-none checked:bg-emerald-600 checked:border-transparent transition-all">
                    <span class="material-symbols-outlined absolute text-white text-[16px] pointer-events-none opacity-0 peer-checked:opacity-100 left-0.5 top-0.5">check</span>
                  </div>
                  <label for="formBendingRequired" class="text-gray-900 cursor-pointer font-bold select-none">Bending Required</label>
                </div>
                <div>
                  <label class="block text-gray-600 mb-1.5 text-xs font-bold uppercase tracking-wider">Bending Operator</label>
                  <select [(ngModel)]="formBendingOperatorId" name="formBendingOperatorId" [disabled]="!formBendingRequired" class="w-full p-3 rounded-xl bg-white border border-gray-200 outline-none text-gray-900 disabled:opacity-50 disabled:bg-gray-50 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all font-semibold">
                    <option value="">Select operator...</option>
                    <option *ngFor="let operator of bendingOperators()" [value]="operator.id">{{ operator.full_name }} ({{ operator.username }})</option>
                  </select>
                </div>

                <div class="flex items-center gap-3 py-2">
                  <div class="relative flex items-center">
                    <input type="checkbox" [(ngModel)]="formBendingDrawingAttached" name="formBendingDrawingAttached" [disabled]="!formBendingRequired" id="formBendingDrawingAttached" class="peer w-5 h-5 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer appearance-none checked:bg-emerald-600 checked:border-transparent transition-all disabled:opacity-50">
                    <span class="material-symbols-outlined absolute text-white text-[16px] pointer-events-none opacity-0 peer-checked:opacity-100 left-0.5 top-0.5">check</span>
                  </div>
                  <label for="formBendingDrawingAttached" class="text-gray-900 cursor-pointer font-bold select-none" [class.opacity-50]="!formBendingRequired">Bending Drawing Attached</label>
                </div>
              </div>
            </div>

            <!-- Quantities specifications -->
            <div class="grid grid-cols-2 md:grid-cols-4 gap-5">
              <div>
                <label class="block text-gray-600 mb-1.5 text-xs font-bold uppercase tracking-wider">Job Qty</label>
                <input type="number" [(ngModel)]="formQtyJob" name="formQtyJob" required class="w-full p-3 rounded-xl bg-gray-50 border border-gray-200 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all font-semibold">
              </div>
              <div>
                <label class="block text-gray-600 mb-1.5 text-xs font-bold uppercase tracking-wider">Bending Strokes</label>
                <input type="number" [(ngModel)]="formQtyBending" name="formQtyBending" [disabled]="!formBendingRequired" class="w-full p-3 rounded-xl bg-gray-50 border border-gray-200 outline-none disabled:opacity-50 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all font-semibold">
              </div>
              <div>
                <label class="block text-gray-600 mb-1.5 text-xs font-bold uppercase tracking-wider">Welding Qty</label>
                <input type="number" [(ngModel)]="formQtyWelding" name="formQtyWelding" class="w-full p-3 rounded-xl bg-gray-50 border border-gray-200 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all font-semibold">
              </div>
              <div>
                <label class="block text-gray-600 mb-1.5 text-xs font-bold uppercase tracking-wider">Buffing Qty</label>
                <input type="number" [(ngModel)]="formQtyBuffing" name="formQtyBuffing" class="w-full p-3 rounded-xl bg-gray-50 border border-gray-200 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all font-semibold">
              </div>
            </div>

            <!-- Billing references -->
            <div class="p-5 rounded-2xl bg-gray-50/50 border border-gray-200 space-y-4">
              <h4 class="font-bold text-gray-900 flex items-center gap-2">
                <span class="material-symbols-outlined text-[18px] text-emerald-600">receipt_long</span>
                Monochrome Printing References
              </h4>
              <div class="grid grid-cols-1 md:grid-cols-4 gap-5">
                <div>
                  <label class="block text-gray-600 mb-1.5 text-xs font-bold uppercase tracking-wider">PO Type</label>
                  <select [(ngModel)]="formWithPO" name="formWithPO"
                          class="w-full p-3 rounded-xl bg-white border border-gray-200 outline-none text-gray-900 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all font-semibold">
                    <option [ngValue]="false">Without PO</option>
                    <option [ngValue]="true">With PO</option>
                  </select>
                </div>
                <div>
                  <label class="block text-gray-600 mb-1.5 text-xs font-bold uppercase tracking-wider">Cust Challan No</label>
                  <input type="text" [(ngModel)]="formChallanNo" name="formChallanNo" class="w-full p-3 rounded-xl bg-white border border-gray-200 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all font-semibold">
                </div>
                <div>
                  <label class="block text-gray-600 mb-1.5 text-xs font-bold uppercase tracking-wider">Our Bill / Challan</label>
                  <input type="text" [(ngModel)]="formOurBill" name="formOurBill" class="w-full p-3 rounded-xl bg-white border border-gray-200 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all font-semibold">
                </div>
              </div>
              <div *ngIf="formWithPO" class="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <label class="block text-gray-600 mb-1.5 text-xs font-bold uppercase tracking-wider">Customer PO No</label>
                  <input type="text" [(ngModel)]="formPONo" name="formPONo" required class="w-full p-3 rounded-xl bg-white border border-gray-200 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all font-semibold">
                </div>
                <div>
                  <label class="block text-gray-600 mb-1.5 text-xs font-bold uppercase tracking-wider">Date of PO</label>
                  <input type="date" [(ngModel)]="formBillingDate" name="formBillingDate" class="w-full p-3 rounded-xl bg-white border border-gray-200 outline-none text-gray-900 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all font-semibold">
                </div>
                <div class="md:col-span-2">
                  <label class="block text-gray-600 mb-1.5 text-xs font-bold uppercase tracking-wider">Attach PO PDF *</label>
                  <div class="flex items-center gap-3">
                    <label class="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer">
                      Choose PDF
                      <input type="file" class="hidden" accept=".pdf,application/pdf" (change)="onPoFileSelected($event)" />
                    </label>
                    <span *ngIf="formPoFile" class="text-xs text-emerald-600 font-semibold truncate">{{ formPoFile.name }}</span>
                  </div>
                </div>
              </div>
            </div>

            <div class="flex justify-end gap-3 pt-4 border-t border-gray-100">
              <button type="button" (click)="showCreateModal.set(false)" class="px-6 py-3 border border-gray-200 text-gray-600 rounded-xl hover:bg-gray-50 font-bold transition-colors">Cancel</button>
              <button type="submit" class="px-6 py-3 bg-emerald-600 hover:bg-emerald-500 rounded-xl font-bold text-white shadow-lg shadow-emerald-600/20 transition-all">Generate Job Card</button>
            </div>
          </form>
        </div>
      </div>

      <input type="file" id="jobCardDrawingFileInput" (change)="onJobCardDrawingSelected($event)" class="hidden" accept=".dxf,.dwg,.pdf,.png,.jpg,.jpeg">

      <!-- Register Customer Modal -->
      <div *ngIf="showCreateCustomerModal()" class="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-sm">
        <div class="w-full max-w-lg p-7 rounded-[24px] bg-white border border-gray-100 shadow-2xl max-h-[90vh] overflow-y-auto">
          <div class="flex items-center justify-between border-b border-gray-100 pb-4 mb-5">
            <h3 class="font-black text-xl text-gray-900 tracking-tight">Register New Customer</h3>
            <button type="button" (click)="showCreateCustomerModal.set(false)" class="w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-100 text-gray-500 transition-colors">
              <span class="material-symbols-outlined text-[20px]">close</span>
            </button>
          </div>
          
          <form (ngSubmit)="onCreateCustomer()" class="space-y-5 text-sm font-medium">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label class="block text-gray-600 mb-1.5 text-xs font-bold uppercase tracking-wider">Company Name</label>
                <input type="text" [(ngModel)]="newCompany" name="newCompany" required class="w-full p-3 rounded-xl bg-gray-50 border border-gray-200 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all font-semibold">
              </div>
              <div>
                <label class="block text-gray-600 mb-1.5 text-xs font-bold uppercase tracking-wider">Contact Person</label>
                <input type="text" [(ngModel)]="newName" name="newName" required class="w-full p-3 rounded-xl bg-gray-50 border border-gray-200 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all font-semibold">
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label class="block text-gray-600 mb-1.5 text-xs font-bold uppercase tracking-wider">Mobile Number <span class="text-rose-500">*</span></label>
                <input type="text" [(ngModel)]="newMobile" name="newMobile" required pattern="^[6-9][0-9]{9}$" maxlength="10" #jobCustMobileCtrl="ngModel"
                       (input)="newMobile = newMobile.replace(/[^0-9]/g, '').slice(0, 10)"
                       placeholder="10-digit mobile (e.g. 9876543210)"
                       class="w-full p-3 rounded-xl bg-gray-50 border outline-none font-semibold transition-all"
                       [ngClass]="jobCustMobileCtrl.invalid && jobCustMobileCtrl.touched ? 'border-rose-500 focus:border-rose-500 ring-2 ring-rose-500/20' : 'border-gray-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20'">
                <div *ngIf="jobCustMobileCtrl.invalid && jobCustMobileCtrl.touched" class="text-rose-500 mt-1 text-[10px] font-medium">
                  Please enter a valid 10-digit mobile number starting with 6-9
                </div>
              </div>
              <div>
                <label class="block text-gray-600 mb-1.5 text-xs font-bold uppercase tracking-wider">Email Address</label>
                <input type="email" [(ngModel)]="newEmail" name="newEmail" class="w-full p-3 rounded-xl bg-gray-50 border border-gray-200 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all font-semibold">
              </div>
            </div>

            <div>
              <label class="block text-gray-600 mb-1.5 text-xs font-bold uppercase tracking-wider">GST Number</label>
              <input type="text" [(ngModel)]="newGST" name="newGST" class="w-full p-3 rounded-xl bg-gray-50 border border-gray-200 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all font-semibold">
            </div>

            <div>
              <label class="block text-gray-600 mb-1.5 text-xs font-bold uppercase tracking-wider">Billing Address</label>
              <textarea [(ngModel)]="newAddress" name="newAddress" rows="3" class="w-full p-3 rounded-xl bg-gray-50 border border-gray-200 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all font-semibold"></textarea>
            </div>

            <div class="flex justify-end gap-3 pt-4 border-t border-gray-100">
              <button type="button" (click)="showCreateCustomerModal.set(false)" class="px-6 py-3 border border-gray-200 text-gray-600 rounded-xl hover:bg-gray-50 font-bold transition-colors">Cancel</button>
              <button type="submit" class="px-6 py-3 bg-emerald-600 hover:bg-emerald-500 rounded-xl font-bold text-white shadow-lg shadow-emerald-600/20 transition-all">Save Customer</button>
            </div>
          </form>
        </div>
      </div>

    </div>
  `
})
export class JobCardsComponent implements OnInit, OnDestroy {
  private readonly api = inject(ApiService);
  private readonly privacy = inject(CustomerPrivacyService);
  private readonly auth = inject(AuthService);
  private readonly notification = inject(NotificationService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroy$ = new Subject<void>();
  private readonly search$ = new Subject<void>();
  private readonly reload$ = new Subject<void>();

  jobCards = signal<any[]>([]);
  customers = signal<any[]>([]);
  materials = signal<{
    id: number;
    material_name: string;
    sub_categories?: { id: number; name: string; is_active?: boolean }[];
  }[]>([]);
  drawings = signal<any[]>([]);
  machines = signal<any[]>([]);
  machineOperators = signal<any[]>([]);
  bendingOperators = signal<any[]>([]);
  allOperatorsGrouped = signal<{ cutting: any[], bending: any[], designer: any[] }>({ cutting: [], bending: [], designer: [] });
  operatorMenuOpen = signal(false);
  operatorMenuPos = signal({ top: 0, left: 0, maxHeight: 320 });
  readonly cuttingOperatorName = cuttingOperatorName;

  activeSubCategories(material: { sub_categories?: { id: number; name: string; is_active?: boolean }[] }): { id: number; name: string }[] {
    return (material.sub_categories || []).filter((sub) => sub.is_active !== false);
  }

  activeSubCategoriesByName(materialName?: string | null): { id: number; name: string }[] {
    const rawTarget = (materialName || this.formMaterial || '').trim();
    if (!rawTarget) return [];
    const targetLower = rawTarget.toLowerCase();
    const targetNormalized = targetLower.replace(/[\s\-_]+/g, '');
    const material = this.materials().find((m) => {
      const name = (m.material_name || '').trim().toLowerCase();
      return name === targetLower || name.replace(/[\s\-_]+/g, '') === targetNormalized;
    });
    return material ? this.activeSubCategories(material) : [];
  }

  isFormSubCategorySelected(id: number): boolean {
    return this.formSubCategoryIds.includes(Number(id));
  }

  toggleFormSubCategory(id: number): void {
    const value = Number(id);
    if (this.formSubCategoryIds.includes(value)) {
      this.formSubCategoryIds = this.formSubCategoryIds.filter((x) => x !== value);
    } else {
      this.formSubCategoryIds = [...this.formSubCategoryIds, value];
    }
  }

  selectedFormSubCategoryNames(): string[] {
    const selected = new Set(this.formSubCategoryIds);
    return this.activeSubCategoriesByName(this.formMaterial)
      .filter((sub) => selected.has(sub.id))
      .map((sub) => sub.name);
  }

  onFormMaterialChange(): void {
    this.formSubCategoryIds = [];
  }

  showCreateModal = signal<boolean>(false);
  showCreateCustomerModal = signal<boolean>(false);
  loading = signal(false);
  total = signal(0);
  pageIndex = signal(0);
  pageSize = signal(25);
  summary = signal<JobCardListResponse['summary'] | null>(null);
  readonly pageSizeOptions = [5, 10, 25, 50];
  searchQuery = '';

  // Form Fields
  formCustomerId = '';
  formDrawingId = '';
  formProgrammer = '';
  formMaterial = '';
  formSubCategoryIds: number[] = [];
  formThickness = 1.5;
  formGas = 'Nitrogen';
  formMachineNo: number | null = null;
  formMachineOperatorId: number | '' = '';
  formBendingRequired = false;
  formBendingDrawingAttached = false;
  formBendingOperatorId: number | '' = '';
  formQtyJob = 100;
  formQtyBending = 0;
  formQtyWelding = 0;
  formQtyBuffing = 0;

  // Billing refs
  formChallanNo = '';
  formOurBill = '';
  formWithPO = false;
  formPONo = '';
  formPoFile: File | null = null;
  formBillingDate = '';

  filterPendingRelease: boolean = false;

  // New customer fields
  newCompany = '';
  newName = '';
  newMobile = '';
  newEmail = '';
  newGST = '';
  newAddress = '';

  activeDrawingUploadCustomerId: string | null = null;

  ngOnInit() {
    const fetchJobCards = () => {
      this.loading.set(true);
      return this.api.get<JobCardListResponse>('job-cards', this.buildQueryParams());
    };

    this.search$
      .pipe(debounceTime(300), switchMap(fetchJobCards), takeUntil(this.destroy$))
      .subscribe(this.handleJobCardResponse());

    this.reload$
      .pipe(switchMap(fetchJobCards), takeUntil(this.destroy$))
      .subscribe(this.handleJobCardResponse());

    this.route.queryParams.pipe(takeUntil(this.destroy$)).subscribe(params => {
      if (params['status'] !== undefined) {
        this.filterStatus = params['status'] || '';
        this.filterQcBlocked = params['status'] === 'QC Blocked';
        this.filterQcRework = params['status'] === 'QC Rework';
      }
      if (params['qc_blocked'] === 'true') {
        this.filterQcBlocked = true;
        if (!this.filterStatus) {
          this.filterStatus = 'QC Blocked';
        }
      }
      if (params['qc_rework'] === 'true') {
        this.filterQcRework = true;
        if (!this.filterStatus) {
          this.filterStatus = 'QC Rework';
        }
      }
      if (params['pending_release'] !== undefined) {
        this.filterPendingRelease = params['pending_release'] === 'true';
      } else {
        this.filterPendingRelease = false;
      }
      if (params['search'] !== undefined) {
        this.searchQuery = params['search'];
      }
      if (params['start_date'] || params['end_date']) {
        this.filterStartDate = params['start_date'] || this.filterStartDate;
        this.filterEndDate = params['end_date'] || this.filterEndDate;
      }
      if (params['stage'] || params['workflow_stage']) {
        const stage = (params['stage'] || params['workflow_stage']).toLowerCase();
        const stageMap: Record<string, string> = {
          'pending': 'Pending',
          'cutting': 'Cutting',
          'cutting-qc': 'Cutting QC',
          'cutting_qc': 'Cutting QC',
          'bending': 'Bending',
          'bending-qc': 'Bending QC',
          'bending_qc': 'Bending QC',
          'charges': 'Charges',
          'invoicing': 'Invoicing',
          'dispatch': 'Dispatch'
        };
        if (stageMap[stage]) {
          this.filterStatus = stageMap[stage];
        }
      }
      this.pageIndex.set(0);
      this.loadJobCards();
    });

    this.loadCustomers();
    this.loadMaterials();
    this.loadOperators();
    this.loadMachines();
  }

  canCreateJobCard(): boolean {
    return this.auth.hasPermission('jobcards.create');
  }

  canEditJobCard(card: { is_locked?: boolean; status?: string }): boolean {
    if (!this.auth.hasPermission('jobcards.create') && !this.auth.hasPermission('jobcards.edit')) {
      return false;
    }
    return !card.is_locked && card.status === 'Pending';
  }

  openCreateModal(): void {
    this.formSubCategoryIds = [];
    this.loadMaterials();
    this.loadOperators();
    this.showCreateModal.set(true);
  }

  loadOperators(): void {
    this.api.get<{ operators: any[] }>('job-cards/assignable-operators', { type: 'machine' }).subscribe({
      next: (res) => this.machineOperators.set(res.operators || []),
      error: () => this.notification.error('Failed to load cutting operators.'),
    });

    this.api.get<{ operators: any[] }>('job-cards/assignable-operators', { type: 'bending' }).subscribe({
      next: (res) => this.bendingOperators.set(res.operators || []),
      error: () => this.notification.error('Failed to load bending operators.'),
    });

    this.api.get<{ cutting: any[], bending: any[], designer: any[] }>('job-cards/all-operators').subscribe({
      next: (res) => this.allOperatorsGrouped.set(res),
      error: () => {},
    });
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private handleJobCardResponse() {
    return {
      next: (res: JobCardListResponse) => {
        this.jobCards.set(res.jobCards ?? []);
        this.total.set(res.total ?? 0);
        this.pageIndex.set(Math.max(0, (res.page ?? 1) - 1));
        this.pageSize.set(res.limit ?? 25);
        if (res.summary) {
          this.summary.set(res.summary);
        }
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.notification.error('Failed to load job cards.');
      },
    };
  }

  buildQueryParams() {
    const params: Record<string, string | number> = {
      page: this.pageIndex() + 1,
      limit: this.pageSize(),
      sort_by: this.sortBy,
      sort_order: this.sortOrder
    };
    if (this.searchQuery.trim()) {
      params['search'] = this.searchQuery.trim();
    }
    if (this.filterStatus && this.filterStatus !== 'QC Blocked' && this.filterStatus !== 'QC Rework') {
      params['status'] = this.filterStatus;
    }
    if (this.filterQcBlocked) {
      params['is_qc_blocked'] = 'true';
    }
    if (this.filterQcRework) {
      params['qc_rework'] = 'true';
    }
    if (this.filterPendingRelease) {
      params['pending_release'] = 'true';
    }
    if (this.filterStartDate) {
      params['start_date'] = this.filterStartDate;
    }
    if (this.filterEndDate) {
      params['end_date'] = this.filterEndDate;
    }
    if (this.filterMachine) {
      params['machine_no'] = this.filterMachine;
    }
    if (this.filterOperator) {
      const [opType, opId] = this.filterOperator.split(':');
      if (opType === 'cutting') params['machine_operator_id'] = opId;
      else if (opType === 'bending') params['bending_operator_id'] = opId;
      else if (opType === 'designer') params['programmer_user_id'] = opId;
    }
    if (this.filterMaterial) {
      params['material_name'] = this.filterMaterial;
    }
    return params;
  }

  trackJobCard(_index: number, card: { id: number }): number {
    return card.id;
  }

  onSearchChange() {
    this.pageIndex.set(0);
    this.search$.next();
  }

  onPageChange(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
    this.reload$.next();
  }

  loadJobCards() {
    this.reload$.next();
  }

  loadCustomers() {
    this.api.get<any>('customers', { page: 1, limit: 50000 }).subscribe({
      next: res => this.customers.set(res.customers),
      error: err => console.error(err)
    });
  }

  loadMaterials() {
    this.api.get<{ materials: {
      id: number;
      material_name: string;
      sub_categories?: { id: number; name: string; is_active?: boolean }[];
    }[] }>('materials', { page: 1, limit: 500 }).subscribe({
      next: (res) => {
        const list = res.materials ?? [];
        this.materials.set(list);
        if (!this.formMaterial && list.length) {
          const ms = list.find((m) => m.material_name.toUpperCase() === 'MS');
          this.formMaterial = ms?.material_name ?? list[0].material_name;
        }
      },
      error: () => this.notification.error('Failed to load materials.'),
    });
  }

  loadMachines() {
    this.api.get<any>('machines', { limit: 100 }).subscribe({
      next: (res) => this.machines.set(extractListItems(res)),
      error: (err) => console.error(err),
    });
  }

  getMachineName(cardOrId: any): string {
    if (cardOrId && typeof cardOrId === 'object') {
      const fromApi = machineDisplayName(cardOrId);
      if (fromApi !== 'Unassigned' && !/^M\/C No\.?\s/i.test(fromApi)) {
        return fromApi;
      }
      const id = cardOrId.machine_no;
      if (!id) return fromApi;
      const m = this.machines().find((x) => String(x.id) === String(id) || x.name === String(id));
      return m ? `${m.name}${m.capacity ? ' (' + m.capacity + ')' : ''}` : fromApi;
    }
    if (!cardOrId) return 'Unassigned';
    const m = this.machines().find(x => String(x.id) === String(cardOrId) || x.name === String(cardOrId));
    return m ? (m.capacity ? `${m.name} (${m.capacity})` : m.name) : `M/C No. ${cardOrId}`;
  }

  onCreateCustomer() {
    if (!this.newCompany || !this.newName || !this.newMobile) {
      this.notification.error('Please fill in all required customer fields.');
      return;
    }

    if (!/^[6-9]\d{9}$/.test(this.newMobile.trim())) {
      this.notification.error('Please enter a valid 10-digit mobile number starting with 6, 7, 8, or 9.');
      return;
    }

    const payload = {
      name: this.newName,
      company_name: this.newCompany,
      mobile: this.newMobile,
      email: this.newEmail,
      gst_number: this.newGST,
      address: this.newAddress,
      outstanding_amount: 0.00
    };

    this.api.post<any>('customers', payload).subscribe({
      next: res => {
        const createdCompany = this.newCompany;
        const createdMobile = this.newMobile;
        const customer = res?.customer ?? res;
        const customerId = customer?.id;

        this.notification.success('Customer registered successfully!');
        this.showCreateCustomerModal.set(false);
        this.resetCustomerForm();

        this.api.get<any>('customers').subscribe({
          next: customersRes => {
            this.customers.set(customersRes.customers);
            const selectedCustomerId = customerId ?? customersRes.customers.find((c: any) => c.company_name === createdCompany && c.mobile === createdMobile)?.id;
            if (selectedCustomerId) {
              this.formCustomerId = selectedCustomerId;
              this.onCustomerSelect();
            }
          },
          error: () => this.notification.error('Customer created, but failed to refresh customer list.')
        });
      },
      error: () => this.notification.error('Error registering customer.')
    });
  }

  resetCustomerForm() {
    this.newCompany = '';
    this.newName = '';
    this.newMobile = '';
    this.newEmail = '';
    this.newGST = '';
    this.newAddress = '';
  }

  private extractInquiries(res: any): any[] {
    return Array.isArray(res) ? res : (res?.inquiries ?? []);
  }

  onCustomerSelect() {
    if (!this.formCustomerId) {
      this.drawings.set([]);
      this.formDrawingId = '';
      return;
    }

    this.api.get<any>('inquiries', { customer_id: this.formCustomerId, limit: 100 }).subscribe({
      next: res => {
        const customerInquiries = this.extractInquiries(res);
        const list: any[] = [];
        customerInquiries.forEach(inq => {
          if (inq.drawings) {
            inq.drawings.forEach((d: any) => {
              list.push(d);
            });
          }
        });
        this.drawings.set(list);
        if (list.length > 0) {
          this.formDrawingId = list[0].id;
        } else {
          this.formDrawingId = '';
        }
      }
    });
  }

  triggerJobCardDrawingUpload() {
    if (!this.formCustomerId) {
      this.notification.error('Please select a customer before uploading a drawing.');
      return;
    }

    this.activeDrawingUploadCustomerId = this.formCustomerId;
    const input = document.getElementById('jobCardDrawingFileInput') as HTMLInputElement;
    if (input) {
      input.value = '';
      input.click();
    }
  }

  onJobCardDrawingSelected(event: any) {
    const file = event.target.files[0];
    if (!file || !this.activeDrawingUploadCustomerId) return;

    this.api.get<any>('inquiries', { customer_id: this.activeDrawingUploadCustomerId, limit: 10 }).subscribe({
      next: inquiryResponse => {
        const inquiries = this.extractInquiries(inquiryResponse);
        const existingInquiry = inquiries.find(inq => inq.customer_id === this.activeDrawingUploadCustomerId);
        if (existingInquiry?.id) {
          this.uploadJobCardDrawing(file, existingInquiry.id);
          return;
        }

        this.api.post<any>('inquiries', {
          customer_id: this.activeDrawingUploadCustomerId,
          source: 'Manual',
          notes: 'Drawing uploaded while generating job card.'
        }).subscribe({
          next: inquiryResponse => {
            const inquiryId = inquiryResponse?.id ?? inquiryResponse?.inquiry?.id;
            if (inquiryId) {
              this.uploadJobCardDrawing(file, inquiryId);
              return;
            }

            this.api.get<any>('inquiries', { customer_id: this.activeDrawingUploadCustomerId, limit: 10 }).subscribe({
              next: refreshedResponse => {
                const refreshedInquiries = this.extractInquiries(refreshedResponse);
                const createdInquiry = refreshedInquiries.find(inq => inq.customer_id === this.activeDrawingUploadCustomerId);
                if (!createdInquiry?.id) {
                  this.notification.error('Failed to create inquiry for drawing upload.');
                  return;
                }
                this.uploadJobCardDrawing(file, createdInquiry.id);
              },
              error: () => this.notification.error('Failed to load new inquiry for drawing upload.')
            });
          },
          error: () => this.notification.error('Failed to create inquiry for drawing upload.')
        });
      },
      error: () => this.notification.error('Failed to load customer inquiries.')
    });
  }

  uploadJobCardDrawing(file: File, inquiryId: number) {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('inquiry_id', String(inquiryId));
    formData.append('filename', file.name);
    formData.append('file_type', file.name.split('.').pop()?.toUpperCase() || 'PDF');
    formData.append('version', '1');

    this.api.uploadFile<any>('inquiries/drawings/upload', formData).subscribe({
      next: res => {
        const uploadedDrawing = res?.drawing ?? res;
        this.notification.success('Drawing uploaded successfully!');
        this.refreshDrawingsAndSelect(file.name, uploadedDrawing?.id);
        this.activeDrawingUploadCustomerId = null;
      },
      error: () => this.notification.error('Drawing upload failed.')
    });
  }

  refreshDrawingsAndSelect(filename: string, drawingId?: string) {
    if (!this.formCustomerId) return;

    this.api.get<any>('inquiries', { customer_id: this.formCustomerId, limit: 100 }).subscribe({
      next: res => {
        const customerInquiries = this.extractInquiries(res);
        const list: any[] = [];
        customerInquiries.forEach(inq => {
          if (inq.drawings) {
            inq.drawings.forEach((d: any) => list.push(d));
          }
        });
        this.drawings.set(list);
        this.formDrawingId = drawingId || list.find(d => d.filename === filename)?.id || list[0]?.id || '';
      },
      error: () => this.notification.error('Drawing uploaded, but failed to refresh drawing list.')
    });
  }

  onPoFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.pdf')) {
      this.notification.error('PO attachment must be a PDF file.');
      input.value = '';
      return;
    }

    this.formPoFile = file;
    input.value = '';
  }

  onCreateJobCard() {
    if (!this.formCustomerId) {
      this.notification.error('Please select a customer.');
      return;
    }

    if (!this.formMachineOperatorId) {
      this.notification.error('Please assign a machine operator.');
      return;
    }

    if (this.formWithPO && !this.formPONo.trim()) {
      this.notification.error('Please enter the customer PO number.');
      return;
    }

    if (this.formWithPO && !this.formPoFile) {
      this.notification.error('Please attach the customer PO PDF.');
      return;
    }

    const payload = {
      customer_id: this.formCustomerId,
      drawing_id: this.formDrawingId ? Number(this.formDrawingId) : null,
      programmer_name: this.formProgrammer,
      auto_card_drawing: true,
      with_material: true,
      material_name: this.formMaterial,
      sub_category_ids: [...this.formSubCategoryIds],
      thickness_mm: this.formThickness,
      gas_type: this.formGas,
      machine_no: this.formMachineNo,
      machine_operator_id: Number(this.formMachineOperatorId),
      bending_required: this.formBendingRequired,
      bending_drawing_attached: this.formBendingDrawingAttached,
      bending_operator_id: this.formBendingRequired && this.formBendingOperatorId ? Number(this.formBendingOperatorId) : null,
      job_qty_req: this.formQtyJob,
      bending_stroke_req: this.formQtyBending,
      welding_qty_req: this.formQtyWelding,
      buffing_qty_req: this.formQtyBuffing,
      customer_challan_no: this.formChallanNo,
      our_bill_challan: this.formOurBill,
      with_po: this.formWithPO,
      customer_po_no: this.formWithPO ? this.formPONo : null,
      billing_date: this.formWithPO ? (this.formBillingDate || null) : null,
    };

    this.api.post<any>('job-cards', payload).subscribe({
      next: (job) => {
        const jobId = job?.id;
        const poFile = this.formPoFile;

        const finish = () => {
          this.notification.success('Job Card generated successfully!');
          this.showCreateModal.set(false);
          this.formPoFile = null;
          this.loadJobCards();
        };

        if (this.formWithPO && poFile && jobId) {
          const formData = new FormData();
          formData.append('file', poFile);
          formData.append('attachment_type', 'CUSTOMER_PO');
          this.api.uploadFile(`job-cards/${jobId}/attachments`, formData).subscribe({
            next: () => finish(),
            error: () => {
              this.notification.error('Job card created, but PO PDF upload failed.');
              finish();
            },
          });
          return;
        }

        finish();
      },
      error: () => this.notification.error('Failed to generate Job Card.')
    });
  }

  // Expanded state
  expandedCards = signal<Set<number>>(new Set());

  toggleExpand(id: number, event: Event) {
    event.preventDefault();
    event.stopPropagation();
    const current = this.expandedCards();
    const next = new Set(current);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    this.expandedCards.set(next);
  }

  isExpanded(id: number) {
    return this.expandedCards().has(id);
  }

  // Frontend filter properties
  filterStatus = '';
  filterQcBlocked = false;
  filterQcRework = false;
  filterMachine = '';
  filterOperator = ''; // format: "cutting:1", "bending:2", "designer:3"
  filterMaterial = '';
  
  // Date Range and Sorting
  filterStartDate = currentMonthRange().from;
  filterEndDate = currentMonthRange().to;
  sortBy = 'job_date';
  sortOrder: 'asc' | 'desc' = 'desc';

  setQuickFilter(status: string) {
    this.filterQcBlocked = status === 'QC Blocked';
    this.filterQcRework = status === 'QC Rework';
    this.filterStatus = status;
    this.pageIndex.set(0);
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        status: status || null,
        qc_blocked: this.filterQcBlocked ? 'true' : null,
        qc_rework: this.filterQcRework ? 'true' : null,
      },
      queryParamsHandling: 'merge'
    });
    this.loadJobCards();
  }

  onFilterStatusChange() {
    this.filterQcBlocked = this.filterStatus === 'QC Blocked';
    this.filterQcRework = this.filterStatus === 'QC Rework';
    this.pageIndex.set(0);
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        status: this.filterStatus || null,
        qc_blocked: this.filterQcBlocked ? 'true' : null,
        qc_rework: this.filterQcRework ? 'true' : null,
      },
      queryParamsHandling: 'merge'
    });
    this.loadJobCards();
  }

  onFilterChange() {
    this.pageIndex.set(0);
    this.loadJobCards();
  }

  onDateFilterChange() {
    const current = currentMonthRange();
    if (!this.filterStartDate) this.filterStartDate = current.from;
    if (!this.filterEndDate) this.filterEndDate = current.to;
    this.pageIndex.set(0);
    this.loadJobCards();
  }

  isCurrentMonthFilter(): boolean {
    const current = currentMonthRange();
    return this.filterStartDate === current.from && this.filterEndDate === current.to;
  }

  resetToCurrentMonth() {
    const current = currentMonthRange();
    this.filterStartDate = current.from;
    this.filterEndDate = current.to;
    this.pageIndex.set(0);
    this.loadJobCards();
  }

  toggleOperatorMenu(event: Event): void {
    const opening = !this.operatorMenuOpen();
    if (opening) {
      const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
      const menuWidth = 280;
      const left = Math.min(rect.left, Math.max(8, window.innerWidth - menuWidth - 8));
      const spaceBelow = window.innerHeight - rect.bottom - 16;
      this.operatorMenuPos.set({
        top: rect.bottom + 4,
        left,
        maxHeight: Math.max(200, Math.min(360, spaceBelow)),
      });
    }
    this.operatorMenuOpen.set(opening);
  }

  onOperatorMenuWheel(event: WheelEvent): void {
    event.stopPropagation();
    const el = event.currentTarget as HTMLElement;
    el.scrollTop += event.deltaY;
    event.preventDefault();
  }

  operatorFilterLabel(): string {
    if (!this.filterOperator) return 'All Operators';
    const [type, id] = this.filterOperator.split(':');
    const groups = this.allOperatorsGrouped();
    const list = type === 'cutting' ? groups.cutting : type === 'bending' ? groups.bending : groups.designer;
    const match = list.find((op: any) => String(op.id) === String(id));
    return match?.full_name || match?.username || 'All Operators';
  }

  selectOperatorFilter(value: string): void {
    this.filterOperator = value;
    this.operatorMenuOpen.set(false);
    this.onFilterChange();
  }

  isDesignerOperatorSelected(): boolean {
    return String(this.filterOperator || '').startsWith('designer:');
  }

  selectedDesignerName(): string {
    const id = Number(String(this.filterOperator || '').split(':')[1]);
    const designer = this.allOperatorsGrouped().designer.find((op: any) => Number(op.id) === id);
    return designer?.full_name || designer?.username || '—';
  }

  downloadDesignerDailyReport(designerId?: number | string, designerName?: string): void {
    const id = designerId != null && designerId !== ''
      ? String(designerId)
      : String(this.filterOperator.split(':')[1] || '');
    const name = designerName
      || this.allOperatorsGrouped().designer.find((op: any) => String(op.id) === id)?.full_name
      || this.selectedDesignerName();

    if (!id) {
      this.notification.error('Select a designer to download this report.');
      return;
    }
    if (!this.filterStartDate || !this.filterEndDate) {
      this.notification.error('Please select both Start Date and End Date to download the report.');
      return;
    }

    const start = this.filterStartDate;
    const end = this.filterEndDate;
    this.operatorMenuOpen.set(false);

    this.api.get<JobCardListResponse>('job-cards', {
      page: 1,
      limit: 2000,
      sort_by: 'job_date',
      sort_order: 'asc',
      start_date: start,
      end_date: end,
      programmer_user_id: id,
    }).subscribe({
      next: (res) => {
        const jobs = res.jobCards || [];
        if (!jobs.length) {
          this.notification.info('No job cards created by this designer for the selected dates.');
          return;
        }
        this.buildDesignerDailyPdf(jobs, name, start, end);
      },
      error: () => this.notification.error('Failed to download designer report.'),
    });
  }

  private buildDesignerDailyPdf(jobs: any[], designerName: string, start: string, end: string): void {
    import('jspdf').then(({ jsPDF }) => {
      import('jspdf-autotable').then((autoTableModule) => {
        const autoTable = autoTableModule.default || (autoTableModule as any);
        const doc = new jsPDF('portrait', 'pt', 'a4');
        const pageWidth = doc.internal.pageSize.getWidth();
        const startObj = new Date(start);
        const endObj = new Date(end);
        let formattedDate = startObj.toLocaleDateString('en-GB');
        if (start !== end) {
          formattedDate += ' - ' + endObj.toLocaleDateString('en-GB');
        }
        const year = startObj.getFullYear();

        const bodyData = jobs.map((job, index) => {
          const material = job.sub_material_name
            ? `${job.material_name} / ${job.sub_material_name}`
            : (job.material_name || '');
          const thickness = job.thickness_mm != null && job.thickness_mm !== ''
            ? `${job.thickness_mm} mm`
            : '';
          return [
            String(index + 1),
            job.job_number || '',
            this.privacy.label(job.customer?.company_name || job.customer?.name || ''),
            job.with_material ? 'Y' : '',
            material,
            thickness,
            '',
            '',
            '',
            '',
            '',
          ];
        });

        const minRows = 25;
        while (bodyData.length < minRows) {
          bodyData.push(['', '', '', '', '', '', '', '', '', '', '']);
        }

        autoTable(doc, {
          startY: 72,
          head: [[
            'S.no',
            'Job Card No',
            'Customer',
            'With\nMaterial',
            'Material',
            'THK',
            'C',
            'B',
            'CUSTOMER\nCALL',
            'D',
            'SING',
          ]],
          body: bodyData,
          theme: 'grid',
          styles: {
            fontSize: 8,
            cellPadding: 3,
            textColor: [0, 0, 0],
            lineColor: [0, 0, 0],
            lineWidth: 0.4,
            valign: 'middle',
            minCellHeight: 16,
          },
          headStyles: {
            fillColor: [255, 255, 255],
            textColor: [0, 0, 0],
            fontStyle: 'bold',
            halign: 'center',
            valign: 'middle',
          },
          columnStyles: {
            0: { cellWidth: 28, halign: 'center' },
            1: { cellWidth: 72, halign: 'center' },
            2: { cellWidth: 110 },
            3: { cellWidth: 42, halign: 'center' },
            4: { cellWidth: 70, halign: 'center' },
            5: { cellWidth: 42, halign: 'center' },
            6: { cellWidth: 22, halign: 'center' },
            7: { cellWidth: 22, halign: 'center' },
            8: { cellWidth: 52, halign: 'center' },
            9: { cellWidth: 22, halign: 'center' },
            10: { cellWidth: 32, halign: 'center' },
          },
          margin: { top: 72, left: 28, right: 28 },
          didDrawPage: () => {
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(11);
            doc.text(`Date: ${formattedDate}`, 28, 32);
            doc.setFontSize(14);
            doc.text(`Daily Report ${year}`, pageWidth / 2, 34, { align: 'center' });
            doc.setFontSize(11);
            doc.text(`DESIGNER NAME: ${designerName}`, 28, 54);
          },
        });

        const safeName = designerName.replace(/[^\w]+/g, '_');
        doc.save(`Designer_Daily_Report_${safeName}_${start}_to_${end}.pdf`);
      });
    });
  }

  downloadTodayReport() {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    const dateStr = `${yyyy}-${mm}-${dd}`;
    this.downloadDailyReport(dateStr, dateStr, true);
  }

  downloadDailyReport(start = this.filterStartDate, end = this.filterEndDate, forToday = false) {
    if (!start || !end) {
      this.notification.error('Please select both Start Date and End Date to download the report.');
      return;
    }
    let url = `production-reports/daily-report?start_date=${start}&end_date=${end}`;
    if (forToday) {
      url += '&for_today=1';
    }
    this.api.get<any[]>(url).subscribe({
      next: (data) => {
        if (!data || data.length === 0) {
          this.notification.info(
            forToday
              ? 'No Charges/Invoicing/Dispatch/Completed job cards found for today.'
              : 'No job cards found for this date range.'
          );
          return;
        }

        let totalCuttingLength = 0;
        const bodyData = data.map((row, i) => {
          totalCuttingLength += parseFloat(row['TOTAL CUTTING LENGTH'] || '0');
          return [
            i + 1,
            row['JOB CARD NO'],
            row['CUSTOMER NAME'],
            row['THICK NESS'],
            row['GRD'],
            row['WITH MATERIAL'],
            row['CUS MATERIAL'],
            row['CUTTING LENGTH'],
            row['TOTAL SHEET'],
            parseFloat(row['TOTAL CUTTING LENGTH'] || '0').toFixed(2),
            row['OK QTY'],
            row['NOT OK QTY'],
            row['REASON'],
            row['OPERATOR NAME'],
            row['LAST UPDATED STATUS DATE'] || '',
            row['SHIFT']
          ];
        });

        // Totals Row
        const totalRow = Array(16).fill('');
        totalRow[9] = totalCuttingLength.toFixed(2);
        bodyData.push(totalRow);

        import('jspdf').then(({ jsPDF }) => {
          import('jspdf-autotable').then((autoTableModule) => {
            const autoTable = autoTableModule.default || (autoTableModule as any);
            const doc = new jsPDF('landscape', 'pt', 'a4');

            const startObj = new Date(start);
            const endObj = new Date(end);
            let formattedDate = startObj.toLocaleDateString('en-GB');
            if (start !== end) {
              formattedDate += ' - ' + endObj.toLocaleDateString('en-GB');
            }

            autoTable(doc, {
              head: [
                [
                  { content: 'JM LASER\nJM Engineering', colSpan: 3, styles: { halign: 'center', fontStyle: 'bold' } },
                  { content: 'DATE', styles: { halign: 'center', fontStyle: 'bold' } },
                  { content: formattedDate, colSpan: 2, styles: { halign: 'center', fontStyle: 'bold' } },
                  { content: 'DAILY PRODUCTION REPORT', colSpan: 10, styles: { halign: 'center', fontStyle: 'bold' } }
                ],
                [
                  'SR\nNO', 'JOB CARD NO', 'CUSTOMER NAME', 
                  'THICK\nNESS', 'GRD', 'WITH\nMATERIAL', 'CUS\nMATERIAL', 
                  'CUTTING\nLENGTH', 'TOTAL\nSHEET', 'TOTAL CUTTING LENGTH', 
                  'OK\nQTY', 'NOT OK\nQTY', 'REASON', 'OPERATOR NAME',
                  'LAST UPDATED\nSTATUS DATE', 'SHIFT'
                ]
              ],
              body: bodyData,
              theme: 'grid',
              styles: { fontSize: 8, cellPadding: 2, textColor: [0, 0, 0], lineColor: [0, 0, 0], lineWidth: 0.5 },
              headStyles: { fillColor: [240, 240, 240], textColor: [0, 0, 0], fontStyle: 'bold', halign: 'center', valign: 'middle' },
              columnStyles: {
                2: { cellWidth: 100 }, // CUSTOMER NAME
                1: { cellWidth: 50 },  // JOB CARD NO
                9: { halign: 'right' }, // TOTAL CUTTING LENGTH
                12: { cellWidth: 80 }, // REASON
                14: { cellWidth: 78 }, // LAST UPDATED STATUS DATE
              },
              margin: { top: 20, left: 20, right: 20 },
              willDrawCell: function (data: any) {
                // If it's the totals row (last row of body) and not the total column
                if (data.section === 'body' && data.row.index === bodyData.length - 1) {
                  data.cell.styles.fontStyle = 'bold';
                  data.cell.styles.fillColor = [240, 240, 240];
                }
              }
            });

            // Draw signatures at the very end
            let finalY = (doc as any).lastAutoTable.finalY + 30;
            const pageHeight = doc.internal.pageSize.getHeight();
            
            // If signatures don't fit on the current page, add a new one
            if (finalY + 20 > pageHeight) {
              doc.addPage();
              finalY = 40;
            }

            doc.setFontSize(10);
            doc.setFont('helvetica', 'bold');
            doc.text('SUPERVISOR SIGN', 40, finalY);
            doc.text('REMARK :', doc.internal.pageSize.getWidth() / 2 - 20, finalY);
            doc.text('DIRECTOR SIGN', doc.internal.pageSize.getWidth() - 120, finalY);

            doc.save(`Production_Report_${start}_to_${end}.pdf`);
          });
        });
      },
      error: (err) => {
        this.notification.error('Failed to download report.');
      }
    });
  }

  onSort(column: string) {
    if (this.sortBy === column) {
      this.sortOrder = this.sortOrder === 'asc' ? 'desc' : 'asc';
    } else {
      this.sortBy = column;
      this.sortOrder = 'asc';
    }
    this.pageIndex.set(0);
    this.loadJobCards();
  }

  get stats() {
    const summary = this.summary();
    if (summary) {
      return {
        total: summary.total,
        running: summary.running,
        completed: summary.completed,
        pendingQc: summary.pendingQc,
        dispatchReady: summary.dispatchReady,
        qcBlocked: summary.qcBlocked,
        qcRework: summary.qcRework || 0,
      };
    }
    const cards = this.jobCards();
    return {
      total: this.total(),
      running: cards.filter(c => !c.is_qc_blocked && (c.status === 'Cutting' || c.status === 'Bending')).length,
      completed: cards.filter(c => c.status === 'Completed').length,
      pendingQc: cards.filter(c => !c.is_qc_blocked && (c.status === 'Cutting QC' || c.status === 'Bending QC')).length,
      dispatchReady: cards.filter(c => !c.is_qc_blocked && (c.status === 'Dispatch' || c.status === 'Invoicing')).length,
      qcBlocked: cards.filter(c => c.is_qc_blocked).length,
      qcRework: cards.filter(c => c.qc_rework && !c.is_qc_blocked).length,
    };
  }

  displayJobStatus(card: any): string {
    return jobCardDisplayStatus(card);
  }

  displayJobStatusAt(card: any): string | null {
    return jobCardStatusAt(card);
  }

  printJobCard(id: number, event: Event) {
    event.preventDefault();
    event.stopPropagation();
    this.notification.success('Print job card layout generated.');
  }

  workflowAction(id: number, event: Event) {
    event.preventDefault();
    event.stopPropagation();
    this.notification.success('Workflow routing loaded.');
  }

  moreAction(id: number, event: Event) {
    event.preventDefault();
    event.stopPropagation();
    this.notification.success('More options menu opened.');
  }

}