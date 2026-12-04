import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { forkJoin } from 'rxjs';
import { CommonModule, Location } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { ApiService } from '../../../core/services/api.service';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { DialogService } from '../../../core/services/dialog.service';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { JobCardPrintComponent } from '../../../features/job-card/components/job-card-print/job-card-print.component';
import { InvoicePrintComponent } from '../../../features/invoicing-workflow/components/invoice-print/invoice-print.component';
import { billingStatusLabel } from '../../../features/invoicing-workflow/models/invoice.model';
import { ChallanPrintComponent } from '../../../features/dispatch-workflow/components/challan-print/challan-print.component';
import { CuttingQualityCheckReportComponent } from '../../../features/cutting-qc-workflow/pages/cutting-quality-check-report/cutting-quality-check-report.component';
import { ATTACHMENT_TYPE_OPTIONS, JobCardAttachment, JobCardAttachmentType, hasCuttingProgramFiles, meetsCuttingReleaseRequirements, getAttachmentTypeLabel, formatAllowedExtensions, isFileAllowedForAttachmentType, resolveInvoiceSubtotal, jobHasPurchaseOrder, jobCardDisplayStatus } from '../../../features/job-card/models/job-card.model';
import { JobCardService } from '../../../features/job-card/services/job-card.service';
import { hasOperationalPermissions, isAdminRole, isDispatchSupervisorRole, canViewJobCharges } from '../../../core/constants/role.constants';
import { resolveFileUrl } from '../../../core/utils/file-url.util';
import { extractListItems } from '../../../core/utils/api-response.helper';
import { JobCostBreakdown, resolveCostThicknessLabel, resolveChargeInputDimensions, resolveCuttingSizeDimensions } from '../../../core/services/job-cost-calculation.service';
import { CustomerNamePipe } from '../../../core/pipes/customer-name.pipe';

@Component({
  selector: 'app-job-card-detail',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, JobCardPrintComponent, InvoicePrintComponent, ChallanPrintComponent, CustomerNamePipe],
  styles: [`
    .print-only { display: none; }
    @media print {
      .no-print { display: none !important; }
      .print-only {
        display: block !important;
        width: 100%;
        min-height: calc(297mm - 16mm);
      }
    }
  `],
  template: `
    <div class="space-y-6">
      
      <!-- Combined Main Header -->
      <div class="bg-white border border-gray-200 rounded-3xl p-4 md:p-6 mb-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4 no-print">
        <div class="flex items-start md:items-center gap-4">
          <!-- Back Button -->
          <button (click)="goBack()" class="p-2.5 text-gray-400 hover:text-gray-900 hover:bg-gray-100 rounded-xl transition-colors border border-gray-100 shadow-sm" title="Back to Job Cards">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 19l-7-7m0 0l7-7m-7 7h18"></path></svg>
          </button>
          
          <div>
            <div class="flex items-center gap-3">
              <!-- Main Title: Job Card Number -->
              <h1 class="text-2xl font-extrabold font-mono text-emerald-700 tracking-tight leading-none">
                {{ jobCard()?.job_number }}
              </h1>
              
              <!-- Status Badge -->
              <span *ngIf="jobCard()?.status" class="px-3 py-1 text-[11px] font-bold uppercase rounded-full tracking-wider border whitespace-nowrap"
                  [ngClass]="{
                    'bg-rose-50 text-rose-600 border-rose-200': jobCard()?.is_qc_blocked,
                    'bg-orange-50 text-orange-700 border-orange-200': !jobCard()?.is_qc_blocked && !!jobCard()?.qc_rework,
                    'bg-amber-50 text-amber-600 border-amber-200': !jobCard()?.is_qc_blocked && !jobCard()?.qc_rework && jobCard()?.status === 'Pending',
                    'bg-blue-50 text-blue-600 border-blue-200': !jobCard()?.is_qc_blocked && !jobCard()?.qc_rework && (jobCard()?.status === 'Cutting' || jobCard()?.status === 'Bending'),
                    'bg-purple-50 text-purple-600 border-purple-200': !jobCard()?.is_qc_blocked && !jobCard()?.qc_rework && (jobCard()?.status === 'Cutting QC' || jobCard()?.status === 'Bending QC'),
                    'bg-amber-50 text-amber-700 border-amber-200': !jobCard()?.is_qc_blocked && !jobCard()?.qc_rework && jobCard()?.status === 'Charges',
                    'bg-cyan-50 text-cyan-600 border-cyan-200': !jobCard()?.is_qc_blocked && !jobCard()?.qc_rework && (jobCard()?.status === 'Dispatch' || jobCard()?.status === 'Invoicing'),
                    'bg-emerald-50 text-emerald-600 border-emerald-200': !jobCard()?.is_qc_blocked && !jobCard()?.qc_rework && jobCard()?.status === 'Completed',
                    'bg-red-50 text-red-600 border-red-200': !jobCard()?.is_qc_blocked && !jobCard()?.qc_rework && jobCard()?.status === 'Cancelled'
                  }">
                {{ displayJobStatus() }}
              </span>
            </div>
            
            <!-- Contextual Subtitle -->
            <div class="flex items-center gap-2 text-[13px] text-gray-500 font-medium mt-2">
              <span *ngIf="jobCard()?.customer?.name">{{ jobCard()?.customer?.name | customerName }}</span>
              <span *ngIf="jobCard()?.customer?.name && jobCard()?.customer?.company_name" class="text-gray-300">•</span>
              <span *ngIf="jobCard()?.customer?.company_name">{{ jobCard()?.customer?.company_name | customerName }}</span>
              <span *ngIf="jobCard()?.job_date" class="text-gray-300">•</span>
              <span *ngIf="jobCard()?.job_date">{{ displayDate(jobCard()?.job_date) }}</span>
            </div>
          </div>
        </div>

        <div class="flex items-center gap-3 shrink-0">
          <a *ngIf="!showLimitedDispatchView() && canEditJobCard()" [routerLink]="['/job-cards', jobCard()?.id, 'edit']"
             class="px-5 py-2.5 rounded-xl text-sm font-semibold border border-gray-200 text-gray-700 hover:bg-gray-50 hover:text-gray-900 shadow-sm transition-all no-underline">
            Edit
          </a>
          <button (click)="printDocument()"
                  class="px-5 py-2.5 rounded-xl text-sm font-bold bg-emerald-600 border border-emerald-600 text-white hover:bg-emerald-700 hover:border-emerald-700 shadow-sm transition-all">
            Print Card
          </button>
        </div>
      </div>

      <div *ngIf="jobCard()?.qc_rework as rework" class="rounded-2xl border border-orange-200 bg-orange-50 px-4 py-3 no-print">
        <p class="text-[10px] font-bold uppercase tracking-wider text-orange-700 mb-1">QC Rework — not passed yet</p>
        <p class="text-sm font-semibold text-orange-950">
          Remaining {{ rework.rework_qty || 'qty' }} pcs ·
          {{ rework.material_source === 'Scrap' ? 'Use scrap material only' : 'Use a fresh sheet only' }}
        </p>
        <p *ngIf="rework.reason" class="text-xs text-orange-800 mt-1">Remark: {{ rework.reason }}</p>
      </div>

      <div *ngIf="jobCard() as card" class="grid grid-cols-1 lg:grid-cols-12 gap-6 no-print items-start">
        <!-- Left: Job Card PDF preview, Workflow, Timeline -->
        <div class="lg:col-span-8 space-y-6">
          <div class="overflow-x-auto">
            <app-job-card-print [jobCard]="card" [resolvedMachineName]="getMachineName(card)"></app-job-card-print>
          </div>

          <!-- Production Report Collapsible Section directly below Job Card document -->
          <ng-container *ngIf="activeProductionReport() as active; else emptyProductionReport">
            <div class="rounded-2xl bg-white border border-gray-200 shadow-sm transition-all overflow-hidden"
                 [class.border-emerald-300]="isProductionReportExpanded()">
              <!-- Header Bar (Clickable to toggle) -->
              <div (click)="toggleProductionReportExpanded()"
                   class="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer select-none transition-colors hover:bg-gray-50/70"
                   [class.border-b]="isProductionReportExpanded()"
                   [class.border-gray-100]="isProductionReportExpanded()">
                <div class="flex items-center gap-3 min-w-0">
                  <div class="p-2.5 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100 shadow-xs shrink-0">
                    <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path>
                    </svg>
                  </div>
                  <div class="min-w-0">
                    <div class="flex items-center gap-2 flex-wrap">
                      <h3 class="font-bold text-sm sm:text-base text-gray-900 tracking-tight">Production Report</h3>
                      <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 truncate max-w-[220px] sm:max-w-none"
                            [title]="active.filename">
                        {{ active.filename }}
                      </span>
                    </div>
                    <p class="text-xs text-gray-500 mt-0.5 flex items-center gap-1.5 flex-wrap">
                      <span *ngIf="active.file_size">{{ formatFileSize(active.file_size) }}</span>
                      <span *ngIf="active.file_size && active.created_at" class="text-gray-300">•</span>
                      <span *ngIf="active.created_at">Uploaded {{ displayDateTime(active.created_at) }}</span>
                    </p>
                  </div>
                </div>

                <!-- Right controls -->
                <div class="flex items-center gap-2 flex-wrap shrink-0" (click)="$event.stopPropagation()">
                  <!-- Dropdown selector if multiple reports exist -->
                  <div *ngIf="productionReportAttachments().length > 1" class="flex items-center gap-1.5 text-xs text-gray-600 mr-1">
                    <span class="text-[11px] font-semibold text-gray-400 uppercase tracking-wider">Report:</span>
                    <select [ngModel]="active.id" (ngModelChange)="selectProductionReport($event)"
                            class="px-2.5 py-1.5 rounded-lg bg-gray-50 border border-gray-200 text-xs font-semibold text-gray-800 outline-none focus:border-emerald-500">
                      <option *ngFor="let rep of productionReportAttachments(); let idx = index" [value]="rep.id">
                        #{{ idx + 1 }}: {{ rep.filename }}
                      </option>
                    </select>
                  </div>

                  <!-- Optional Open in New Tab -->
                  <a *ngIf="activeProductionReportUrl() as url" [href]="url" target="_blank"
                     class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-gray-700 hover:text-emerald-700 bg-gray-50 hover:bg-emerald-50 border border-gray-200 hover:border-emerald-200 transition-colors"
                     title="Open in New Tab">
                    <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"></path>
                    </svg>
                    <span class="hidden sm:inline">Open in New Tab</span>
                  </a>

                  <!-- Expand / Collapse Toggle Button -->
                  <button type="button" (click)="toggleProductionReportExpanded()"
                          class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all shadow-xs"
                          [ngClass]="isProductionReportExpanded() ? 'bg-gray-100 hover:bg-gray-200 text-gray-700 border border-gray-200' : 'bg-emerald-600 hover:bg-emerald-700 text-white'">
                    <span>{{ isProductionReportExpanded() ? 'Hide Report' : 'View Report' }}</span>
                    <svg class="w-4 h-4 transition-transform duration-200"
                         [class.rotate-180]="isProductionReportExpanded()"
                         fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"></path>
                    </svg>
                  </button>
                </div>
              </div>

              <!-- Collapsible Content Viewer Body -->
              <div *ngIf="isProductionReportExpanded()" class="p-4 sm:p-5 pt-3 space-y-3 bg-gray-50/30">
                <!-- PDF Viewer -->
                <div *ngIf="isProductionReportPdf()" class="w-full rounded-xl overflow-hidden border border-gray-200 bg-slate-50 shadow-inner">
                  <iframe [src]="safeActiveProductionReportUrl()"
                          class="w-full h-[750px] md:h-[850px] border-0 block"
                          title="Production Report Document">
                  </iframe>
                </div>

                <!-- Image Viewer -->
                <div *ngIf="isProductionReportImage()" class="w-full rounded-xl overflow-hidden border border-gray-200 bg-slate-50 p-4 text-center">
                  <img [src]="activeProductionReportUrl()" alt="Production Report" class="max-w-full max-h-[850px] mx-auto rounded-lg shadow-sm" />
                </div>

                <!-- Other format fallback -->
                <div *ngIf="!isProductionReportPdf() && !isProductionReportImage()" class="p-8 text-center bg-gray-50 rounded-xl border border-dashed border-gray-200">
                  <p class="text-sm font-semibold text-gray-700">Preview not available for this file type.</p>
                  <p class="text-xs text-gray-400 mt-1 mb-3">{{ active.filename }}</p>
                  <a [href]="activeProductionReportUrl()" target="_blank"
                     class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 transition-colors shadow-sm">
                    Download / Open File
                  </a>
                </div>
              </div>
            </div>
          </ng-container>

          <!-- Empty State (Compact) -->
          <ng-template #emptyProductionReport>
            <div class="p-4 rounded-2xl bg-white border border-gray-200 shadow-sm flex items-center justify-between gap-3">
              <div class="flex items-center gap-3">
                <div class="p-2.5 rounded-xl bg-gray-50 text-gray-400 border border-gray-200">
                  <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 13h6m-3-3v6m5 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path>
                  </svg>
                </div>
                <div>
                  <h3 class="font-bold text-sm text-gray-800">Production Report</h3>
                  <p class="text-xs text-gray-400 mt-0.5">No production report uploaded yet. Upload a file in the Uploaded Files section to view it here.</p>
                </div>
              </div>
              <span class="text-[10px] font-semibold text-gray-400 uppercase tracking-wider bg-gray-50 border border-gray-200 px-2.5 py-1 rounded-full whitespace-nowrap">
                Not Uploaded
              </span>
            </div>
          </ng-template>

          <!-- Production Workflow -->
          <div *ngIf="!showLimitedDispatchView() && !isOperator()" class="p-5 rounded-2xl bg-white border border-gray-200 shadow-sm space-y-4">
            <h3 class="font-semibold text-sm text-gray-900 uppercase tracking-widest border-b border-gray-100 pb-3">Production Workflow</h3>
            <div class="grid grid-cols-2 md:grid-cols-3 gap-4 text-xs font-medium">
              <ng-container *ngFor="let stage of ['Design', 'Cutting', 'Cutting QC', 'Bending', 'Bending QC', 'Dispatch']">
                <div class="flex flex-col gap-1 p-3 rounded-xl border border-gray-100 bg-gray-50/50" *ngIf="getStageStatus(stage) !== 'Not Required'">
                  <span class="text-gray-500 uppercase tracking-wider text-[10px]">{{ stage }}</span>
                  <span class="text-sm font-bold" [ngClass]="{
                    'text-emerald-600': getStageStatus(stage) === 'Completed',
                    'text-amber-600': getStageStatus(stage) === 'In Progress' || getStageStatus(stage) === 'Rework',
                    'text-red-600': getStageStatus(stage) === 'Paused' || getStageStatus(stage) === 'Blocked',
                    'text-gray-400': getStageStatus(stage) === 'Pending'
                  }">
                    {{ stageStatusLabel(stage) }}
                  </span>
                </div>
              </ng-container>
            </div>
          </div>

          <!-- Process History: Cutting / QC / Bending attempts — always on every job card -->
          <div *ngIf="!showLimitedDispatchView() && !isOperator()" class="p-5 rounded-2xl bg-white border border-gray-200 shadow-sm space-y-4">
            <h3 class="font-semibold text-sm text-gray-900 uppercase tracking-widest border-b border-gray-100 pb-3">Process History</h3>
            <div class="rounded-xl border p-3 text-[11px]"
                 [class.border-rose-200]="jobCard()?.is_qc_blocked"
                 [class.bg-rose-50]="jobCard()?.is_qc_blocked"
                 [class.border-emerald-200]="!jobCard()?.is_qc_blocked"
                 [class.bg-emerald-50/70]="!jobCard()?.is_qc_blocked">
              <p class="uppercase tracking-wider font-semibold text-gray-500">Current state</p>
              <p class="text-sm font-bold mt-0.5"
                 [class.text-rose-700]="jobCard()?.is_qc_blocked"
                 [class.text-emerald-800]="!jobCard()?.is_qc_blocked">
                {{ displayJobStatus() }}
              </p>
              <p class="text-gray-600 mt-1" *ngIf="jobCard()?.is_qc_blocked">
                QC blocked{{ jobCard()?.qc_block_stage ? ' at ' + jobCard()?.qc_block_stage : '' }}{{ jobCard()?.qc_block_reason ? ' — ' + jobCard()?.qc_block_reason : '' }}.
                Admin must activate before work continues.
              </p>
              <p class="text-gray-600 mt-1" *ngIf="latestStageLog() as latest">
                Last action: {{ stageEventLabel(latest) }}
                · {{ displayDateTime(latest.occurred_at) }}
                · {{ stageLogUser(latest) }}
              </p>
            </div>
            <div class="grid grid-cols-2 md:grid-cols-5 gap-3">
              <div class="rounded-xl border border-gray-100 bg-gray-50/70 p-3">
                <p class="text-[10px] uppercase tracking-wider text-gray-500 font-semibold">Cutting</p>
                <p class="text-lg font-bold text-gray-900 leading-none mt-1">{{ processHistorySummary().cutting_attempts }}</p>
                <p class="text-[10px] text-gray-400 mt-1">times done</p>
              </div>
              <div class="rounded-xl border border-gray-100 bg-gray-50/70 p-3">
                <p class="text-[10px] uppercase tracking-wider text-gray-500 font-semibold">Cutting QC</p>
                <p class="text-lg font-bold text-gray-900 leading-none mt-1">{{ processHistorySummary().cutting_qc_attempts }}</p>
                <p class="text-[10px] text-gray-400 mt-1">times done</p>
              </div>
              <div class="rounded-xl border border-gray-100 bg-gray-50/70 p-3">
                <p class="text-[10px] uppercase tracking-wider text-gray-500 font-semibold">Bending</p>
                <p class="text-lg font-bold text-gray-900 leading-none mt-1">{{ processHistorySummary().bending_attempts }}</p>
                <p class="text-[10px] text-gray-400 mt-1">times done</p>
              </div>
              <div class="rounded-xl border border-gray-100 bg-gray-50/70 p-3">
                <p class="text-[10px] uppercase tracking-wider text-gray-500 font-semibold">Bending QC</p>
                <p class="text-lg font-bold text-gray-900 leading-none mt-1">{{ processHistorySummary().bending_qc_attempts }}</p>
                <p class="text-[10px] text-gray-400 mt-1">times done</p>
              </div>
              <div class="rounded-xl border border-emerald-100 bg-emerald-50/70 p-3">
                <p class="text-[10px] uppercase tracking-wider text-emerald-700 font-semibold">Sheets used</p>
                <p class="text-lg font-bold text-emerald-800 leading-none mt-1">{{ sheetUsage()?.total_sheets || 0 }}</p>
                <p class="text-[10px] text-emerald-700/80 mt-1">incl. rework</p>
              </div>
            </div>
            <div *ngIf="sheetUsage()?.events?.length" class="rounded-xl border border-emerald-100 bg-white p-3 space-y-2">
              <p class="text-[10px] uppercase tracking-wider text-emerald-700 font-semibold">Sheet usage for this job</p>
              <div class="flex flex-wrap gap-2 text-[11px]">
                <span class="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-semibold">Original {{ sheetUsage()?.original_sheets || 0 }}</span>
                <span class="px-2 py-0.5 rounded-full bg-orange-50 text-orange-700 font-semibold">Rework {{ sheetUsage()?.rework_sheets || 0 }}</span>
                <span *ngIf="(sheetUsage()?.scrap_rounds || 0) > 0" class="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 font-semibold">
                  Scrap {{ sheetUsage()?.scrap_rounds }} round{{ (sheetUsage()?.scrap_rounds || 0) === 1 ? '' : 's' }}
                </span>
              </div>
              <div class="space-y-1">
                <div *ngFor="let event of sheetUsage()?.events" class="flex items-center justify-between text-[11px] text-gray-700">
                  <span>
                    {{ event.label }}
                    <span *ngIf="event.rework_qty" class="text-gray-400">· {{ event.rework_qty }} pcs remaining</span>
                  </span>
                  <span class="font-bold font-mono">
                    {{ event.source === 'scrap' ? '0 (scrap)' : event.sheets }}
                    <span *ngIf="event.source !== 'scrap'" class="text-gray-400 font-medium">sheet{{ event.sheets === 1 ? '' : 's' }}</span>
                  </span>
                </div>
              </div>
            </div>
            <div class="overflow-x-auto" *ngIf="stageLogs().length > 0">
              <table class="w-full text-left">
                <thead>
                  <tr class="border-b border-gray-100 text-[10px] uppercase tracking-wider text-gray-400">
                    <th class="pb-2 pr-3 font-semibold">Date & Time</th>
                    <th class="pb-2 pr-3 font-semibold">Stage</th>
                    <th class="pb-2 pr-3 font-semibold">Event</th>
                    <th class="pb-2 pr-3 font-semibold">#</th>
                    <th class="pb-2 pr-3 font-semibold">Qty</th>
                    <th class="pb-2 pr-3 font-semibold">By</th>
                    <th class="pb-2 font-semibold">Note</th>
                  </tr>
                </thead>
                <tbody>
                  <tr *ngFor="let log of chronologicalStageLogs()" class="border-b border-gray-50 last:border-0">
                    <td class="py-2 pr-3 text-[11px] text-gray-700 whitespace-nowrap">{{ displayDateTime(log.occurred_at) }}</td>
                    <td class="py-2 pr-3 text-[11px] font-semibold text-gray-900">{{ log.stage }}</td>
                    <td class="py-2 pr-3">
                      <span class="px-2 py-0.5 rounded-full text-[10px] font-bold border"
                            [ngClass]="{
                              'bg-blue-50 text-blue-700 border-blue-100': log.event === 'started',
                              'bg-emerald-50 text-emerald-700 border-emerald-100': log.event === 'completed' || log.event === 'passed' || log.event === 'unblocked' || log.event === 'inspection_passed' || log.event === 'inspection_skipped',
                              'bg-rose-50 text-rose-700 border-rose-100': log.event === 'rejected' || log.event === 'blocked' || log.event === 'inspection_rejected',
                              'bg-amber-50 text-amber-700 border-amber-100': log.event === 'paused' || log.event === 'inspection_rework',
                              'bg-orange-50 text-orange-700 border-orange-100': log.event === 'checked' && stageLogMeta(log)?.has_mismatch,
                              'bg-sky-50 text-sky-700 border-sky-100': log.event === 'inspected',
                              'bg-gray-50 text-gray-600 border-gray-100': log.event === 'resumed' || (log.event === 'checked' && !stageLogMeta(log)?.has_mismatch)
                            }">
                        {{ stageEventLabel(log) }}
                      </span>
                    </td>
                    <td class="py-2 pr-3 text-[11px] font-mono text-gray-600">{{ log.attempt_no || '—' }}</td>
                    <td class="py-2 pr-3 text-[11px] font-semibold text-gray-800 whitespace-nowrap">{{ stageLogQty(log) }}</td>
                    <td class="py-2 pr-3 text-[11px] text-gray-600">{{ stageLogUser(log) }}</td>
                    <td class="py-2 text-[11px] text-gray-500 max-w-[240px]">
                      <span class="line-clamp-3" [title]="stageLogRemark(log)">{{ stageLogRemark(log) }}</span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p *ngIf="stageLogs().length === 0" class="text-xs text-gray-400 py-2">No process steps recorded yet for this job card.</p>
          </div>

          <!-- Activity Timeline (Production Pauses) -->
          <div *ngIf="stopLogs().length > 0" class="p-5 rounded-2xl bg-white border border-gray-200 shadow-sm space-y-4">
            <h3 class="font-semibold text-sm text-gray-900 uppercase tracking-widest border-b border-gray-100 pb-3">Activity Timeline</h3>
            <div class="space-y-3 text-xs">
              <div *ngFor="let log of stopLogs()" class="flex flex-col border border-gray-100 rounded-xl p-3 bg-gray-50/50 gap-2">
                <div class="flex items-center justify-between">
                  <span class="font-bold text-gray-900 text-sm">{{ log.stage }} Stopped: {{ log.stop_reason }}</span>
                  <span class="text-gray-500 font-medium">{{ displayDate(log.stopped_at) }}</span>
                </div>
                <div *ngIf="log.stop_reason_note" class="text-gray-600">{{ log.stop_reason_note }}</div>
                <div class="flex items-center justify-between border-t border-gray-100 pt-2 mt-1">
                  <span class="text-gray-500">By: {{ log.stoppedByUser?.name || 'Unknown' }}</span>
                  <span *ngIf="log.resumed_at" class="text-emerald-600 font-semibold">Resumed: {{ displayDate(log.resumed_at) }} ({{ log.resumedByUser?.name || 'Unknown' }})</span>
                  <span *ngIf="!log.resumed_at" class="text-amber-600 font-semibold">Currently Paused</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Right: Assignments and Files -->
        <div class="lg:col-span-4 space-y-4 sticky top-6">
          <!-- Uploaded Files moved to top right -->
          <div *ngIf="!showLimitedDispatchView()" class="p-4 rounded-xl bg-white border border-gray-200 shadow-sm space-y-3">
            <h3 class="font-semibold text-xs text-gray-900 uppercase tracking-widest border-b border-gray-100 pb-2">Uploaded Files</h3>

            @if (canManageUploadedFiles()) {
              <div class="space-y-2 pb-2 border-b border-gray-100">
                <p class="text-[10px] text-gray-500">
                  @if (canUploadFiles()) {
                    Upload files for this job. <span class="font-semibold text-amber-700">NCE or NCEX and Production Report are required</span> before releasing to the cutting operator.
                  } @else {
                    Upload or replace the Production Report PDF used for job cost calculation.
                  }
                </p>
                <div class="grid grid-cols-1 gap-2">
                  <select [(ngModel)]="pendingUploadType"
                          class="w-full px-3 py-2 rounded-lg bg-gray-50 border border-gray-200 outline-none text-gray-900 text-[11px] focus:border-emerald-500">
                    <option *ngFor="let opt of visibleAttachmentOptions" [value]="opt.value">{{ opt.label }}</option>
                  </select>
                  <p class="text-[10px] text-gray-400">Allowed: {{ formatAllowedExtensions(pendingUploadType) }} · Multiple files</p>
                  <label class="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 font-semibold text-white text-[11px] text-center cursor-pointer transition-colors relative overflow-hidden">
                    Upload File
                    <input type="file" multiple [accept]="formatAllowedExtensions(pendingUploadType)" class="absolute inset-0 w-full h-full opacity-0 cursor-pointer" (change)="onAttachmentSelected($event)" />
                  </label>
                </div>
              </div>
            }

            <div *ngIf="!hasUploadedFiles(card)" class="text-[11px] text-gray-500">
              No files uploaded for this job card yet.
            </div>

            <div *ngIf="card.drawing?.filename" class="flex flex-col gap-2 rounded-lg border border-gray-100 bg-gray-50/50 p-3 text-[11px]">
              <div class="flex items-center justify-between">
                <div class="min-w-0">
                  <span class="text-emerald-500 font-semibold">Drawing</span>
                  <span class="text-gray-400 mx-1">·</span>
                  <a *ngIf="card.drawing.file_path" [href]="fileUrl(card.drawing.file_path)" target="_blank" class="text-gray-900 truncate hover:text-emerald-600 hover:underline transition-colors cursor-pointer">{{ card.drawing.filename }}</a>
                  <span *ngIf="!card.drawing.file_path" class="text-gray-900 truncate">{{ card.drawing.filename }}</span>
                </div>
                <a *ngIf="card.drawing.file_path" [href]="fileUrl(card.drawing.file_path)" target="_blank" class="shrink-0 text-emerald-500 hover:text-emerald-600 font-semibold">Open</a>
              </div>

            </div>

            <div class="grid grid-cols-1 gap-3">
              <div *ngFor="let file of card.attachments" class="rounded-lg border border-gray-100 bg-gray-50/50 p-3 text-[11px] flex flex-col justify-between">
                <div>
                  <div class="flex items-start justify-between gap-2 mb-2">
                    <div class="min-w-0 flex-1">
                      <div class="flex items-center gap-2 flex-wrap">
                        <span class="text-emerald-600 font-semibold">{{ attachmentTypeLabel(file) }}</span>
                        @if (isCuttingProgramFile(file)) {
                          <span class="px-1.5 py-0.5 rounded bg-teal-50 text-teal-700 text-[9px] font-bold uppercase tracking-wide">For Cutting</span>
                        }
                      </div>
                      <a [href]="fileUrl(file.file_path)" target="_blank"
                         class="block mt-1 text-gray-900 hover:text-emerald-600 break-all leading-snug">
                        {{ file.filename }}
                      </a>
                      @if (file.file_size) {
                        <span class="text-gray-400 text-[10px]">({{ formatFileSize(file.file_size) }})</span>
                      }
                    </div>
                    <div class="flex flex-col items-end gap-2 shrink-0">
                      <a [href]="fileUrl(file.file_path)" target="_blank" class="text-emerald-600 hover:text-emerald-700 font-semibold whitespace-nowrap">Open</a>
                      @if (canRemoveAttachment(file)) {
                        <button type="button" (click)="confirmRemoveAttachment(file)"
                                class="text-red-500 hover:text-red-600 font-semibold whitespace-nowrap">
                          Remove
                        </button>
                      }
                    </div>
                  </div>
                </div>

              </div>
            </div>
          </div>

          <!-- Admin charge inputs (jobs without a PO only) -->
          <div *ngIf="canViewCharges() && !showLimitedDispatchView() && !jobHasPo() && hasProductionReportFile()"
               class="p-4 rounded-xl bg-white border border-slate-200 shadow-sm space-y-3 text-[11px]">
            <h3 class="font-semibold text-xs text-gray-900 uppercase tracking-widest border-b border-slate-100 pb-2 flex items-center gap-2">
              <span class="material-symbols-outlined text-slate-600 text-[16px]">tune</span>
              Charge Inputs
            </h3>
            <div class="grid grid-cols-2 gap-2">
              <div>
                <label class="block text-[10px] text-gray-600 mb-1">Cutting Length (mm)</label>
                <input type="number" min="0.1" step="any" [(ngModel)]="chargeSheetLengthMm" name="chargeSheetLengthMm"
                       [disabled]="!canEditChargeInputs()"
                       class="w-full px-2 py-1.5 rounded border border-gray-200 text-xs disabled:bg-gray-50" />
              </div>
              <div>
                <label class="block text-[10px] text-gray-600 mb-1">Cutting Breadth (mm)</label>
                <input type="number" min="0.1" step="any" [(ngModel)]="chargeSheetBreadthMm" name="chargeSheetBreadthMm"
                       [disabled]="!canEditChargeInputs()"
                       class="w-full px-2 py-1.5 rounded border border-gray-200 text-xs disabled:bg-gray-50" />
              </div>
            </div>
            <p class="text-[10px] text-gray-500">
              Cutting size (length × breadth){{ jobCard()?.bending_required ? ', cutting cost, and bending charges are' : ' and cutting cost are' }} used in cost calculation.
              Job Cost Breakdown updates only after you click Save Charge Inputs.
            </p>
            <div>
              <label class="block text-[10px] text-gray-600 mb-1">Cutting Cost (₹)</label>
              <input type="number" min="0" step="0.01" [(ngModel)]="manualCuttingCost" name="manualCuttingCost"
                     [disabled]="!canEditChargeInputs()"
                     class="w-full px-2 py-1.5 rounded border border-gray-200 text-xs disabled:bg-gray-50"
                     placeholder="0.12" />
              <p class="text-[10px] text-gray-400 mt-1">Enter when auto cutting cost is ₹0 (e.g. 0.12).</p>
            </div>
            <div *ngIf="jobCard()?.bending_required">
              <label class="block text-[10px] text-gray-600 mb-1">Bending Charges (₹)</label>
              <input type="number" min="0" step="0.01" [(ngModel)]="manualBendingCost" name="manualBendingCost"
                     [disabled]="!canEditChargeInputs()"
                     class="w-full px-2 py-1.5 rounded border border-gray-200 text-xs disabled:bg-gray-50"
                     placeholder="Enter bending charges" />
            </div>
            <button *ngIf="canEditChargeInputs()" type="button" (click)="saveChargeInputs()"
                    [disabled]="savingChargeInputs()"
                    class="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold disabled:opacity-50">
              {{ savingChargeInputs() ? 'Saving...' : 'Save Charge Inputs' }}
            </button>
          </div>

          <!-- Job Cost Breakdown (jobs without a PO only) -->
          <div *ngIf="canViewCharges() && !showLimitedDispatchView() && !jobHasPo() && showCostBreakdown() && hasProductionReportFile()"
               class="p-4 rounded-xl bg-white border border-emerald-100 shadow-sm space-y-2 text-[11px]">
            <div class="flex items-center justify-between border-b border-emerald-50 pb-2">
              <h3 class="font-semibold text-xs text-gray-900 uppercase tracking-widest flex items-center gap-2 m-0">
                <span class="material-symbols-outlined text-emerald-600 text-[16px]">calculate</span>
                Job Cost Breakdown
              </h3>
              <button *ngIf="isAdminUser() && !showProductionReportForm() && costBreakdown()" type="button" 
                      (click)="startEditingProductionReport()" 
                      class="text-[10px] flex items-center gap-1 font-semibold text-emerald-700 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100 px-2 py-1 rounded transition-colors">
                <span class="material-symbols-outlined text-[12px]">edit</span> Edit Values
              </button>
            </div>

            <div *ngIf="parsingProductionReport()"
                 class="rounded-xl bg-gradient-to-b from-emerald-50 to-white border border-emerald-200 px-3 py-5 flex flex-col items-center justify-center gap-3">
              <div class="relative h-11 w-11" role="status" aria-label="Loading">
                <div class="absolute inset-0 rounded-full border-[3px] border-emerald-100"></div>
                <div class="absolute inset-0 rounded-full border-[3px] border-transparent border-t-emerald-500 border-r-emerald-400 animate-spin"></div>
                <div class="absolute inset-[7px] rounded-full bg-emerald-500/10 flex items-center justify-center">
                  <span class="material-symbols-outlined text-emerald-600 text-[16px] animate-pulse">description</span>
                </div>
              </div>
              <div class="text-center space-y-1">
                <span class="block text-[11px] font-bold text-emerald-800">Loading production report</span>
                <span class="block text-[10px] text-emerald-600/80">Extracting cost details from file…</span>
              </div>
              <div class="flex items-center gap-1.5">
                <span class="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-bounce [animation-delay:-0.3s]"></span>
                <span class="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-bounce [animation-delay:-0.15s]"></span>
                <span class="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-bounce"></span>
              </div>
            </div>

            <div *ngIf="missingCuttingRate() as missingRate" class="rounded-lg bg-amber-50 border border-amber-200 p-2.5 text-amber-900 text-[10px] space-y-2">
              <div>
                <p class="font-bold">
                  Cutting rate missing for {{ missingRate.material_name }}{{ missingRate.thickness_mm ? ' (' + missingRate.thickness_mm + ' mm)' : '' }}
                </p>
                <p class="text-amber-800 mt-0.5">
                  No material rate is configured for {{ missingRate.customer_name }}. Enter the cutting rate below to calculate.
                </p>
              </div>
              <div>
                <label class="block text-[10px] font-semibold text-amber-900 mb-1">Cutting Rate (₹) *</label>
                <input type="number" min="0" step="0.0001" [(ngModel)]="inlineCuttingRate" name="inlineCuttingRate"
                       class="w-full px-2 py-1.5 rounded border border-amber-300 bg-white text-xs outline-none focus:border-emerald-500"
                       placeholder="e.g. 0.02" />
              </div>
              <label class="flex items-center gap-1.5 text-[10px] font-medium text-amber-900 cursor-pointer">
                <input type="checkbox" [(ngModel)]="saveInlineCuttingRate" name="saveInlineCuttingRate" class="h-3.5 w-3.5 accent-emerald-600" />
                Save this rate for {{ missingRate.customer_name }}
              </label>
              <button type="button" (click)="applyInlineCuttingRate()" [disabled]="applyingInlineRate() || savingChargeInputs()"
                      class="w-full py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold disabled:opacity-50">
                {{ (applyingInlineRate() || savingChargeInputs()) ? 'Calculating...' : 'Apply & Calculate' }}
              </button>
            </div>

            <div *ngIf="customerRateErrors().length && !missingCuttingRate()" class="rounded-lg bg-rose-50 border border-rose-200 p-2 text-rose-700 text-[10px] space-y-1">
              <div *ngFor="let err of customerRateErrors()">{{ err }}</div>
              <p class="pt-1">Open the customer profile for this job and set Cutting Rate under Customer Rate Master.</p>
            </div>

            <div *ngIf="thicknessMismatch() as mismatch" class="rounded-lg bg-amber-50 border border-amber-200 p-2 text-amber-800 text-[10px] space-y-1">
              <p class="font-bold uppercase tracking-wider">Thickness does not match the job card</p>
              <p>Production report: {{ mismatch.report }}mm · Job card: {{ mismatch.job }}mm. Please verify before invoicing.</p>
            </div>

            <div *ngIf="productionReportErrors().length" class="rounded-lg bg-rose-50 border border-rose-200 p-2 text-rose-700 text-[10px] space-y-1">
              <div *ngFor="let err of productionReportErrors()">{{ err }}</div>
              <p class="pt-1">Check CutLength, PunchNum, thickness, and cutting size against the report, then save. Native machine PDF exports read best; a PNG saved as PDF is now read as an image.</p>
            </div>

            <div *ngIf="canManageCharges() && !parsingProductionReport() && showProductionReportForm()"
                 class="rounded-lg border border-amber-200 bg-amber-50/40 p-3 space-y-2">
              <div class="text-[10px] font-bold uppercase tracking-wider text-amber-800">Confirm Production Report Values</div>
              <div>
                <label class="block text-[10px] text-gray-600 mb-1">CutLength (m)</label>
                <input type="text" [(ngModel)]="reportMetrics.cut_length_m" name="reportCutLength"
                       placeholder="2.750"
                       class="w-full px-2 py-1.5 rounded border border-gray-200 text-xs" />
              </div>
              <div>
                <label class="block text-[10px] text-gray-600 mb-1">Punch Cost (₹) — copy PunchNum from report as-is</label>
                <input type="number" min="0" step="0.01" [(ngModel)]="reportMetrics.punch_num" name="reportPunchNum"
                       placeholder="40"
                       class="w-full px-2 py-1.5 rounded border border-gray-200 text-xs" />
              </div>
              <div>
                <label class="block text-[10px] text-gray-600 mb-1">Thickness</label>
                <input type="text" [(ngModel)]="reportMetrics.thickness" name="reportThickness"
                       placeholder="4mm"
                       class="w-full px-2 py-1.5 rounded border border-gray-200 text-xs" />
              </div>
              <div>
                <label class="block text-[10px] text-gray-600 mb-1">No of Brds</label>
                <input type="number" min="1" step="1" [(ngModel)]="reportMetrics.num_of_sheets" name="reportNumSheets"
                       placeholder="9"
                       class="w-full px-2 py-1.5 rounded border border-gray-200 text-xs" />
              </div>
              <button type="button" (click)="saveProductionReportMetrics()" [disabled]="savingReportMetrics"
                      class="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold disabled:opacity-50">
                {{ savingReportMetrics ? 'Saving...' : 'Save & Recalculate Costs' }}
              </button>
            </div>

            <div *ngIf="costBreakdownWarnings().length" class="rounded-lg bg-amber-50 border border-amber-200 p-2 text-amber-700 text-[10px] space-y-1">
              <div *ngFor="let warn of costBreakdownWarnings()">{{ warn }}</div>
            </div>

            <div *ngIf="!parsingProductionReport() && !costBreakdown() && !productionReportErrors().length && !customerRateErrors().length"
                 class="rounded-lg bg-slate-50 border border-slate-100 p-3 text-[10px] text-slate-600">
              <ng-container *ngIf="hasProductionReportFile(); else uploadProductionReportHint">
                Could not extract values from the production report automatically. Enter CutLength, PunchNum, and cutting size, then save.
              </ng-container>
              <ng-template #uploadProductionReportHint>
                Upload a Production Report PDF to calculate job costs automatically.
              </ng-template>
            </div>

            <ng-container *ngIf="costBreakdown() as breakdown">
              <div class="rounded-lg bg-slate-50 border border-slate-100 p-2 space-y-2 font-mono text-[10px] text-slate-700">
                <div *ngIf="breakdown.formulas?.materialWeight">
                  <div class="text-[9px] uppercase tracking-wider text-slate-400 mb-0.5">Material Weight (Cutting Size)</div>
                  <div>{{ breakdown.formulas?.materialWeight }}</div>
                </div>
                <div *ngIf="breakdown.formulas?.materialCost">
                  <div class="text-[9px] uppercase tracking-wider text-slate-400 mb-0.5">Material Cost</div>
                  <div>{{ breakdown.formulas?.materialCost }}</div>
                </div>
                <div *ngIf="breakdown.formulas?.cuttingCost">
                  <div class="text-[9px] uppercase tracking-wider text-slate-400 mb-0.5">Cutting Cost</div>
                  <div>{{ breakdown.formulas?.cuttingCost }}</div>
                </div>
                <div *ngIf="breakdown.formulas?.punchCost">
                  <div class="text-[9px] uppercase tracking-wider text-slate-400 mb-0.5">Punch Cost</div>
                  <div>{{ breakdown.formulas?.punchCost }}</div>
                </div>
              </div>

              <div class="flex justify-between"><span class="text-gray-500">Material Weight</span><span class="font-semibold">{{ breakdown.materialWeight | number:'1.3-3' }} Kg</span></div>
              <div class="flex justify-between">
                <span class="text-gray-500">Sheets used</span>
                <span class="font-semibold">{{ sheetUsage()?.total_sheets || 0 }}</span>
              </div>
              <div *ngIf="sheetUsage()?.events?.length" class="text-[10px] text-gray-500 -mt-1">
                Original {{ sheetUsage()?.original_sheets || 0 }}
                <span *ngIf="(sheetUsage()?.rework_sheets || 0) > 0"> + rework {{ sheetUsage()?.rework_sheets }}</span>
                <span *ngIf="(sheetUsage()?.scrap_rounds || 0) > 0"> + scrap {{ sheetUsage()?.scrap_rounds }}</span>
              </div>
              <div class="flex justify-between"><span class="text-gray-500">Material Cost</span><span class="font-semibold">₹{{ breakdown.materialCost | number:'1.2-2' }}</span></div>
              <div class="flex justify-between"><span class="text-gray-500">Cutting Cost</span><span class="font-semibold">₹{{ breakdown.cuttingCost | number:'1.2-2' }}</span></div>
              <div class="flex justify-between"><span class="text-gray-500">Punch Cost</span><span class="font-semibold">₹{{ breakdown.punchCost | number:'1.2-2' }}</span></div>
              <ng-container *ngIf="jobCard()?.bending_required">
                <div class="flex justify-between"><span class="text-gray-500">Bending Cost</span><span class="font-semibold">₹{{ breakdown.bendingCost | number:'1.2-2' }}</span></div>
                <div *ngIf="breakdown.formulas?.bendingCost" class="font-mono text-[10px] text-slate-500">{{ breakdown.formulas?.bendingCost }}</div>
              </ng-container>
              <div class="border-t border-gray-100 pt-2 flex justify-between text-sm">
                <span class="font-bold text-gray-800">Total Job Cost</span>
                <span class="font-black text-emerald-700">₹{{ breakdown.totalJobCost | number:'1.2-2' }}</span>
              </div>
            </ng-container>
          </div>

          <!-- Add Charges (when job without PO is in Charges stage) -->
          <div *ngIf="canViewCharges() && !showLimitedDispatchView() && canManageCharges() && card.status === 'Charges' && !jobHasPo()"
               class="p-4 rounded-xl bg-white border-2 border-amber-200 shadow-sm space-y-3">
            <h3 class="font-semibold text-xs text-gray-900 uppercase tracking-widest border-b border-amber-100 pb-2 flex items-center gap-2">
              <span class="material-symbols-outlined text-amber-600 text-[16px]">payments</span>
              Add Charges
            </h3>
            <p class="text-[10px] text-gray-500">
              Review quantity and unit price before invoicing. Cutting size and cutting cost{{ jobCard()?.bending_required ? ', and bending charges,' : '' }} are entered above.
            </p>
            <div>
              <label class="block text-gray-500 mb-1 text-[11px]">Quantity (parts) <span class="text-rose-500">*</span></label>
              <input type="number" min="1" step="1" [(ngModel)]="chargeQty" name="chargeQty"
                     class="w-full px-3 py-2 rounded-lg bg-gray-50 border border-gray-200 outline-none text-gray-900 focus:border-amber-500 font-semibold text-sm" />
            </div>
            <div>
              <label class="block text-gray-500 mb-1 text-[11px]">Unit Price (₹) <span class="text-rose-500">*</span></label>
              <input type="number" min="0.01" step="0.01" [(ngModel)]="chargeUnitPrice" name="chargeUnitPrice"
                     class="w-full px-3 py-2 rounded-lg bg-gray-50 border border-gray-200 outline-none text-gray-900 focus:border-amber-500 font-semibold text-sm"
                     placeholder="Price per part" />
            </div>
            <div class="p-3 rounded-xl bg-amber-50 border border-amber-200">
              <div class="text-[10px] font-bold text-amber-800 uppercase tracking-wider">Total Amount</div>
              <div class="text-2xl font-black text-amber-700 mt-0.5">₹{{ chargesTotal() | number:'1.2-2' }}</div>
              <div class="text-[10px] text-amber-700/80 mt-1">{{ chargeQty || 0 }} parts × ₹{{ (chargeUnitPrice || 0) | number:'1.2-2' }}</div>
            </div>
            <button type="button" (click)="submitCharges()" [disabled]="savingCharges || !canSubmitCharges()"
                    class="w-full py-2.5 bg-amber-600 hover:bg-amber-500 font-bold text-white rounded-lg transition-colors disabled:opacity-50 text-sm">
              {{ savingCharges ? 'Saving...' : 'Save & Send to Invoicing' }}
            </button>
          </div>



          <!-- Production Assignment -->
          <div *ngIf="!showLimitedDispatchView() && !isOperator()" class="p-4 rounded-xl bg-white border border-gray-200 shadow-sm space-y-3">
            <h3 class="font-semibold text-xs text-gray-900 uppercase tracking-widest border-b border-gray-100 pb-2">Production Assignment</h3>
            <div class="space-y-4">
              <!-- Cutting -->
              <div>
                <h4 class="text-xs font-semibold text-gray-800 mb-1">Cutting</h4>
                <div class="text-[11px] text-gray-600 mb-1">
                  <div>Operator: {{ card.machineOperatorUser?.full_name || card.machine_operator || 'Not Assigned' }}</div>
                  <div>Machine: {{ getMachineName(card) }}</div>
                </div>
                <div class="text-[11px] font-medium" [ngClass]="{
                    'text-emerald-500': getStageStatus('Cutting') === 'Completed',
                    'text-amber-500': getStageStatus('Cutting') === 'In Progress',
                    'text-red-500': getStageStatus('Cutting') === 'Paused' || getStageStatus('Cutting') === 'Blocked',
                    'text-gray-400': getStageStatus('Cutting') === 'Pending'
                  }">
                    {{ stageStatusLabel('Cutting') }}
                </div>
              </div>
              
              <!-- Bending -->
              <div>
                <h4 class="text-xs font-semibold text-gray-800 mb-1">Bending</h4>
                <ng-container *ngIf="card.bending_required">
                  <div class="text-[11px] text-gray-600 mb-1">
                    <div>Operator: {{ card.bendingOperatorUser?.full_name || card.bending_operator || 'Not Assigned' }}</div>
                  </div>
                  <div class="text-[11px] font-medium" [ngClass]="{
                      'text-emerald-500': getStageStatus('Bending') === 'Completed',
                      'text-amber-500': getStageStatus('Bending') === 'In Progress',
                      'text-red-500': getStageStatus('Bending') === 'Paused' || getStageStatus('Bending') === 'Blocked',
                      'text-gray-400': getStageStatus('Bending') === 'Pending'
                    }">
                      {{ stageStatusLabel('Bending') }}
                  </div>
                </ng-container>
                <div *ngIf="!card.bending_required" class="text-[11px] text-gray-400 font-medium">Not Required</div>
              </div>
            </div>
          </div>

          <div *ngIf="!showLimitedDispatchView() && canAssignDesigner()" class="p-4 rounded-xl bg-white border border-gray-200 shadow-sm space-y-3">
            <h3 class="font-semibold text-xs text-gray-900 uppercase tracking-widest border-b border-gray-100 pb-2">Assign Designer</h3>
            <div class="space-y-2 text-[11px]">
              <div>
                <label class="block text-gray-500 mb-1">Designer</label>
                <select [(ngModel)]="assignDesignerId" class="w-full px-3 py-2 rounded-lg bg-gray-50 border border-gray-200 outline-none text-gray-900 focus:border-sky-500">
                  <option value="">Select designer...</option>
                  <option *ngFor="let designer of designers()" [value]="designer.id">{{ designer.full_name }} ({{ designer.username }})</option>
                </select>
              </div>
              <button type="button" (click)="saveDesignerAssignment()" class="w-full py-2 bg-sky-600 hover:bg-sky-500 font-semibold text-white rounded-lg transition-colors">
                Save Assignment
              </button>
            </div>
          </div>

          <div *ngIf="!showLimitedDispatchView() && designerAssignmentLocked()" class="p-4 rounded-xl bg-white border border-gray-200 shadow-sm space-y-2">
            <h3 class="font-semibold text-xs text-gray-900 uppercase tracking-widest border-b border-gray-100 pb-2">Designer</h3>
            <p class="text-[11px] text-gray-800 font-medium">{{ designerDisplayName() }}</p>
            <p class="text-[10px] text-gray-500">This designer has already released the job to cutting, so the designer cannot be changed.</p>
          </div>

          <div *ngIf="!showLimitedDispatchView() && canAssignOperators()" class="p-4 rounded-xl bg-white border border-gray-200 shadow-sm space-y-3">
            <h3 class="font-semibold text-xs text-gray-900 uppercase tracking-widest border-b border-gray-100 pb-2">Assign Operators</h3>
            @if (isAdminUser() && jobCard()?.status === 'Pending' && !jobCard()?.ready_for_cutting) {
              <p class="text-[10px] text-gray-500">Pre-select operators here. Designer must still upload NC/NCEX and release before the cutting operator sees this job.</p>
            } @else {
              <p class="text-[10px] text-gray-500">Change the assigned operator if they are unavailable. This does not edit the job card.</p>
            }
            <div class="space-y-2 text-[11px]">
              <div>
                <label class="block text-gray-500 mb-1">Cutting Operator</label>
                <select [(ngModel)]="assignMachineOperatorId" [disabled]="cuttingOperatorLocked()" class="w-full px-3 py-2 rounded-lg bg-gray-50 border border-gray-200 outline-none text-gray-900 focus:border-emerald-500 disabled:bg-gray-100 disabled:text-gray-500">
                  <option value="">Select operator...</option>
                  <option *ngFor="let operator of machineOperators()" [value]="operator.id">{{ operator.full_name }} ({{ operator.username }})</option>
                </select>
                <p *ngIf="cuttingOperatorLocked()" class="text-[10px] text-gray-500 mt-1">Cutting has started, so this operator will finish the job and cannot be changed.</p>
              </div>
              <div *ngIf="jobCard()?.bending_required">
                <label class="block text-gray-500 mb-1">Bending Operator</label>
                <select [(ngModel)]="assignBendingOperatorId" [disabled]="bendingOperatorLocked()" class="w-full px-3 py-2 rounded-lg bg-gray-50 border border-gray-200 outline-none text-gray-900 focus:border-emerald-500 disabled:bg-gray-100 disabled:text-gray-500">
                  <option value="">Select operator...</option>
                  <option *ngFor="let operator of bendingOperators()" [value]="operator.id">{{ operator.full_name }} ({{ operator.username }})</option>
                </select>
                <p *ngIf="bendingOperatorLocked()" class="text-[10px] text-gray-500 mt-1">Bending has started, so this operator will finish the job and cannot be changed.</p>
              </div>
              <button type="button" (click)="saveAssignment()" class="w-full py-2 bg-emerald-600 hover:bg-emerald-500 font-semibold text-white rounded-lg transition-colors">
                Save Assignment
              </button>
            </div>
          </div>

          <div *ngIf="!showLimitedDispatchView() && isAssignedDesigner()" class="p-4 rounded-xl bg-white border border-gray-200 shadow-sm space-y-3">
            <h3 class="font-semibold text-xs text-gray-900 uppercase tracking-widest border-b border-gray-100 pb-2">Release to Cutting</h3>
            @if (jobCard()?.ready_for_cutting) {
              <p class="text-[11px] text-emerald-600 font-medium">Released to cutting. Cutting operator can now see this job.</p>
            } @else {
              <ul class="text-[11px] space-y-1.5">
                <li [class.text-emerald-600]="jobCard()?.machine_operator_id" [class.text-amber-600]="!jobCard()?.machine_operator_id">
                  {{ jobCard()?.machine_operator_id ? '✓' : '○' }} Cutting operator assigned
                </li>
                @if (jobCard()?.bending_required) {
                  <li [class.text-emerald-600]="jobCard()?.bending_operator_id" [class.text-amber-600]="!jobCard()?.bending_operator_id">
                    {{ jobCard()?.bending_operator_id ? '✓' : '○' }} Bending operator assigned
                  </li>
                }
                <li [class.text-emerald-600]="hasCuttingProgramFiles(jobCard()?.attachments)" [class.text-amber-600]="!hasCuttingProgramFiles(jobCard()?.attachments)">
                  {{ hasCuttingProgramFiles(jobCard()?.attachments) ? '✓' : '○' }} NCE or NCEX file uploaded (required)
                </li>
              </ul>
              <button type="button" (click)="releaseToCutting()" [disabled]="releasingToCutting || !canReleaseToCutting()"
                      class="w-full py-2 bg-teal-600 hover:bg-teal-500 disabled:opacity-50 font-semibold text-white rounded-lg transition-colors">
                Release to Cutting
              </button>
            }
          </div>



            <div *ngIf="!showLimitedDispatchView() && hasQcReports()" class="p-4 rounded-xl bg-white border border-gray-200 shadow-sm space-y-3">
              <h3 class="font-semibold text-xs text-gray-900 uppercase tracking-widest border-b border-gray-100 pb-2">QC Inspections</h3>
              <div class="space-y-2 text-[11px]">
                <div *ngIf="hasCuttingQualityCheckReport()" class="flex items-center justify-between border border-gray-100 rounded-lg p-2 bg-gray-50/50">
                  <div class="flex flex-col">
                    <span class="font-bold text-gray-900">Cutting Quality Report</span>
                    <span class="text-gray-500">
                      {{ jobCard()?.qc_rework ? 'QC Rework' : 'Completed' }}
                      · {{ displayDate(jobCard()?.cutting_qc_quality_check_at) }}
                      · Inspected {{ jobCard()?.cutting_qc_actual_qty ?? '—' }}
                    </span>
                    <span *ngIf="jobCard()?.cutting_qc_qty_deviation_reason" class="text-orange-700">
                      Remark: {{ jobCard()?.cutting_qc_qty_deviation_reason }}
                    </span>
                  </div>
                  <button type="button" *ngIf="canViewCuttingQualityCheckReport()" (click)="openCuttingQualityReport()"
                     class="text-emerald-600 hover:text-emerald-700 font-semibold px-3 py-1 bg-emerald-50 rounded-md transition-colors cursor-pointer">
                    View
                  </button>
                </div>
                <div *ngIf="hasBendingQualityCheckReport()" class="flex items-center justify-between border border-gray-100 rounded-lg p-2 bg-gray-50/50">
                  <div class="flex flex-col">
                    <span class="font-bold text-gray-900">Bending Quality Report</span>
                    <span class="text-gray-500">Completed • {{ displayDate(jobCard()?.bending_qc_quality_check_at) }}</span>
                  </div>
                  <a *ngIf="canViewBendingQualityCheckReport()" [routerLink]="['/production/bending-quality-check-reports', jobCard()?.id]"
                     class="text-emerald-600 hover:text-emerald-700 font-semibold px-3 py-1 bg-emerald-50 rounded-md transition-colors">
                    View
                  </a>
                </div>
                <div *ngFor="let qc of qcInspections()" class="flex items-center justify-between border border-gray-100 rounded-lg p-2 bg-gray-50/50">
                  <div class="flex flex-col">
                    <span class="font-bold text-gray-900">{{ qcInspectionLabel(qc) }}</span>
                    <span class="text-gray-500">
                      {{ qc.status }} · {{ displayDate(qc.inspected_at || qc.createdAt) }}
                      · Accepted {{ qc.accepted_qty ?? '—' }} · Rejected {{ qc.rejected_qty ?? '—' }}
                    </span>
                    <span *ngIf="qc.remarks" class="text-orange-700">Remark: {{ qc.remarks }}</span>
                  </div>
                  <a *ngIf="qc.status !== 'Draft' && canViewQcReport(qc)" [routerLink]="qc.inspection_type === 'Bending' ? ['/production/bending-qc-reports', qc.id] : ['/production/qc-reports', qc.id]" class="text-emerald-600 hover:text-emerald-700 font-semibold px-3 py-1 bg-emerald-50 rounded-md transition-colors">
                    View
                  </a>
                </div>
              </div>
            </div>



            <div *ngIf="(sortedInvoices().length > 0 || jobCard()?.taxInvoice) && canViewInvoices()" class="p-4 rounded-xl bg-white border border-gray-200 shadow-sm space-y-3">
              <h3 class="font-semibold text-xs text-gray-900 uppercase tracking-widest border-b border-gray-100 pb-2">Billing</h3>
              <div class="flex items-center justify-between text-[11px] rounded-lg border border-gray-100 bg-gray-50/50 p-2">
                <span class="text-gray-500">Billing Status</span>
                <span class="font-bold"
                      [class.text-emerald-700]="jobCard()?.billing_status === 'FULLY_INVOICED'"
                      [class.text-amber-700]="jobCard()?.billing_status === 'PARTIALLY_INVOICED'"
                      [class.text-gray-700]="!jobCard()?.billing_status || jobCard()?.billing_status === 'UNBILLED'">
                  {{ billingLabel(jobCard()?.billing_status) }}
                </span>
              </div>
              <div *ngIf="showTaxInvoiceFallback() && jobCard()?.taxInvoice as taxInv" class="flex items-center justify-between border border-gray-100 rounded-lg p-2 bg-gray-50/50 gap-2 text-[11px]">
                <div class="flex flex-col min-w-0">
                  <span class="text-gray-500">Invoice</span>
                  <span class="font-bold text-gray-900">{{ taxInv.invoice_number }}</span>
                </div>
                <button type="button" (click)="viewInvoice(taxInv)"
                        class="text-emerald-600 hover:text-emerald-700 font-semibold px-2.5 py-1 bg-emerald-50 rounded-md transition-colors whitespace-nowrap">
                  View Invoice
                </button>
              </div>
              <div class="space-y-2 text-[11px]">
                <div *ngFor="let invoice of sortedInvoices()" class="flex items-center justify-between border border-gray-100 rounded-lg p-2 bg-gray-50/50 gap-2">
                  <div class="flex flex-col min-w-0">
                    <span class="font-bold text-gray-900">{{ invoice.invoice_number }}</span>
                    <span class="text-gray-500">{{ invoice.invoice_type }} • ₹{{ invoice.total_amount | number:'1.2-2' }}</span>
                    <span *ngIf="(invoice.job_card_count || 0) > 1" class="text-emerald-700">{{ invoice.job_card_count }} Job Cards Included</span>
                  </div>
                  <div class="flex items-center gap-1.5 shrink-0">
                    <button type="button" (click)="viewInvoice(invoice)"
                            class="text-emerald-600 hover:text-emerald-700 font-semibold px-2.5 py-1 bg-emerald-50 rounded-md transition-colors whitespace-nowrap">
                      View {{ documentLabel(invoice) }}
                    </button>
                  </div>
                </div>
              </div>
            </div>

          <div *ngIf="canManageInvoicing() && jobCard()?.billing_status !== 'FULLY_INVOICED' && canIssueInvoice()" 
               class="p-4 rounded-xl bg-white border border-gray-200 shadow-sm space-y-3">
            <h3 class="font-semibold text-xs text-gray-900 uppercase tracking-widest border-b border-gray-100 pb-2 flex items-center gap-2">
              <span>🧾</span> Generate Finance Invoice
            </h3>
            
            <form (ngSubmit)="generateInvoice()" class="space-y-3 text-[11px]">
              <ng-container *ngIf="jobHasPo(); else invoiceSubtotalOnly">
                <p class="text-[10px] text-gray-500">
                  This job has a PO. Invoice amount is the JC amount without GST (from the PO details). Adjust qty/unit price if needed.
                </p>
                <div>
                  <label class="block text-gray-500 mb-1">Quantity (parts) <span class="text-rose-500">*</span></label>
                  <input type="number" min="1" step="1" [(ngModel)]="invoiceQty" name="invoiceQty" required
                         class="w-full px-3 py-2 rounded-lg bg-gray-50 border border-gray-200 outline-none focus:border-emerald-500">
                </div>
                <div>
                  <label class="block text-gray-500 mb-1">Unit Price (₹) <span class="text-rose-500">*</span></label>
                  <input type="number" min="0.01" step="0.01" [(ngModel)]="invoiceUnitPrice" name="invoiceUnitPrice" required
                         class="w-full px-3 py-2 rounded-lg bg-gray-50 border border-gray-200 outline-none focus:border-emerald-500"
                         placeholder="Price per part">
                </div>
                <div class="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                  <div class="text-[10px] font-bold text-emerald-800 uppercase tracking-wider">Invoice Amount (without GST)</div>
                  <div class="text-2xl font-black text-emerald-700 mt-0.5">₹{{ invoiceLineTotal() | number:'1.2-2' }}</div>
                  <div class="text-[10px] text-emerald-700/80 mt-1">{{ invoiceQty || 0 }} parts × ₹{{ (invoiceUnitPrice || 0) | number:'1.2-2' }}</div>
                </div>
              </ng-container>
              <ng-template #invoiceSubtotalOnly>
                <div>
                  <label class="block text-gray-500 mb-1">Invoice Amount (without GST) ₹</label>
                  <input type="number" [(ngModel)]="invoiceSubtotal" name="invoiceSubtotal" required class="w-full px-3 py-2 rounded-lg bg-gray-50 border border-gray-200 outline-none focus:border-emerald-500">
                </div>
              </ng-template>
              <div>
                <label class="block text-gray-500 mb-1">Invoice Type</label>
                <select [(ngModel)]="invoiceType" name="invoiceType" required class="w-full px-3 py-2 rounded-lg bg-gray-50 border border-gray-200 outline-none text-gray-900 focus:border-emerald-500">
                  <option value="Tax Invoice">Tax Invoice (18% GST)</option>
                  <option value="Proforma Invoice">Proforma Invoice</option>
                  <option value="Delivery Challan">Delivery Challan</option>
                </select>
              </div>

              <button type="submit" class="w-full py-2 bg-emerald-600 hover:bg-emerald-500 font-semibold rounded-lg text-white transition-all">
                Issue Invoice
              </button>
            </form>
          </div>
        </div>
      </div>

      <div *ngIf="jobCard() as card" [class.print-only]="printTarget() === 'job-card'">
        <app-job-card-print *ngIf="printTarget() === 'job-card'" [jobCard]="card" [resolvedMachineName]="getMachineName(card)"></app-job-card-print>
      </div>
      
      @if (showInvoiceView() && selectedInvoice(); as invoice) {
        <div class="fixed inset-0 z-[110] flex items-center justify-center p-4 no-print bg-slate-900/50 backdrop-blur-sm"
             (click)="closeInvoiceView()">
          <div class="w-full rounded-2xl bg-white border border-gray-200 shadow-2xl p-5 md:p-6 space-y-4 max-h-[92vh] overflow-y-auto"
               [class.max-w-4xl]="!isChallan(invoice)"
               [class.max-w-3xl]="isChallan(invoice)"
               (click)="$event.stopPropagation()">
            <div class="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
              <div class="flex-1 min-w-0">
                <h3 class="text-lg font-bold text-gray-900">
                  @if (isChallan(invoice)) {
                    Delivery Challan
                  } @else {
                    {{ documentLabel(invoice) }} — {{ invoice.invoice_number }}
                  }
                </h3>
                <p class="text-xs text-gray-500 mt-1">
                  @if (isChallan(invoice)) {
                    Job {{ jobCard()?.job_number }}
                  } @else {
                    Job Card {{ invoice.jobCard?.job_number }} | {{ invoice.customer?.company_name | customerName }}
                  }
                </p>
              </div>
              <div class="flex items-center gap-2 shrink-0">
                <button type="button"
                        (click)="printSelectedDocument()"
                        class="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white">
                  Print
                </button>
                <button type="button"
                        (click)="closeInvoiceView()"
                        class="w-9 h-9 rounded-xl border border-gray-200 text-gray-500 hover:text-gray-900 hover:bg-gray-100 text-xl leading-none flex items-center justify-center"
                        aria-label="Close">
                  ×
                </button>
              </div>
            </div>
            <div class="rounded-xl border border-gray-200 bg-white"
                 [class.overflow-x-auto]="!isChallan(invoice)"
                 [class.p-1]="!isChallan(invoice)">
              @if (isChallan(invoice) && jobCard(); as card) {
                <app-challan-print [job]="card" [challanInvoiceNumber]="invoice.invoice_number" />
              } @else {
                <app-invoice-print [invoice]="invoice" [isDraft]="false" />
              }
            </div>
          </div>
        </div>
      }
      
      <div [class.print-only]="printTarget() === 'invoice'">
        @if (printTarget() === 'invoice' && selectedInvoice(); as invoice) {
          <app-invoice-print [invoice]="invoice" [isDraft]="false" />
        }
      </div>

      <div [class.print-only]="printTarget() === 'challan'">
        @if (printTarget() === 'challan' && jobCard(); as card) {
          <app-challan-print
            [job]="card"
            [challanInvoiceNumber]="selectedInvoice()?.invoice_number || card.deliveryChallanInvoice?.invoice_number" />
        }
      </div>

    </div>
  `
})
export class JobCardDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly notification = inject(NotificationService);
  private readonly jobCardService = inject(JobCardService);
  private readonly dialog = inject(MatDialog);
  private readonly dialogs = inject(DialogService);
  private readonly sanitizer = inject(DomSanitizer);

  selectedProductionReportId = signal<number | null>(null);
  isProductionReportExpanded = signal<boolean>(false);

  toggleProductionReportExpanded(): void {
    this.isProductionReportExpanded.update((v) => !v);
  }

  productionReportAttachments = computed<JobCardAttachment[]>(() => {
    const attachments = this.jobCard()?.attachments || [];
    return attachments.filter((file: JobCardAttachment) => {
      const type = String(file?.attachment_type || '').toUpperCase();
      return type === 'PRODUCTION_REPORT' || type === 'NESTING_REPORT';
    });
  });

  activeProductionReport = computed<JobCardAttachment | null>(() => {
    const reports = this.productionReportAttachments();
    if (reports.length === 0) return null;
    const selectedId = this.selectedProductionReportId();
    if (selectedId) {
      const found = reports.find((r) => r.id === selectedId);
      if (found) return found;
    }
    return reports.slice().sort((a, b) => (Number(b.id) || 0) - (Number(a.id) || 0))[0];
  });

  isProductionReportPdf = computed(() => {
    const file = this.activeProductionReport();
    if (!file) return false;
    const name = (file.filename || '').toLowerCase();
    return name.endsWith('.pdf');
  });

  isProductionReportImage = computed(() => {
    const file = this.activeProductionReport();
    if (!file) return false;
    const name = (file.filename || '').toLowerCase();
    return /\.(png|jpe?g|webp|gif)$/.test(name);
  });

  activeProductionReportUrl = computed(() => {
    const file = this.activeProductionReport();
    if (!file?.file_path) return null;
    return this.fileUrl(file.file_path);
  });

  safeActiveProductionReportUrl = computed<SafeResourceUrl | null>(() => {
    const url = this.activeProductionReportUrl();
    if (!url) return null;
    return this.sanitizer.bypassSecurityTrustResourceUrl(url);
  });

  selectProductionReport(id: number | string): void {
    this.selectedProductionReportId.set(Number(id) || null);
  }

  readonly attachmentOptions = ATTACHMENT_TYPE_OPTIONS;
  readonly formatAllowedExtensions = formatAllowedExtensions;
  pendingUploadType: JobCardAttachmentType = 'NCE';
  uploadingAttachment = false;
  releasingToCutting = false;

  jobCard = signal<any | null>(null);
  machines = signal<any[]>([]);
  machineOperators = signal<any[]>([]);
  bendingOperators = signal<any[]>([]);
  designers = signal<any[]>([]);
  qcInspections = signal<any[]>([]);
  stopLogs = signal<any[]>([]);
  stageLogs = signal<any[]>([]);
  stageLogSummary = signal<{
    cutting_attempts: number;
    cutting_qc_attempts: number;
    bending_attempts: number;
    bending_qc_attempts: number;
    sheet_usage?: any;
  } | null>(null);
  invoices = signal<any[]>([]);
  printTarget = signal<'job-card' | 'invoice' | 'challan' | null>(null);

  sortedInvoices = computed(() =>
    [...this.invoices()].sort((a, b) => {
      const rank = (inv: { invoice_type?: string }) => (inv.invoice_type === 'Delivery Challan' ? 0 : 1);
      return rank(a) - rank(b);
    }),
  );

  showInvoiceView = signal(false);
  selectedInvoice = signal<any | null>(null);

  assignMachineOperatorId: number | '' = '';
  assignBendingOperatorId: number | '' = '';
  assignDesignerId: number | '' = '';

  // Invoice variables
  invoiceSubtotal: number = 0;
  invoiceType: string = 'Tax Invoice';
  invoiceQty: number | null = null;
  invoiceUnitPrice: number | null = null;

  chargeQty: number | null = null;
  chargeUnitPrice: number | null = null;
  chargeSheetLengthMm: number | null = null;
  chargeSheetBreadthMm: number | null = null;
  manualBendingCost: number | null = null;
  manualCuttingCost: number | null = null;
  savingCharges = false;
  costBreakdown = signal<JobCostBreakdown | null>(null);
  costBreakdownErrors = signal<string[]>([]);
  costBreakdownWarnings = signal<string[]>([]);
  missingCuttingRate = signal<{ customer_id: number; customer_name: string; material_id: number | null; material_name: string; thickness_mm: number | null } | null>(null);
  inlineCuttingRate: number | null = null;
  saveInlineCuttingRate = true;
  applyingInlineRate = signal(false);
  parsingProductionReport = signal(false);
  private productionReportSyncAttempted = new Set<number>();
  private thicknessMismatchAlerted = new Set<number>();
  thicknessMismatch = signal<{ job: number; report: number } | null>(null);
  savingReportMetrics = false;
  isEditingProductionReport = signal(false);
  reportMetrics = {
    sheet_size: '',
    cut_length_m: '',
    punch_num: null as number | null,
    thickness: '',
    num_of_sheets: 1,
  };
  partialProductionReport = signal<any | null>(null);
  savingChargeInputs = signal(false);

  isOperator(): boolean {
    return hasOperationalPermissions(this.auth);
  }

  /** Dispatch users see only job card, invoices, and challans — not production controls. */
  showLimitedDispatchView(): boolean {
    if (isAdminRole(this.auth.currentUser())) {
      return false;
    }

    if (isDispatchSupervisorRole(this.auth.currentUser())) {
      return true;
    }

    const hasDispatch = this.auth.hasPermission('production.dispatch.view')
      || this.auth.hasPermission('production.dispatch.manage');
    if (!hasDispatch) {
      return false;
    }

    const returnTo = this.route.snapshot.queryParamMap.get('returnTo') || '';
    if (returnTo.includes('/production/dispatch')) {
      return true;
    }

    return !this.auth.hasPermission('jobcards.assign')
      && !this.auth.hasPermission('production.invoicing.manage')
      && !this.auth.hasPermission('production.charges.manage');
  }

  ngOnInit() {
    const idParam = this.route.snapshot.paramMap.get('id');
    this.loadJobCard();
    this.loadDesigners();
    this.loadMachines();
  }

  // --- Production Status Helpers ---
  getStageStatus(stage: string): 'Completed' | 'In Progress' | 'Paused' | 'Pending' | 'Blocked' | 'Rework' | 'Not Required' {
    const card = this.jobCard();
    if (!card) return 'Pending';

    const statuses = ['Pending', 'Cutting', 'Cutting QC', 'Bending', 'Bending QC', 'Charges', 'Invoicing', 'Dispatch', 'Completed'];
    const currentIndex = statuses.indexOf(card.status) >= 0 ? statuses.indexOf(card.status) : 0;
    const blockedStage = card.qc_block_stage || card.status;
    const reworkStage = card.qc_rework?.stage;

    if (stage === 'Design') {
      return currentIndex >= statuses.indexOf('Cutting') ? 'Completed' : (card.status === 'Pending' ? 'In Progress' : 'Pending');
    }
    if (stage === 'Cutting') {
      if (reworkStage === 'Cutting' && currentIndex <= statuses.indexOf('Cutting')) {
        return currentIndex === statuses.indexOf('Cutting') ? 'In Progress' : 'Rework';
      }
      if (currentIndex >= statuses.indexOf('Cutting QC')) return 'Completed';
      if (currentIndex === statuses.indexOf('Cutting')) return card.is_paused ? 'Paused' : 'In Progress';
      return 'Pending';
    }
    if (stage === 'Cutting QC') {
      if (card.is_qc_blocked && blockedStage === 'Cutting QC') return 'Blocked';
      if (reworkStage === 'Cutting') return 'Rework';
      const pastQc = !card.bending_required
        ? currentIndex >= statuses.indexOf('Charges')
        : currentIndex >= statuses.indexOf('Bending');
      if (pastQc) return 'Completed';
      if (currentIndex === statuses.indexOf('Cutting QC')) return 'In Progress';
      return 'Pending';
    }
    if (stage === 'Bending') {
      if (!card.bending_required) return 'Not Required';
      if (reworkStage === 'Bending' && currentIndex <= statuses.indexOf('Bending')) {
        return currentIndex === statuses.indexOf('Bending') ? 'In Progress' : 'Rework';
      }
      if (currentIndex >= statuses.indexOf('Bending QC')) return 'Completed';
      if (currentIndex === statuses.indexOf('Bending')) return card.is_paused ? 'Paused' : 'In Progress';
      return 'Pending';
    }
    if (stage === 'Bending QC') {
      if (!card.bending_required) return 'Not Required';
      if (card.bending_qc_status === 'rejected' || (card.is_qc_blocked && blockedStage === 'Bending QC')) return 'Blocked';
      if (reworkStage === 'Bending') return 'Rework';
      if (currentIndex >= statuses.indexOf('Charges')) return 'Completed';
      if (currentIndex === statuses.indexOf('Bending QC')) return 'In Progress';
      return 'Pending';
    }
    if (stage === 'Dispatch') {
      if (currentIndex >= statuses.indexOf('Completed')) return 'Completed';
      if (currentIndex === statuses.indexOf('Dispatch')) return 'In Progress';
      return 'Pending';
    }
    return 'Pending';
  }

  stageStatusLabel(stage: string): string {
    const status = this.getStageStatus(stage);
    if (status === 'Completed') return '✓ Completed';
    if (status === 'In Progress') return '● In Progress';
    if (status === 'Paused') return '⏸ Paused';
    if (status === 'Blocked') return '⛔ QC Blocked';
    if (status === 'Rework') return '↻ QC Rework';
    return '— Pending';
  }

  stageEventLabel(eventOrLog: string | { event?: string; metadata?: any }): string {
    const log = typeof eventOrLog === 'string' ? { event: eventOrLog } : (eventOrLog || {});
    const event = log.event || '';
    const meta = this.stageLogMeta(log);
    if (event === 'inspection_passed' || event === 'inspected' || meta.inspection_status === 'Passed') {
      return 'Inspection Passed';
    }
    if (event === 'inspection_rejected' || meta.inspection_status === 'Rejected') {
      return 'Inspection Rejected';
    }
    if (event === 'inspection_rework' || meta.inspection_status === 'Rework') {
      return 'Inspection Rework';
    }
    if (event === 'inspection_skipped' || meta.inspection_status === 'Skipped') {
      return 'Inspection Skipped';
    }
    if (event === 'checked') {
      return meta.has_mismatch ? 'Quality Failed' : 'Quality Report';
    }
    if (event === 'blocked' && meta.action === 'partial_cutting_qc') {
      return 'Inspection Hold';
    }
    const labels: Record<string, string> = {
      started: 'Started',
      completed: 'Completed',
      passed: 'QC Passed',
      rejected: 'QC Rejected',
      blocked: 'QC Blocked',
      unblocked: 'Admin Approved',
      paused: 'Paused',
      resumed: 'Resumed',
    };
    return labels[event] || event;
  }

  latestStageLog(): any | null {
    return this.stageLogs()[0] || null;
  }

  stageLogUser(log: any): string {
    return log?.performedByUser?.full_name || log?.performedByUser?.username || 'System';
  }

  displayJobStatus(): string {
    return jobCardDisplayStatus(this.jobCard());
  }

  chronologicalStageLogs(): any[] {
    return [...this.stageLogs()].slice().reverse();
  }

  sheetUsage(): any {
    return this.jobCard()?.sheet_usage || this.stageLogSummary()?.sheet_usage || null;
  }

  processHistorySummary(): {
    cutting_attempts: number;
    cutting_qc_attempts: number;
    bending_attempts: number;
    bending_qc_attempts: number;
  } {
    const summary = this.stageLogSummary();
    return {
      cutting_attempts: Number(summary?.cutting_attempts) || 0,
      cutting_qc_attempts: Number(summary?.cutting_qc_attempts) || 0,
      bending_attempts: Number(summary?.bending_attempts) || 0,
      bending_qc_attempts: Number(summary?.bending_qc_attempts) || 0,
    };
  }

  stageLogMeta(log: any): any {
    const raw = log?.metadata;
    if (!raw) return {};
    if (typeof raw === 'string') {
      try {
        return JSON.parse(raw);
      } catch {
        return {};
      }
    }
    return raw;
  }

  stageLogQty(log: any): string {
    const meta = this.stageLogMeta(log);
    if (log?.stage === 'Cutting' && log?.event === 'started') {
      const usageEvent = (this.sheetUsage()?.events || []).find((event: any) =>
        Number(event.attempt_no) === Number(log.attempt_no)
      );
      if (usageEvent) {
        if (usageEvent.source === 'scrap') return 'Scrap (0 sheets)';
        const label = usageEvent.kind === 'rework' ? 'rework' : 'original';
        return `${usageEvent.sheets} sheet${usageEvent.sheets === 1 ? '' : 's'} (${label})`;
      }
      if (meta.use_scrap) return 'Scrap (0 sheets)';
      if (meta.num_of_sheets != null) return `${meta.num_of_sheets} sheets`;
    }
    if (meta.accepted_qty != null || meta.rejected_qty != null) {
      return `A ${meta.accepted_qty ?? 0} · R ${meta.rejected_qty ?? 0}`;
    }
    if (meta.actual_qty != null) {
      const expected = meta.expected_qty ?? meta.original_job_qty;
      return expected != null ? `${meta.actual_qty} / ${expected}` : String(meta.actual_qty);
    }
    if (meta.rework_qty != null) {
      return `${meta.rework_qty} remaining`;
    }
    return '—';
  }

  stageLogRemark(log: any): string {
    const meta = this.stageLogMeta(log);
    const parts = [log?.note, meta.material_source ? `Material: ${meta.material_source}` : '']
      .map((part) => String(part || '').trim())
      .filter(Boolean);
    return parts.join(' · ') || '—';
  }

  displayDateTime(value?: string | null): string {
    if (!value) return '—';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return date.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    });
  }

  /** Admin or assigned designer can change cutting/bending operators until that stage is finished. */
  canAssignOperators(): boolean {
    if (!this.auth.hasPermission('jobcards.assign')) {
      return false;
    }
    const job = this.jobCard();
    if (!job || job.status === 'Completed') {
      return false;
    }
    const cuttingOpen = !this.cuttingOperatorLocked();
    const bendingOpen = !!job.bending_required && !this.bendingOperatorLocked();
    if (!cuttingOpen && !bendingOpen) {
      return false;
    }
    if (this.auth.hasPermission('jobcards.view_all')) {
      return true;
    }
    const userId = this.auth.currentUser()?.id;
    return !!userId && job.programmer_user_id === userId;
  }

  cuttingOperatorLocked(): boolean {
    const job = this.jobCard();
    if (!job) return false;
    if (job.cutting_started_at) return true;
    return this.getStageStatus('Cutting') !== 'Pending';
  }

  bendingOperatorLocked(): boolean {
    const job = this.jobCard();
    if (!job || !job.bending_required) return false;
    if (job.bending_started_at) return true;
    const stage = this.getStageStatus('Bending');
    return stage === 'Completed' || stage === 'Paused' || stage === 'Rework' || stage === 'Blocked';
  }

  isAdminUser(): boolean {
    return this.auth.hasPermission('jobcards.view_all');
  }

  isAssignedDesigner(): boolean {
    const job = this.jobCard();
    const userId = this.auth.currentUser()?.id;
    return !!job && !!userId && job.programmer_user_id === userId;
  }

  designerWorkDone(): boolean {
    const job = this.jobCard();
    if (!job) return false;
    return Boolean(job.ready_for_cutting) || Boolean(job.designer_released_at) || job.status !== 'Pending';
  }

  canAssignDesigner(): boolean {
    return this.auth.hasPermission('jobcards.view_all')
      && this.auth.hasPermission('jobcards.assign')
      && !this.designerWorkDone();
  }

  designerAssignmentLocked(): boolean {
    return this.auth.hasPermission('jobcards.view_all')
      && this.auth.hasPermission('jobcards.assign')
      && this.designerWorkDone();
  }

  designerDisplayName(): string {
    const job = this.jobCard() as { programmerUser?: { full_name?: string; username?: string }; programmer_name?: string } | null;
    return job?.programmerUser?.full_name || job?.programmerUser?.username || job?.programmer_name || 'Assigned';
  }

  canManageInvoicing(): boolean {
    return this.auth.hasPermission('production.invoicing.manage');
  }

  jobHasPo(): boolean {
    return jobHasPurchaseOrder(this.jobCard());
  }

  canIssueInvoice(): boolean {
    const card = this.jobCard();
    if (!card) return false;
    const billingStatus = String(card.billing_status || '').toUpperCase();
    if (card.tax_invoice_id || card.taxInvoice?.id || billingStatus === 'FULLY_INVOICED' || billingStatus === 'BILLED') {
      return false;
    }
    if (card.status === 'Invoicing' || card.status === 'Dispatch' || card.status === 'Completed') {
      return true;
    }
    return this.jobHasPo() && card.status === 'Charges';
  }

  invoiceLineTotal(): number {
    const qty = Number(this.invoiceQty) || 0;
    const price = Number(this.invoiceUnitPrice) || 0;
    const fromQtyPrice = Math.round(qty * price * 100) / 100;
    if (fromQtyPrice > 0) return fromQtyPrice;
    // Fall back to saved JC amount (without GST) when qty/unit price are incomplete.
    const saved = this.jobCard()?.charges_amount != null ? Number(this.jobCard()?.charges_amount) : NaN;
    return Number.isFinite(saved) && saved > 0 ? Math.round(saved * 100) / 100 : 0;
  }

  canViewCharges(): boolean {
    return canViewJobCharges(this.auth);
  }

  hasProductionReportFile(): boolean {
    const attachments = this.jobCard()?.attachments || [];
    return attachments.some((file: JobCardAttachment) => {
      const type = String(file.attachment_type || '').toUpperCase();
      return type === 'PRODUCTION_REPORT' || type === 'NESTING_REPORT';
    });
  }

  hasCompleteParsedReport(card: any = this.jobCard()): boolean {
    const report = card?.productionReport;
    if (!report) return false;
    const cutLength = Number(report.cut_length_m);
    return Number.isFinite(cutLength) && cutLength > 0 && report.punch_num != null && report.punch_num !== '';
  }

  needsProductionReportParse(card: any = this.jobCard()): boolean {
    if (!card?.id || !this.hasProductionReportFile()) return false;
    if (this.hasCompleteParsedReport(card)) return false;
    return !this.productionReportSyncAttempted.has(Number(card.id));
  }

  clearProductionReportUiState(): void {
    this.costBreakdown.set(null);
    this.partialProductionReport.set(null);
    this.thicknessMismatch.set(null);
    this.costBreakdownErrors.set([]);
    this.costBreakdownWarnings.set([]);
    this.chargeSheetLengthMm = null;
    this.chargeSheetBreadthMm = null;
    this.manualBendingCost = null;
    this.manualCuttingCost = null;
    this.reportMetrics = {
      sheet_size: '',
      cut_length_m: '',
      punch_num: null,
      thickness: '',
      num_of_sheets: 1,
    };
  }

  canManageCharges(): boolean {
    return this.auth.hasPermission('production.charges.manage');
  }

  showCostBreakdown(): boolean {
    if (!this.hasProductionReportFile()) return false;
    const card = this.jobCard();
    if (!card) return false;
    return Boolean(this.costBreakdown()) || card.total_job_cost != null || card.material_cost != null || this.canManageCharges();
  }

  applyStoredCostBreakdown(card: any): void {
    if (!this.hasProductionReportFile()) {
      this.clearProductionReportUiState();
      return;
    }

    if (card.material_cost == null && card.total_job_cost == null) {
      return;
    }

    this.manualBendingCost = card.bending_cost != null ? Number(card.bending_cost) : this.manualBendingCost;

    this.costBreakdown.set({
      materialWeight: Number(card.material_weight_kg) || 0,
      materialCost: Number(card.material_cost) || 0,
      cuttingCost: Number(card.cutting_cost) || 0,
      punchCost: Number(card.punch_cost) || 0,
      bendingCost: Number(card.bending_cost) || 0,
      totalJobCost: Number(card.total_job_cost) || 0,
      errors: [],
      warnings: [],
    });
  }

  isBendingRequired(): boolean {
    return Boolean(this.jobCard()?.bending_required);
  }

  effectiveBendingCost(): number {
    if (!this.isBendingRequired()) {
      return 0;
    }
    const manual = this.manualBendingCost;
    if (manual != null && !Number.isNaN(manual) && manual >= 0) {
      return manual;
    }
    return this.costBreakdown()?.bendingCost ?? 0;
  }

  effectiveCuttingCost(): number {
    const manual = this.manualCuttingCost;
    if (manual != null && !Number.isNaN(manual) && manual >= 0) {
      return manual;
    }
    return this.costBreakdown()?.cuttingCost ?? 0;
  }

  canEditChargeInputs(): boolean {
    return this.canManageCharges();
  }

  initChargeInputs(card: any): void {
    const hasReportFile = (card.attachments || []).some((file: JobCardAttachment) => {
      const type = String(file.attachment_type || '').toUpperCase();
      return type === 'PRODUCTION_REPORT' || type === 'NESTING_REPORT';
    });

    if (!hasReportFile) {
      this.clearProductionReportUiState();
      return;
    }

    const chargeDims = resolveChargeInputDimensions(card);
    this.chargeSheetLengthMm = chargeDims.sheetLengthMm > 0 ? chargeDims.sheetLengthMm : null;
    this.chargeSheetBreadthMm = chargeDims.sheetWidthMm > 0 ? chargeDims.sheetWidthMm : null;

    this.manualBendingCost = card.bending_required && card.bending_cost != null
      ? Number(card.bending_cost)
      : null;
    this.manualCuttingCost = card.cutting_cost != null && Number(card.cutting_cost) > 0
      ? Number(card.cutting_cost)
      : this.manualCuttingCost;

    if (card.productionReport) {
      const report = card.productionReport;
      this.reportMetrics.cut_length_m = report.cut_length_m != null ? String(report.cut_length_m) : this.reportMetrics.cut_length_m;
      this.reportMetrics.punch_num = report.punch_num != null ? Number(report.punch_num) : this.reportMetrics.punch_num;
      this.reportMetrics.thickness = resolveCostThicknessLabel(report.thickness, card);
      this.reportMetrics.num_of_sheets = report.num_of_sheets != null
        ? Number(report.num_of_sheets)
        : (this.reportMetrics.num_of_sheets || 1);
    } else {
      this.reportMetrics = {
        sheet_size: '',
        cut_length_m: '',
        punch_num: null,
        thickness: '',
        num_of_sheets: 1,
      };
    }
  }

  costBreakdownQueryParams(): Record<string, number> {
    const card = this.jobCard();
    const params: Record<string, number> = {};

    const chargeDims = resolveChargeInputDimensions(
      {
        part_length_mm: card?.part_length_mm,
        part_width_mm: card?.part_width_mm,
        productionReport: card?.productionReport,
      },
      {
        length: this.chargeSheetLengthMm,
        width: this.chargeSheetBreadthMm,
      },
    );
    const length = chargeDims.sheetLengthMm > 0 ? chargeDims.sheetLengthMm : null;
    const breadth = chargeDims.sheetWidthMm > 0 ? chargeDims.sheetWidthMm : null;
    const bending = this.isBendingRequired()
      ? (this.manualBendingCost != null && !Number.isNaN(this.manualBendingCost)
        ? Number(this.manualBendingCost)
        : (card?.bending_cost != null && card.bending_cost !== '' ? Number(card.bending_cost) : 0))
      : 0;

    if (length != null && length > 0) {
      params['part_length_mm'] = length;
    }
    if (breadth != null && breadth > 0) {
      params['part_width_mm'] = breadth;
    }
    params['bending_cost'] = bending >= 0 ? bending : 0;
    const cutting = this.effectiveCuttingCost();
    if (this.manualCuttingCost != null && !Number.isNaN(this.manualCuttingCost) && this.manualCuttingCost >= 0) {
      params['cutting_cost'] = cutting;
    }
    const typedInlineRate = Number(this.inlineCuttingRate);
    if (Number.isFinite(typedInlineRate) && typedInlineRate > 0) {
      params['cutting_rate'] = typedInlineRate;
    }
    return params;
  }

  applyInlineCuttingRate(): void {
    const job = this.jobCard();
    if (!job?.id) return;
    const typedRate = Number(this.inlineCuttingRate);
    if (!Number.isFinite(typedRate) || typedRate <= 0) {
      this.notification.error('Enter a valid cutting rate (greater than 0).');
      return;
    }
    if (this.chargeSheetLengthMm && this.chargeSheetLengthMm > 0 && this.chargeSheetBreadthMm && this.chargeSheetBreadthMm > 0) {
      this.persistChargeInputs(true);
      return;
    }
    this.applyingInlineRate.set(true);
    const params = {
      ...this.costBreakdownQueryParams(),
      cutting_rate: typedRate,
      save_cutting_rate: this.saveInlineCuttingRate ? 'true' : 'false',
    };
    this.api.get<any>(`job-cards/${job.id}/cost-breakdown`, params).subscribe({
      next: (res) => {
        this.applyingInlineRate.set(false);
        this.applyCostBreakdownResponse(res);
      },
      error: (err) => {
        this.applyingInlineRate.set(false);
        this.notification.error(err?.error?.error || 'Failed to apply cutting rate.');
      },
    });
  }

  saveChargeInputs(): void {
    const job = this.jobCard();
    if (!job?.id || !this.canEditChargeInputs()) return;

    const length = this.chargeSheetLengthMm;
    const breadth = this.chargeSheetBreadthMm;
    if (!length || length <= 0 || !breadth || breadth <= 0) {
      this.notification.error('Enter valid cutting length and breadth before saving.');
      return;
    }

    if (this.isBendingRequired() && this.manualBendingCost != null && (Number.isNaN(this.manualBendingCost) || this.manualBendingCost < 0)) {
      this.notification.error('Bending charges must be zero or a positive number.');
      return;
    }
    if (this.manualCuttingCost != null && (Number.isNaN(this.manualCuttingCost) || this.manualCuttingCost < 0)) {
      this.notification.error('Cutting cost must be zero or a positive number.');
      return;
    }

    this.persistChargeInputs(true);
  }

  persistChargeInputs(showSuccess = false): void {
    const job = this.jobCard();
    if (!job?.id) return;

    const length = this.chargeSheetLengthMm;
    const breadth = this.chargeSheetBreadthMm;
    if (!length || length <= 0 || !breadth || breadth <= 0) {
      return;
    }

    this.savingChargeInputs.set(true);
    const typedInlineRate = Number(this.inlineCuttingRate);
    this.api.post<any>(`job-cards/${job.id}/cost-inputs`, {
      part_length_mm: length,
      part_width_mm: breadth,
      bending_cost: this.effectiveBendingCost(),
      cutting_cost: this.manualCuttingCost != null && !Number.isNaN(this.manualCuttingCost)
        ? this.manualCuttingCost
        : undefined,
      cutting_rate: Number.isFinite(typedInlineRate) && typedInlineRate > 0 ? typedInlineRate : undefined,
      save_cutting_rate: Number.isFinite(typedInlineRate) && typedInlineRate > 0 ? this.saveInlineCuttingRate : undefined,
    }).subscribe({
      next: (res) => {
        this.savingChargeInputs.set(false);
        this.applyCostBreakdownResponse(res);
        this.jobCard.update((current) => current ? {
          ...current,
          part_length_mm: res.part_length_mm ?? length,
          part_width_mm: res.part_width_mm ?? breadth,
          bending_cost: res.bending_cost ?? this.effectiveBendingCost(),
          material_weight_kg: res.materialWeight,
          material_cost: res.materialCost,
          cutting_cost: res.cuttingCost,
          punch_cost: res.punchCost,
          total_job_cost: res.totalJobCost,
        } : current);
        this.invoiceSubtotal = resolveInvoiceSubtotal({
          total_job_cost: res.totalJobCost,
          charges_amount: job.charges_amount,
          thickness_mm: job.thickness_mm,
        });

        this.syncChargesFromTotalJobCost(Number(res.totalJobCost) || 0, {
          ...job,
          charge_qty: this.chargeQty,
          job_qty: job.job_qty,
          cutting_qc_actual_qty: job.cutting_qc_actual_qty,
          processes: job.processes,
        });
        if (showSuccess) {
          this.notification.success('Charge inputs saved. Job costs updated.');
        }
      },
      error: (err) => {
        this.savingChargeInputs.set(false);
        this.notification.error(err?.error?.error || 'Failed to save charge inputs.');
      },
    });
  }

  applyCostBreakdownResponse(res: any): void {
    const errors = res?.errors || [];
    this.costBreakdownErrors.set(errors);
    this.costBreakdownWarnings.set(res?.warnings || []);
    this.missingCuttingRate.set(res?.missingCuttingRate || null);
    if (res?.partialProductionReport) {
      this.applyPartialProductionReport(res.partialProductionReport);
    }

    const hasCostValues = [
      res?.materialWeight,
      res?.materialCost,
      res?.cuttingCost,
      res?.punchCost,
      res?.bendingCost,
      res?.totalJobCost,
    ].some((value) => Number(value) > 0);

    if (!hasCostValues && errors.length) {
      this.costBreakdown.set(null);
      this.maybeAlertThicknessMismatch(res);
      return;
    }

    this.costBreakdown.set({
      materialWeight: Number(res.materialWeight) || 0,
      materialCost: Number(res.materialCost) || 0,
      cuttingCost: Number(res.cuttingCost) || 0,
      punchCost: Number(res.punchCost) || 0,
      bendingCost: Number(res.bendingCost) || 0,
      totalJobCost: Number(res.totalJobCost) || 0,
      errors,
      warnings: res.warnings || [],
      formulas: res.formulas || {},
    });
    this.maybeAlertThicknessMismatch(res);
  }

  private maybeAlertThicknessMismatch(res: any): void {
    const jobId = Number(this.jobCard()?.id);
    const jobThickness = Number(res?.jobThicknessMm);
    const reportThickness = Number(res?.reportThicknessMm);
    const mismatch = res?.thicknessMismatch === true
      && Number.isFinite(jobThickness)
      && Number.isFinite(reportThickness);

    if (!mismatch) {
      this.thicknessMismatch.set(null);
      return;
    }

    this.thicknessMismatch.set({ job: jobThickness, report: reportThickness });
    if (!jobId || this.thicknessMismatchAlerted.has(jobId)) {
      return;
    }
    this.thicknessMismatchAlerted.add(jobId);
    this.dialogs.alert({
      title: 'Thickness does not match',
      message: `Production report thickness is ${reportThickness}mm, but this job card is ${jobThickness}mm. Please check the job card and the PDF.`,
      confirmText: 'OK',
      tone: 'warning',
      icon: 'warning',
    });
  }

  canSubmitCharges(): boolean {
    const breakdown = this.costBreakdown();
    if (!breakdown) return false;
    const cutting = this.effectiveCuttingCost();
    const rateErrors = this.customerRateErrors();
    const blockingRateErrors = cutting > 0
      ? rateErrors.filter((err) => /Material Rate/i.test(err))
      : rateErrors;
    if (blockingRateErrors.length > 0) return false;
    if (this.productionReportErrors().length > 0) return false;
    if (!this.chargeSheetLengthMm || this.chargeSheetLengthMm <= 0) return false;
    if (!this.chargeSheetBreadthMm || this.chargeSheetBreadthMm <= 0) return false;
    const autoTotal = (breakdown.materialCost || 0) + cutting;
    return autoTotal > 0 && cutting > 0;
  }

  showProductionReportForm(): boolean {
    if (this.parsingProductionReport()) return false;
    if (this.isEditingProductionReport()) return true;
    if (this.productionReportErrors().length > 0 || Boolean(this.partialProductionReport())) {
      return true;
    }

    const card = this.jobCard();
    if (this.hasProductionReportFile() && !this.hasCompleteParsedReport(card) && !this.costBreakdown()) {
      return true;
    }

    const breakdown = this.costBreakdown();
    return Boolean(
      this.canManageCharges()
      && card?.status === 'Charges'
      && card?.productionReport
      && breakdown
      && (breakdown.punchCost || 0) === 0,
    );
  }

  startEditingProductionReport(): void {
    const card = this.jobCard();
    const report = card?.productionReport;
    if (report) {
      this.reportMetrics = {
        sheet_size: report.sheet_size || report.cutting_size || '',
        cut_length_m: report.cut_length_m != null ? String(report.cut_length_m) : '',
        punch_num: report.punch_num ?? null,
        thickness: resolveCostThicknessLabel(report.thickness, this.jobCard()),
        num_of_sheets: report.num_of_sheets || 1,
      };
    }
    this.isEditingProductionReport.set(true);
  }

  customerRateErrors(): string[] {
    return this.costBreakdownErrors().filter((err) => /Rate Not Configured|Rate Master/i.test(err));
  }

  productionReportErrors(): string[] {
    return this.costBreakdownErrors().filter((err) => !/Rate Not Configured|Rate Master/i.test(err));
  }

  applyPartialProductionReport(partial: any): void {
    if (!partial) return;
    this.partialProductionReport.set(partial);
    this.reportMetrics = {
      sheet_size: partial.sheet_size || this.buildChargeSheetSize() || this.reportMetrics.sheet_size,
      cut_length_m: partial.cut_length_m != null ? String(partial.cut_length_m) : this.reportMetrics.cut_length_m,
      punch_num: partial.punch_num ?? this.reportMetrics.punch_num,
      thickness: resolveCostThicknessLabel(partial.thickness, this.jobCard()),
      num_of_sheets: partial.num_of_sheets != null
        ? Number(partial.num_of_sheets)
        : (this.reportMetrics.num_of_sheets || 1),
    };

    if (partial.cutting_size || partial.sheet_size) {
      const parsed = resolveCuttingSizeDimensions(partial);
      if (parsed.sheetLengthMm > 0) this.chargeSheetLengthMm = parsed.sheetLengthMm;
      if (parsed.sheetWidthMm > 0) this.chargeSheetBreadthMm = parsed.sheetWidthMm;
    }
  }

  buildChargeSheetSize(): string {
    const length = this.chargeSheetLengthMm;
    const breadth = this.chargeSheetBreadthMm;
    if (length && breadth) {
      return `${length} x ${breadth}`;
    }
    return this.reportMetrics.sheet_size.trim();
  }

  saveProductionReportMetrics(): void {
    const job = this.jobCard();
    if (!job?.id) return;

    const cuttingSize = this.buildChargeSheetSize();
    if (!cuttingSize) {
      this.notification.error('Enter cutting length and breadth before saving production report values.');
      return;
    }

    this.savingReportMetrics = true;
    this.api.post<any>(`job-cards/${job.id}/production-report-metrics`, {
      sheet_size: job.productionReport?.sheet_size || cuttingSize,
      cutting_size: cuttingSize,
      cut_length_m: this.reportMetrics.cut_length_m,
      punch_num: this.reportMetrics.punch_num,
      thickness: resolveCostThicknessLabel(this.reportMetrics.thickness, job),
      num_of_sheets: this.reportMetrics.num_of_sheets,
    }).subscribe({
      next: (res) => {
        this.savingReportMetrics = false;
        this.isEditingProductionReport.set(false);
        this.partialProductionReport.set(null);
        this.costBreakdownErrors.set([]);
        if (res?.report) {
          this.jobCard.update((current) => current ? { ...current, productionReport: res.report } : current);
          this.applyParsedReportToChargeInputs(res.report);
        }
        this.notification.success('Production report values saved. Costs recalculated.');
        this.loadCostBreakdown(job.id);
      },
      error: (err) => {
        this.savingReportMetrics = false;
        this.notification.error(err?.error?.error || 'Failed to save production report values.');
      },
    });
  }

  private resolveChargeQuantity(card: any): number | null {
    const processActual = (card?.processes || []).find((p: any) => p.particular === 'Job Qty')?.actual_qty;
    const candidates = [
      card?.charge_qty,
      card?.job_qty,
      card?.cutting_qc_actual_qty,
      processActual,
    ];
    for (const value of candidates) {
      const qty = value == null || value === '' ? NaN : Number(value);
      if (!Number.isNaN(qty) && qty > 0) {
        return qty;
      }
    }
    return null;
  }

  private syncChargesFromTotalJobCost(totalJobCost: number, card: any = this.jobCard()): void {
    const total = Number(totalJobCost) || 0;
    if (total <= 0) return;

    let qty = this.chargeQty != null && this.chargeQty > 0
      ? this.chargeQty
      : this.resolveChargeQuantity(card);

    if (!qty || qty <= 0) {
      qty = 1;
    }

    this.chargeQty = qty;
    if (this.chargeUnitPrice == null || this.chargeUnitPrice <= 0) {
      this.chargeUnitPrice = Math.round((total / qty) * 100) / 100;
    }
  }

  chargesTotal(): number {
    const qty = this.chargeQty;
    const price = this.chargeUnitPrice;
    if (qty == null || price == null || Number.isNaN(qty) || Number.isNaN(price)) return 0;
    return Math.round(qty * price * 100) / 100;
  }

  submitCharges(): void {
    const job = this.jobCard();
    if (!job?.id) return;

    if (!this.canSubmitCharges()) {
      this.notification.error('Enter cutting size, ensure material and cutting costs are calculated, then try again.');
      return;
    }

    if (this.chargeQty == null || Number.isNaN(this.chargeQty) || this.chargeQty <= 0) {
      this.notification.error('Please enter a valid quantity.');
      return;
    }
    if (this.chargeUnitPrice == null || Number.isNaN(this.chargeUnitPrice) || this.chargeUnitPrice <= 0) {
      this.notification.error('Please enter a valid unit price.');
      return;
    }
    if (job.status !== 'Charges') {
      this.notification.error('This job is no longer awaiting charge marking.');
      return;
    }

    this.savingCharges = true;
    this.api.post<any>(`job-cards/${job.id}/mark-charges`, {
      charge_qty: this.chargeQty,
      unit_price: this.chargeUnitPrice,
      bending_cost: this.effectiveBendingCost(),
      cutting_cost: this.effectiveCuttingCost(),
      part_length_mm: this.chargeSheetLengthMm,
      part_width_mm: this.chargeSheetBreadthMm,
      cutting_rate: Number(this.inlineCuttingRate) > 0 ? Number(this.inlineCuttingRate) : undefined,
    }).subscribe({
      next: () => {
        this.savingCharges = false;
        this.notification.success('Charges marked. Job sent to invoicing.');
        const returnTo = this.route.snapshot.queryParamMap.get('returnTo');
        if (returnTo) {
          this.router.navigateByUrl(returnTo);
        } else {
          this.loadJobCard();
        }
      },
      error: (err) => {
        this.savingCharges = false;
        this.notification.error(err?.error?.error || 'Failed to mark charges.');
      },
    });
  }

  canEditJobCard(): boolean {
    const job = this.jobCard();
    if (!job) return false;
    if (!this.auth.hasPermission('jobcards.create') && !this.auth.hasPermission('jobcards.edit')) {
      return false;
    }
    return !job.is_locked && job.status === 'Pending';
  }

  canUploadFiles(): boolean {
    if (this.showLimitedDispatchView()) return false;
    const canEdit = this.auth.hasPermission('jobcards.edit') || this.auth.hasPermission('jobcards.create');
    const isDesigner = this.isAssignedDesigner();
    return canEdit || isDesigner;
  }

  canManageUploadedFiles(): boolean {
    return this.canUploadFiles() || this.canManageCharges();
  }

  get visibleAttachmentOptions() {
    return this.attachmentOptions;
  }

  ensurePendingUploadType(): void {
    const options = this.visibleAttachmentOptions;
    if (!options.some((opt) => opt.value === this.pendingUploadType)) {
      this.pendingUploadType = options[0]?.value || 'PRODUCTION_REPORT';
    }
  }

  canRemoveAttachment(file: JobCardAttachment): boolean {
    const job = this.jobCard();
    if (!job || this.showLimitedDispatchView()) return false;

    const type = String(file.attachment_type || '').toUpperCase();
    const isProductionReport = type === 'PRODUCTION_REPORT' || type === 'NESTING_REPORT';
    const canEdit = this.auth.hasPermission('jobcards.create') || this.auth.hasPermission('jobcards.edit');
    const canManageCharges = this.auth.hasPermission('production.charges.manage');

    if (isProductionReport) {
      return canEdit || canManageCharges;
    }

    return this.canUploadFiles();
  }

  canReleaseToCutting(): boolean {
    const job = this.jobCard();
    if (!job || job.ready_for_cutting || job.status !== 'Pending') return false;
    if (!this.isAssignedDesigner()) return false;
    if (!job.machine_operator_id) return false;
    if (job.bending_required && !job.bending_operator_id) return false;
    return meetsCuttingReleaseRequirements(job.attachments);
  }

  isCuttingProgramFile(file: JobCardAttachment): boolean {
    return hasCuttingProgramFiles([file]);
  }

  hasCuttingProgramFiles = hasCuttingProgramFiles;

  releaseToCutting(): void {
    const job = this.jobCard();
    if (!job?.id || this.releasingToCutting) return;

    this.releasingToCutting = true;
    this.api.put<any>(`job-cards/${job.id}/workflow`, { action: 'release_to_cutting' }).subscribe({
      next: (updated) => {
        this.jobCard.set(updated);
        this.releasingToCutting = false;
        this.notification.success('Job released to cutting operator.');
      },
      error: (err) => {
        this.releasingToCutting = false;
        this.notification.error(err?.error?.error || 'Failed to release job to cutting.');
      },
    });
  }

  onAttachmentSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const job = this.jobCard();
    if (!input.files?.length || !job?.id || this.uploadingAttachment) return;

    const uploadType = this.pendingUploadType;
    const files = Array.from(input.files);
    const valid = files.filter((file) => isFileAllowedForAttachmentType(uploadType, file.name));
    const rejected = files.filter((file) => !isFileAllowedForAttachmentType(uploadType, file.name));

    if (rejected.length) {
      this.notification.error(
        `${getAttachmentTypeLabel(uploadType)} only accepts ${formatAllowedExtensions(uploadType)}. Skipped: ${rejected.map((f) => f.name).join(', ')}`
      );
    }

    if (!valid.length) {
      input.value = '';
      return;
    }

    this.uploadingAttachment = true;
    if (uploadType === 'PRODUCTION_REPORT') {
      this.parsingProductionReport.set(true);
      this.costBreakdownErrors.set([]);
    }

    forkJoin(valid.map((file) => this.jobCardService.uploadAttachment(job.id, uploadType, file))).subscribe({
      next: (results) => {
        const uploaded = results.map((res) => res.attachment);
        this.jobCard.update((current) =>
          current ? { ...current, attachments: [...(current.attachments || []), ...uploaded] } : current,
        );
        this.notification.success(`${valid.length} file(s) uploaded.`);
        input.value = '';
        this.uploadingAttachment = false;

        if (uploadType === 'PRODUCTION_REPORT') {
          this.parseUploadedProductionReport(job.id);
        }
      },
      error: (err) => {
        this.notification.error(err?.error?.error || 'Upload failed.');
        this.parsingProductionReport.set(false);
        input.value = '';
        this.uploadingAttachment = false;
      },
    });
  }

  /** Parse production report after upload, then refresh Job Cost Breakdown. */
  private parseUploadedProductionReport(jobCardId: number): void {
    this.productionReportSyncAttempted.add(Number(jobCardId));
    this.parsingProductionReport.set(true);
    this.api.post<any>(`job-cards/${jobCardId}/sync-production-report`, { force_reparse: true }).subscribe({
      next: (syncRes) => {
        if (syncRes?.error) {
          this.productionReportSyncAttempted.delete(Number(jobCardId));
          this.costBreakdownErrors.set([syncRes.error]);
          this.notification.warning(syncRes.error);
        } else {
          this.costBreakdownErrors.set([]);
          this.notification.success('Production report parsed. Updating job costs...');
        }
        if (syncRes?.partial) {
          this.applyPartialProductionReport(syncRes.partial);
        }
        if (syncRes?.report) {
          this.applyParsedReportToChargeInputs(syncRes.report);
        }
        this.api.get<any>(`job-cards/${jobCardId}`).subscribe({
          next: (res) => {
            this.jobCard.set(res);
        this.isProductionReportExpanded.set(false);
            if (res.productionReport) {
              this.applyParsedReportToChargeInputs(res.productionReport);
            }
            this.fetchCostBreakdown(jobCardId);
          },
          error: () => this.fetchCostBreakdown(jobCardId),
        });
      },
      error: (err) => {
        this.productionReportSyncAttempted.delete(Number(jobCardId));
        const message = err?.error?.error || 'Could not read production report file.';
        this.costBreakdownErrors.set([message]);
        if (err?.error?.partial) {
          this.applyPartialProductionReport(err.error.partial);
        }
        this.notification.error(message);
        this.fetchCostBreakdown(jobCardId);
      },
    });
  }

  applyParsedReportToChargeInputs(report: {
    sheet_size?: string | null;
    cutting_size?: string | null;
    cut_length_m?: number | string | null;
    punch_num?: number | null;
    thickness?: string | null;
    num_of_sheets?: number | null;
  }): void {
    if (!report) return;

    const parsed = resolveCuttingSizeDimensions(report);
    if (parsed.sheetLengthMm > 0) {
      this.chargeSheetLengthMm = parsed.sheetLengthMm;
    }
    if (parsed.sheetWidthMm > 0) {
      this.chargeSheetBreadthMm = parsed.sheetWidthMm;
    }

    this.reportMetrics = {
      sheet_size: report.cutting_size || report.sheet_size || this.reportMetrics.sheet_size,
      cut_length_m: report.cut_length_m != null ? String(report.cut_length_m) : this.reportMetrics.cut_length_m,
      punch_num: report.punch_num != null ? Number(report.punch_num) : this.reportMetrics.punch_num,
      thickness: resolveCostThicknessLabel(report.thickness, this.jobCard()),
      num_of_sheets: report.num_of_sheets != null
        ? Number(report.num_of_sheets)
        : (this.reportMetrics.num_of_sheets || 1),
    };
  }

  confirmRemoveAttachment(attachment: JobCardAttachment): void {
    const label = this.attachmentTypeLabel(attachment);
    const fileName = attachment.filename || 'this file';

    this.dialogs.confirm({
      title: 'Remove file?',
      message: `Are you sure you want to delete ${label} "${fileName}"? This action cannot be undone.`,
      confirmText: 'Delete',
      cancelText: 'Cancel',
      tone: 'danger',
      icon: 'delete',
    }).subscribe((confirmed) => {
      if (confirmed) {
        this.removeAttachment(attachment);
      }
    });
  }

  removeAttachment(attachment: JobCardAttachment): void {
    const job = this.jobCard();
    if (!job?.id) return;

    this.jobCardService.deleteAttachment(job.id, attachment.id).subscribe({
      next: () => {
        const type = String(attachment.attachment_type || '').toUpperCase();
        if (type === 'PRODUCTION_REPORT' || type === 'NESTING_REPORT') {
          // Remove file from local state immediately so charge/cost panels hide.
          this.jobCard.update((current) => {
            if (!current) return current;
            return {
              ...current,
              attachments: (current.attachments || []).filter((item: JobCardAttachment) => item.id !== attachment.id),
              productionReport: null,
              part_length_mm: null,
              part_width_mm: null,
              bending_cost: null,
              material_weight_kg: null,
              material_cost: null,
              cutting_cost: null,
              punch_cost: null,
              total_job_cost: null,
            };
          });
          this.clearProductionReportUiState();
          this.notification.success('Production report removed. Charge inputs and job costs cleared.');
          return;
        }

        this.loadJobCard();
        this.notification.success('Attachment removed.');
      },
      error: (err) => this.notification.error(err?.error?.error || 'Failed to remove attachment.'),
    });
  }

  getAcceptForType(type: JobCardAttachmentType): string {
    return this.attachmentOptions.find((o) => o.value === type)?.accept || '*/*';
  }

  canViewInvoices(): boolean {
    return this.auth.hasPermission('production.invoicing.view') || this.auth.hasPermission('production.dispatch.view') || this.auth.hasPermission('jobcards.view_all');
  }

  canViewQcReport(qc: any): boolean {
    if (qc.inspection_type === 'Bending') {
      return this.auth.hasPermission('production.bending_qc.view') || this.auth.hasPermission('jobcards.view_all');
    }
    return this.auth.hasPermission('production.cutting_qc.view') || this.auth.hasPermission('jobcards.view_all');
  }

  openCuttingQualityReport() {
    const job = this.jobCard();
    if (!job) return;
    this.dialog.open(CuttingQualityCheckReportComponent, {
      width: '900px',
      maxWidth: '95vw',
      panelClass: 'qc-report-modal',
      data: { jobCardId: job.id }
    });
  }

  hasCuttingQualityCheckReport(): boolean {
    return Boolean(this.jobCard()?.cutting_qc_quality_check_at);
  }

  hasBendingQualityCheckReport(): boolean {
    return Boolean(this.jobCard()?.bending_qc_quality_check_at);
  }

  hasQcReports(): boolean {
    return this.hasCuttingQualityCheckReport()
      || this.hasBendingQualityCheckReport()
      || this.qcInspections().length > 0;
  }

  canViewCuttingQualityCheckReport(): boolean {
    return this.auth.hasPermission('production.cutting_qc.view')
      || this.auth.hasPermission('production.cutting_qc.manage')
      || this.auth.hasPermission('jobcards.view_all');
  }

  canViewBendingQualityCheckReport(): boolean {
    return this.auth.hasPermission('production.bending_qc.view')
      || this.auth.hasPermission('production.bending_qc.manage')
      || this.auth.hasPermission('jobcards.view_all');
  }

  qcInspectionLabel(qc: { inspection_type?: string; type?: string }): string {
    const type = qc.inspection_type || qc.type;
    if (type === 'Bending') return 'Bending Inspection Report';
    if (type === 'Cutting') return 'Cutting Inspection Report';
    return `${type || 'QC'} Report`;
  }

  loadDesigners(): void {
    if (!this.canAssignDesigner()) {
      return;
    }

    this.api.get<{ operators: any[] }>('job-cards/assignable-operators', { type: 'designer' }).subscribe({
      next: (res) => this.designers.set(res.operators || []),
      error: () => this.notification.error('Failed to load designers.'),
    });
  }

  loadMachines(): void {
    this.api.get<any>('machines', { limit: 100 }).subscribe({
      next: (res) => this.machines.set(extractListItems(res)),
      error: (err) => console.error(err),
    });
  }

  getMachineName(card: any): string {
    if (card?.machine?.name) {
      return `${card.machine.name}${card.machine.capacity ? ' (' + card.machine.capacity + ')' : ''}`;
    }
    const id = card?.machine_no;
    if (!id) return 'N/A';
    const m = this.machines().find((x) => String(x.id) === String(id) || x.name === String(id));
    return m ? `${m.name}${m.capacity ? ' (' + m.capacity + ')' : ''}` : `M/C No. ${id}`;
  }

  loadOperatorOptions(): void {
    if (!this.canAssignOperators()) {
      return;
    }

    this.api.get<{ operators: any[] }>('job-cards/assignable-operators', { type: 'machine' }).subscribe({
      next: (res) => this.machineOperators.set(res.operators || []),
      error: () => this.notification.error('Failed to load cutting operators.'),
    });

    this.api.get<{ operators: any[] }>('job-cards/assignable-operators', { type: 'bending' }).subscribe({
      next: (res) => this.bendingOperators.set(res.operators || []),
      error: () => this.notification.error('Failed to load bending operators.'),
    });
  }

  loadJobCard() {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) return;

    this.api.get<any>(`job-cards/${id}`).subscribe({
      next: res => {
        this.jobCard.set(res);
        this.chargeQty = this.resolveChargeQuantity(res);
        const chargesAmount = res.charges_amount != null ? Number(res.charges_amount) : NaN;
        let unitPrice = res.unit_price != null ? Number(res.unit_price) : NaN;
        // Prefer saved JC amount (without GST): derive unit price so invoice amount shows correctly.
        if (
          (!Number.isFinite(unitPrice) || unitPrice <= 0)
          && Number.isFinite(chargesAmount)
          && chargesAmount > 0
          && this.chargeQty != null
          && this.chargeQty > 0
        ) {
          unitPrice = Math.round((chargesAmount / this.chargeQty) * 100) / 100;
        }
        this.chargeUnitPrice = Number.isFinite(unitPrice) && unitPrice > 0 ? unitPrice : null;
        this.invoiceQty = this.chargeQty;
        this.invoiceUnitPrice = this.chargeUnitPrice;
        this.initChargeInputs(res);
        this.applyStoredCostBreakdown(res);
        if (res.status === 'Charges' && !jobHasPurchaseOrder(res)) {
          const storedTotal = Number(res.total_job_cost) || Number(res.charges_amount) || 0;
          if (storedTotal > 0) {
            this.syncChargesFromTotalJobCost(storedTotal, res);
          }
        }
        if (this.hasProductionReportFile() && !jobHasPurchaseOrder(res)) {
          this.loadCostBreakdown(Number(id));
        } else {
          this.clearProductionReportUiState();
        }
        this.ensurePendingUploadType();
        this.invoiceSubtotal = resolveInvoiceSubtotal(res);
        // Keep invoice amount aligned with JC amount without GST when that was entered on create.
        if (jobHasPurchaseOrder(res) && Number.isFinite(chargesAmount) && chargesAmount > 0) {
          if (this.invoiceLineTotal() <= 0 && this.invoiceQty != null && this.invoiceQty > 0) {
            this.invoiceUnitPrice = Math.round((chargesAmount / this.invoiceQty) * 100) / 100;
          }
        }
        this.assignMachineOperatorId = res.machine_operator_id || '';
        this.assignBendingOperatorId = res.bending_operator_id || '';
        this.assignDesignerId = res.programmer_user_id || '';
        this.loadOperatorOptions();
        this.loadQcInspections(Number(id));
        this.loadInvoices(Number(id));
        this.api.get<any>(`job-cards/${id}/stop-logs`).subscribe({
          next: (logs) => this.stopLogs.set(logs),
          error: (err) => console.error('Failed to load stop logs', err),
        });
        this.api.get<{ logs?: any[]; summary?: any }>(`job-cards/${id}/stage-logs`).subscribe({
          next: (res) => {
            this.stageLogs.set(res?.logs || []);
            this.stageLogSummary.set(res?.summary || null);
          },
          error: (err) => console.error('Failed to load process history', err),
        });
      },
      error: () => this.notification.error('Failed to load Job Card details.')
    });
  }

  loadCostBreakdown(jobCardId: number, options: { forceReparse?: boolean } = {}): void {
    if (!this.canViewCharges()) {
      return;
    }

    const forceReparse = options.forceReparse === true;
    const shouldParse = forceReparse || this.needsProductionReportParse(this.jobCard());

    // Opening a job that already has saved CutLength/PunchNum: use stored data, do not re-OCR.
    if (!shouldParse) {
      if (!this.costBreakdown()) {
        this.parsingProductionReport.set(true);
      }
      this.fetchCostBreakdown(jobCardId);
      return;
    }

    this.productionReportSyncAttempted.add(Number(jobCardId));
    this.parsingProductionReport.set(true);
    this.api.post<any>(`job-cards/${jobCardId}/sync-production-report`, { force_reparse: forceReparse }).subscribe({
      next: (syncRes) => {
        if (syncRes?.error) {
          this.productionReportSyncAttempted.delete(Number(jobCardId));
          this.costBreakdownErrors.set([syncRes.error]);
        } else {
          this.costBreakdownErrors.set([]);
        }
        if (syncRes?.partial) {
          this.applyPartialProductionReport(syncRes.partial);
        }
        if (syncRes?.report) {
          this.applyParsedReportToChargeInputs(syncRes.report);
        }
        this.api.get<any>(`job-cards/${jobCardId}`).subscribe({
          next: (res) => {
            this.jobCard.set(res);
            this.initChargeInputs(res);
            if (res.productionReport) {
              this.applyParsedReportToChargeInputs(res.productionReport);
            }
            this.fetchCostBreakdown(jobCardId);
          },
          error: () => this.fetchCostBreakdown(jobCardId),
        });
      },
      error: (err) => {
        this.productionReportSyncAttempted.delete(Number(jobCardId));
        this.costBreakdownErrors.set([err?.error?.error || 'Could not read production report file.']);
        if (err?.error?.partial) {
          this.applyPartialProductionReport(err.error.partial);
        }
        this.fetchCostBreakdown(jobCardId);
      },
    });
  }

  private fetchCostBreakdown(jobCardId: number): void {
    if (!this.hasProductionReportFile()) {
      this.parsingProductionReport.set(false);
      this.clearProductionReportUiState();
      return;
    }

    this.api.get<any>(`job-cards/${jobCardId}/cost-breakdown`, this.costBreakdownQueryParams()).subscribe({
      next: (res) => {
        this.parsingProductionReport.set(false);
        // Backend may return empty costs when report file is missing — keep panels hidden.
        if (!this.hasProductionReportFile()) {
          this.clearProductionReportUiState();
          return;
        }
        this.applyCostBreakdownResponse(res);

        const card = this.jobCard();
        const autoTotal = Number(res.totalJobCost) || (
          (Number(res.materialCost) || 0)
          + (Number(res.cuttingCost) || 0)
          + (Number(res.punchCost) || 0)
          + (Number(res.bendingCost) || 0)
        );
        if (card?.status === 'Charges' && autoTotal > 0 && !jobHasPurchaseOrder(card)) {
          this.syncChargesFromTotalJobCost(autoTotal, card);
        }
      },
      error: (err) => {
        this.parsingProductionReport.set(false);
        const message = err?.error?.error || 'Could not calculate job costs from the production report.';
        if (this.costBreakdownErrors().length === 0) {
          this.costBreakdownErrors.set([message]);
        }
        if (err?.error?.partial || err?.error?.partialProductionReport) {
          this.applyPartialProductionReport(err.error.partial || err.error.partialProductionReport);
        }
        const card = this.jobCard();
        if (card) {
          this.applyStoredCostBreakdown(card);
        }
      },
    });
  }

  loadQcInspections(jobCardId: number) {
    this.api.get<any[]>(`job-cards/${jobCardId}/qc-inspections`).subscribe({
      next: (inspections) => {
        this.qcInspections.set(inspections);
      },
      error: (err) => {
        console.error('Failed to load QC inspections', err);
      }
    });
  }

  loadInvoices(jobCardId: number) {
    if (!this.canViewInvoices()) return;
    this.api.get<{ invoices: any[] }>(`invoices`, { job_card_id: jobCardId }).subscribe({
      next: (res) => {
        this.invoices.set(res.invoices || []);
      },
      error: (err) => {
        console.error('Failed to load invoices', err);
      }
    });
  }

  viewInvoice(invoice: any) {
    if (this.isChallan(invoice)) {
      this.router.navigate(['/print-challan', this.jobCard()?.id], {
        queryParams: { invoice: invoice.invoice_number }
      });
      return;
    }

    const jobCardId = this.jobCard()?.id;
    const returnTo = jobCardId ? `/job-cards/${jobCardId}` : null;

    if (invoice?.id && !invoice.customer) {
      this.api.get<any>(`invoices/${invoice.id}`).subscribe({
        next: (full) => {
          this.router.navigate(['/invoices', full.id], {
            queryParams: returnTo ? { returnTo } : {}
          });
        },
        error: () => this.notification.error('Failed to load invoice.'),
      });
      return;
    }

    this.router.navigate(['/invoices', invoice.id], {
      queryParams: returnTo ? { returnTo } : {}
    });
  }

  closeInvoiceView() {
    this.showInvoiceView.set(false);
    this.selectedInvoice.set(null);
  }

  printSelectedDocument(): void {
    const invoice = this.selectedInvoice();
    if (this.isChallan(invoice)) {
      this.router.navigate(['/print-challan', this.jobCard()?.id], {
        queryParams: { invoice: invoice?.invoice_number }
      });
      return;
    }
    this.printTarget.set('invoice');
    setTimeout(() => window.print(), 150);
  }

  printDocument(invoice?: any): void {
    if (invoice) {
      if (this.isChallan(invoice)) {
        this.router.navigate(['/print-challan', this.jobCard()?.id], {
          queryParams: { invoice: invoice.invoice_number }
        });
        return;
      }
      this.selectedInvoice.set(invoice);
      this.printTarget.set('invoice');
      setTimeout(() => window.print(), 150);
      return;
    }
    this.printTarget.set('job-card');
    setTimeout(() => window.print(), 150);
  }

  isChallan(invoice: { invoice_type?: string } | null | undefined): boolean {
    return invoice?.invoice_type === 'Delivery Challan';
  }

  documentLabel(invoice: { invoice_type?: string } | null | undefined): string {
    return this.isChallan(invoice) ? 'Challan' : 'Invoice';
  }

  billingLabel(status?: string | null): string {
    return billingStatusLabel(status);
  }

  showTaxInvoiceFallback(): boolean {
    const taxInvoice = this.jobCard()?.taxInvoice;
    if (!taxInvoice?.id) return false;
    return !this.sortedInvoices().some((invoice) => invoice.id === taxInvoice.id);
  }

  generateInvoice() {
    const isPoJob = this.jobHasPo();

    if (isPoJob) {
      if (this.invoiceQty == null || Number.isNaN(Number(this.invoiceQty)) || Number(this.invoiceQty) <= 0) {
        this.notification.error('Please enter a valid quantity.');
        return;
      }
      // Fill unit price from saved JC amount (without GST) when missing.
      if (this.invoiceUnitPrice == null || Number.isNaN(Number(this.invoiceUnitPrice)) || Number(this.invoiceUnitPrice) <= 0) {
        const saved = this.jobCard()?.charges_amount != null ? Number(this.jobCard()?.charges_amount) : NaN;
        if (Number.isFinite(saved) && saved > 0) {
          this.invoiceUnitPrice = Math.round((saved / Number(this.invoiceQty)) * 100) / 100;
        }
      }
      if (this.invoiceUnitPrice == null || Number.isNaN(Number(this.invoiceUnitPrice)) || Number(this.invoiceUnitPrice) <= 0) {
        this.notification.error('Please enter a valid unit price.');
        return;
      }
    }

    const subtotal = isPoJob ? this.invoiceLineTotal() : this.invoiceSubtotal;

    if (subtotal <= 0) {
      this.notification.error('Invoice subtotal must be greater than zero.');
      return;
    }

    const payload: Record<string, unknown> = {
      job_card_id: this.jobCard().id,
      customer_id: this.jobCard().customer_id,
      invoice_type: this.invoiceType,
      subtotal,
    };
    if (isPoJob) {
      payload['quantity'] = Number(this.invoiceQty);
      payload['unit_price'] = Number(this.invoiceUnitPrice);
    }

    this.api.post<any>('invoices', payload).subscribe({
      next: () => {
        this.notification.success('Invoice issued successfully!');
        this.loadJobCard();
      },
      error: (err) => this.notification.error(err?.error?.error || 'Invoice generation failed.')
    });
  }

  saveDesignerAssignment() {
    const job = this.jobCard();
    if (!job?.id) return;

    if (!this.assignDesignerId) {
      this.notification.error('Please select a designer.');
      return;
    }

    this.api.put<any>(`job-cards/${job.id}/assign`, {
      programmer_user_id: Number(this.assignDesignerId),
    }).subscribe({
      next: () => {
        this.notification.success('Designer assigned successfully.');
        this.loadJobCard();
      },
      error: (err) => this.notification.error(err?.error?.error || 'Failed to assign designer.'),
    });
  }

  saveAssignment() {
    const job = this.jobCard();
    if (!job?.id) return;

    if (!this.assignMachineOperatorId) {
      this.notification.error('Please select a machine operator.');
      return;
    }

    const payload: { machine_operator_id: number; bending_operator_id?: number | null } = {
      machine_operator_id: Number(this.assignMachineOperatorId),
    };

    if (job.bending_required && this.assignBendingOperatorId) {
      payload.bending_operator_id = Number(this.assignBendingOperatorId);
    }

    this.api.put<any>(`job-cards/${job.id}/assign`, payload).subscribe({
      next: () => {
        this.notification.success('Operators assigned successfully.');
        this.loadJobCard();
      },
      error: (err) => this.notification.error(err?.error?.error || 'Failed to assign operators.'),
    });
  }

  goBack() {
    const returnTo = this.route.snapshot.queryParamMap.get('returnTo');
    if (returnTo) {
      this.router.navigateByUrl(returnTo);
    } else {
      this.location.back();
    }
  }

  displayDate(value?: string | null): string {
    if (!value) return '';
    return value;
  }

  hasUploadedFiles(card: { attachments?: JobCardAttachment[]; drawing?: { filename?: string } | null }): boolean {
    return Boolean(card.drawing?.filename || card.attachments?.length);
  }

  isImage(filename?: string): boolean {
    if (!filename) return false;
    const lower = filename.toLowerCase();
    return lower.endsWith('.jpg') || lower.endsWith('.jpeg') || lower.endsWith('.png') || lower.endsWith('.gif') || lower.endsWith('.webp');
  }

  attachmentTypeLabel(file: JobCardAttachment): string {
    return getAttachmentTypeLabel(file.attachment_type);
  }

  formatFileSize(bytes?: number): string {
    if (!bytes) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  fileUrl(filePath: string): string {
    return resolveFileUrl(filePath);
  }
}
