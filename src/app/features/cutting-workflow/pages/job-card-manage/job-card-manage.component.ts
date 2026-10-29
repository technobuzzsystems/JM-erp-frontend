import { Component, OnInit, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../../../../core/services/api.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { JobCardPrintComponent } from '../../../job-card/components/job-card-print/job-card-print.component';
import { CustomerNamePipe } from '../../../../core/pipes/customer-name.pipe';
import { ATTACHMENT_TYPE_OPTIONS, JobCardAttachment, cuttingOperatorName, getAttachmentTypeLabel, machineDisplayName } from '../../../job-card/models/job-card.model';
import { resolveFileUrl } from '../../../../core/utils/file-url.util';

@Component({
  selector: 'app-job-card-manage',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, JobCardPrintComponent, CustomerNamePipe],
  styles: [`
    .print-only { display: none; }
    @media print {
      .no-print { display: none !important; }
      .print-only { display: block !important; }
    }
  `],
  template: `
    <div class="max-w-7xl mx-auto space-y-6 animate-fade-in pb-12">
      <!-- Header -->
      <div class="flex flex-col md:flex-row md:items-center justify-between no-print gap-4 pb-2 border-b border-gray-100">
        <div>
          <button type="button" (click)="goBack()" class="text-[13px] font-semibold text-gray-400 hover:text-emerald-600 flex items-center gap-1 mb-1 transition-colors">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 19l-7-7m0 0l7-7m-7 7h18"></path></svg>
            Back to jobs
          </button>
          <h2 class="text-2xl font-extrabold text-gray-900 flex items-center gap-3">
            <span>Manage Job:</span>
            <span class="text-emerald-600">{{ jobCard()?.job_number }}</span>
            <span *ngIf="jobCard()?.id" class="px-2.5 py-0.5 rounded-full bg-gray-100 text-[11px] text-gray-500 font-bold tracking-wider uppercase">ID: {{ jobCard()?.id }}</span>
          </h2>
        </div>
        <div class="flex flex-wrap gap-3">
          <a *ngIf="hasProductionReport()"
             [routerLink]="['/production-report', jobCard()?.id]"
             class="h-10 px-4 rounded-xl text-[13px] border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 hover:text-emerald-600 hover:border-emerald-200 font-semibold flex items-center gap-2 transition-all shadow-sm">
             <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path></svg>
            View Nesting Report
          </a>
          <button type="button" (click)="printDocument()"
                  class="h-10 px-5 rounded-xl text-[13px] bg-gray-900 hover:bg-gray-800 text-white font-bold flex items-center gap-2 transition-all shadow-sm">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"></path></svg>
            Print Job Card
          </button>
        </div>
      </div>

      <div *ngIf="jobCard() as card" class="grid grid-cols-1 lg:grid-cols-12 gap-8 no-print mt-6">
        <!-- Main Content Area -->
        <div class="lg:col-span-8 space-y-8">
          
          <!-- Checklist Card -->
          <div class="bg-white rounded-[24px] border border-gray-100 shadow-[0_4px_20px_rgb(0,0,0,0.03)] overflow-hidden">
            <div class="px-6 py-5 border-b border-gray-50 flex items-center justify-between bg-white">
              <h3 class="font-bold text-[15px] text-gray-900 flex items-center gap-2.5">
                <div class="w-8 h-8 rounded-full bg-amber-50 text-amber-500 flex items-center justify-center">
                  <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"></path></svg>
                </div>
                Shopfloor Checklist Progress
              </h3>
              <span class="px-3 py-1 rounded-full bg-amber-50 text-amber-600 text-[11px] font-bold uppercase tracking-wider">Update Required</span>
            </div>

            <div class="p-6">
              <div class="overflow-hidden rounded-xl border border-gray-100 mb-6">
                <table class="w-full text-left border-collapse">
                  <thead>
                    <tr class="bg-gray-50/80">
                      <th class="py-3.5 px-4 text-[11px] font-bold text-gray-500 uppercase tracking-wider">Process</th>
                      <th class="py-3.5 px-4 text-[11px] font-bold text-gray-500 uppercase tracking-wider text-center w-28">Required</th>
                      <th class="py-3.5 px-4 text-[11px] font-bold text-gray-500 uppercase tracking-wider text-center w-28">Actual</th>
                      <th class="py-3.5 px-4 text-[11px] font-bold text-gray-500 uppercase tracking-wider w-1/3">Remarks</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-gray-100">
                    <tr *ngFor="let proc of processes()" class="group hover:bg-gray-50/50 transition-colors">
                      <td class="py-3.5 px-4 font-semibold text-gray-900 text-[13px]">{{ proc.particular }}</td>
                      <td class="py-3.5 px-4 text-center font-bold text-gray-400 text-[13px]">{{ proc.required_qty }}</td>
                      <td class="py-3.5 px-4">
                        <input type="number"
                               [(ngModel)]="proc.actual_qty"
                               class="w-full h-9 rounded-lg bg-white border border-gray-200 px-2 text-center text-[13px] font-bold text-gray-900 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all shadow-sm">
                      </td>
                      <td class="py-3.5 px-4">
                        <input type="text"
                               [(ngModel)]="proc.remark"
                               class="w-full h-9 rounded-lg bg-gray-50 border border-transparent px-3 text-[13px] text-gray-900 placeholder:text-gray-400 focus:bg-white focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all hover:bg-gray-100"
                               placeholder="Add a remark...">
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl bg-gray-50 border border-gray-100">
                <div class="flex items-center gap-3">
                  <label class="text-[12px] font-semibold text-gray-500 uppercase tracking-wider">Transition Stage</label>
                  <div class="relative">
                    <select [(ngModel)]="workbenchStatus"
                            class="appearance-none pl-4 pr-10 py-2.5 rounded-xl bg-white border border-gray-200 text-[13px] font-bold text-gray-900 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 shadow-sm cursor-pointer min-w-[140px]">
                      <option value="Pending">Pending</option>
                      <option value="Cutting">Cutting</option>
                      <option value="Cutting QC">Cutting QC</option>
                      <option value="Bending">Bending</option>
                      <option value="Bending QC">Bending QC</option>
                      <option value="Invoicing">Invoicing</option>
                      <option value="Dispatch">Dispatch</option>
                      <option value="Completed">Completed</option>
                    </select>
                    <svg class="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"></path></svg>
                  </div>
                </div>
                <button type="button"
                        [disabled]="saving()"
                        (click)="saveProgress()"
                        class="h-10 px-6 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[13px] rounded-xl shadow-[0_2px_10px_rgba(16,185,129,0.3)] hover:shadow-[0_4px_15px_rgba(16,185,129,0.4)] transition-all disabled:opacity-50 flex items-center justify-center min-w-[140px]">
                  <span *ngIf="!saving()">Save Progress</span>
                  <div *ngIf="saving()" class="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                </button>
              </div>
            </div>
          </div>

          <!-- Nesting Report Form -->
          <div class="bg-white rounded-[24px] border border-gray-100 shadow-[0_4px_20px_rgb(0,0,0,0.03)] overflow-hidden">
            <div class="px-6 py-5 border-b border-gray-50 flex items-center gap-2.5 bg-white">
              <div class="w-8 h-8 rounded-full bg-blue-50 text-blue-500 flex items-center justify-center">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path></svg>
              </div>
              <h3 class="font-bold text-[15px] text-gray-900">Register CNC Nesting Production Report</h3>
            </div>

            <form (ngSubmit)="submitNestingReport()" class="p-6 space-y-6">
              
              <div class="space-y-4">
                <h4 class="text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-2 px-1">Sheet Specifications</h4>
                <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                  <div class="space-y-1.5">
                    <label class="block text-[12px] font-semibold text-gray-600 px-1">Sheet Size (W x H)</label>
                    <input type="text" [(ngModel)]="nestSheetSize" name="nestSheetSize" required
                           (ngModelChange)="checkStockAvailability()"
                           class="w-full h-10 px-3 rounded-xl bg-gray-50 border border-gray-200 outline-none focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 text-[13px] font-medium transition-all"
                           placeholder="e.g. 2000 x 1000">
                  </div>
                  <div class="space-y-1.5">
                    <label class="block text-[12px] font-semibold text-gray-600 px-1">Cutting Size</label>
                    <input type="text" [(ngModel)]="nestCuttingSize" name="nestCuttingSize"
                           class="w-full h-10 px-3 rounded-xl bg-gray-50 border border-gray-200 outline-none focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 text-[13px] font-medium transition-all"
                           placeholder="e.g. 102 x 121">
                  </div>
                  <div class="space-y-1.5">
                    <label class="block text-[12px] font-semibold text-gray-600 px-1">Sheet Count</label>
                    <input type="number" [(ngModel)]="nestNumSheets" name="nestNumSheets" required
                           (ngModelChange)="checkStockAvailability()"
                           class="w-full h-10 px-3 rounded-xl bg-gray-50 border border-gray-200 outline-none focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 text-[13px] font-medium transition-all">
                  </div>
                  <div class="space-y-1.5">
                    <label class="block text-[12px] font-semibold text-gray-600 px-1">Plate Name/Num</label>
                    <input type="text" [(ngModel)]="nestPlateNum" name="nestPlateNum"
                           class="w-full h-10 px-3 rounded-xl bg-gray-50 border border-gray-200 outline-none focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 text-[13px] font-medium transition-all"
                           placeholder="e.g. Base Bracket Nest">
                  </div>
                </div>
                <div *ngIf="stockAvailability() as stock"
                     class="rounded-xl px-4 py-3 text-[12px] border"
                     [class.bg-emerald-50]="stock.available >= nestNumSheets"
                     [class.border-emerald-200]="stock.available >= nestNumSheets"
                     [class.text-emerald-800]="stock.available >= nestNumSheets"
                     [class.bg-rose-50]="stock.available < nestNumSheets"
                     [class.border-rose-200]="stock.available < nestNumSheets"
                     [class.text-rose-800]="stock.available < nestNumSheets">
                  <span class="font-semibold">Sheet stock:</span>
                  {{ stock.material_name }} {{ stock.thickness_mm }}mm · {{ stock.sheet_size || 'any size' }} —
                  <span class="font-bold">{{ stock.available }} available</span>
                  <span *ngIf="nestNumSheets"> (this job needs {{ nestNumSheets }})</span>
                  <span *ngIf="stock.available < nestNumSheets"> — insufficient stock. Add via Sheet Inventory before the cutting operator starts.</span>
                  <span *ngIf="stock.available >= nestNumSheets"> — stock will be deducted when cutting starts.</span>
                </div>
              </div>

              <div class="space-y-4">
                <h4 class="text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-2 px-1">Production Metrics</h4>
                <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                  <div class="space-y-1.5">
                    <label class="block text-[12px] font-semibold text-gray-600 px-1">Utilization Rate (%)</label>
                    <input type="number" step="0.1" [(ngModel)]="nestUtilRate" name="nestUtilRate" required
                           class="w-full h-10 px-3 rounded-xl bg-gray-50 border border-gray-200 outline-none focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 text-[13px] font-medium transition-all">
                  </div>
                  <div class="space-y-1.5">
                    <label class="block text-[12px] font-semibold text-gray-600 px-1">Scrap Rate (%)</label>
                    <input type="number" step="0.1" [(ngModel)]="nestScrapRate" name="nestScrapRate"
                           class="w-full h-10 px-3 rounded-xl bg-gray-50 border border-gray-200 outline-none focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 text-[13px] font-medium transition-all">
                  </div>
                  <div class="space-y-1.5">
                    <label class="block text-[12px] font-semibold text-gray-600 px-1">Cut Length (m)</label>
                    <input type="number" step="0.001" [(ngModel)]="nestCutLength" name="nestCutLength" required
                           class="w-full h-10 px-3 rounded-xl bg-gray-50 border border-gray-200 outline-none focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 text-[13px] font-medium transition-all">
                  </div>
                  <div class="space-y-1.5">
                    <label class="block text-[12px] font-semibold text-gray-600 px-1">Punch Count</label>
                    <input type="number" [(ngModel)]="nestPunchNum" name="nestPunchNum" required
                           class="w-full h-10 px-3 rounded-xl bg-gray-50 border border-gray-200 outline-none focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 text-[13px] font-medium transition-all">
                  </div>
                </div>
              </div>

              <div class="space-y-4">
                <h4 class="text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-2 px-1">Costing Estimates</h4>
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div class="space-y-1.5">
                    <label class="block text-[12px] font-semibold text-gray-600 px-1">Sheet Price (₹/m²)</label>
                    <div class="relative">
                      <span class="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-[13px]">₹</span>
                      <input type="number" step="0.001" [(ngModel)]="nestSheetPrice" name="nestSheetPrice"
                             class="w-full h-10 pl-7 pr-3 rounded-xl bg-gray-50 border border-gray-200 outline-none focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 text-[13px] font-medium transition-all">
                    </div>
                  </div>
                  <div class="space-y-1.5">
                    <label class="block text-[12px] font-semibold text-gray-600 px-1">Cutting Price (₹/m)</label>
                    <div class="relative">
                      <span class="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-[13px]">₹</span>
                      <input type="number" step="0.001" [(ngModel)]="nestCuttingPrice" name="nestCuttingPrice"
                             class="w-full h-10 pl-7 pr-3 rounded-xl bg-gray-50 border border-gray-200 outline-none focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 text-[13px] font-medium transition-all">
                    </div>
                  </div>
                  <div class="space-y-1.5">
                    <label class="block text-[12px] font-semibold text-gray-600 px-1">Punch Price (₹/punch)</label>
                    <div class="relative">
                      <span class="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-[13px]">₹</span>
                      <input type="number" step="0.001" [(ngModel)]="nestPunchPrice" name="nestPunchPrice"
                             class="w-full h-10 pl-7 pr-3 rounded-xl bg-gray-50 border border-gray-200 outline-none focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 text-[13px] font-medium transition-all">
                    </div>
                  </div>
                </div>
              </div>

              <div class="pt-4 mt-6 border-t border-gray-100">
                <button type="submit"
                        [disabled]="submittingReport()"
                        class="w-full h-12 bg-gray-900 hover:bg-gray-800 font-bold rounded-xl text-white shadow-sm hover:shadow-md transition-all disabled:opacity-50 flex items-center justify-center gap-2">
                  <span *ngIf="!submittingReport()">Publish Production Nesting Report</span>
                  <div *ngIf="submittingReport()" class="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                </button>
              </div>
            </form>
          </div>
        </div>

        <!-- Right Sidebar Area -->
        <div class="lg:col-span-4 space-y-6">
          
          <!-- Specifications Card -->
          <div class="bg-white rounded-[24px] border border-gray-100 shadow-[0_4px_20px_rgb(0,0,0,0.03)] overflow-hidden">
            <div class="px-6 py-5 border-b border-gray-50 flex items-center gap-2.5 bg-white">
              <div class="w-8 h-8 rounded-full bg-purple-50 text-purple-500 flex items-center justify-center">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
              </div>
              <h3 class="font-bold text-[15px] text-gray-900">Job Specifications</h3>
            </div>
            
            <div class="p-2">
              <div class="divide-y divide-gray-50">
                <div class="px-4 py-3 flex justify-between items-center group hover:bg-gray-50/50 rounded-lg transition-colors">
                  <span class="text-[12px] font-medium text-gray-500">Client</span>
                  <span class="text-[13px] font-bold text-gray-900">{{ (card.customer?.company_name || card.customer?.name || 'N/A') | customerName }}</span>
                </div>
                <div class="px-4 py-3 flex justify-between items-center group hover:bg-gray-50/50 rounded-lg transition-colors">
                  <span class="text-[12px] font-medium text-gray-500">Drawing</span>
                  <span class="text-[13px] font-bold text-gray-900 font-mono bg-gray-50 px-2 py-1 rounded max-w-[150px] truncate" [title]="card.drawing?.filename || 'N/A'">{{ card.drawing?.filename || 'N/A' }}</span>
                </div>
                <div class="px-4 py-3 flex justify-between items-center group hover:bg-gray-50/50 rounded-lg transition-colors">
                  <span class="text-[12px] font-medium text-gray-500">Programmer</span>
                  <span class="text-[13px] font-bold text-gray-900">{{ card.programmer_name || 'N/A' }}</span>
                </div>
                <div class="px-4 py-3 flex justify-between items-center group hover:bg-gray-50/50 rounded-lg transition-colors">
                  <span class="text-[12px] font-medium text-gray-500">Material Type</span>
                  <span class="text-[13px] font-bold text-emerald-600 bg-emerald-50 px-2.5 py-0.5 rounded-full">{{ card.material_name }}</span>
                </div>
                <div class="px-4 py-3 flex justify-between items-center group hover:bg-gray-50/50 rounded-lg transition-colors">
                  <span class="text-[12px] font-medium text-gray-500">Thickness</span>
                  <span class="text-[13px] font-bold text-gray-900">{{ card.thickness_mm }} mm</span>
                </div>
                <div class="px-4 py-3 flex justify-between items-center group hover:bg-gray-50/50 rounded-lg transition-colors">
                  <span class="text-[12px] font-medium text-gray-500">Assist Gas</span>
                  <span class="text-[13px] font-bold text-gray-900">{{ card.gas_type }}</span>
                </div>
                <div class="px-4 py-3 flex justify-between items-center group hover:bg-gray-50/50 rounded-lg transition-colors">
                  <span class="text-[12px] font-medium text-gray-500">Machine</span>
                  <span class="text-[13px] font-bold text-gray-900">{{ machineDisplayName(card) }}</span>
                </div>
                <div class="px-4 py-3 flex justify-between items-center group hover:bg-gray-50/50 rounded-lg transition-colors">
                  <span class="text-[12px] font-medium text-gray-500">Machine Operator</span>
                  <span class="text-[13px] font-bold text-gray-900">{{ cuttingOperatorName(card) }}</span>
                </div>
                <div class="px-4 py-3 flex justify-between items-center group hover:bg-gray-50/50 rounded-lg transition-colors">
                  <span class="text-[12px] font-medium text-gray-500">Bending Operator</span>
                  <span class="text-[13px] font-bold" [class.text-gray-900]="card.bending_required" [class.text-gray-400]="!card.bending_required">
                    {{ card.bending_required ? (card.bendingOperatorUser?.full_name || card.bending_operator || 'Unassigned') : 'No Bending' }}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <!-- Attachments Card -->
          <div class="bg-white rounded-[24px] border border-gray-100 shadow-[0_4px_20px_rgb(0,0,0,0.03)] overflow-hidden">
            <div class="px-6 py-5 border-b border-gray-50 flex items-center gap-2.5 bg-white">
              <div class="w-8 h-8 rounded-full bg-rose-50 text-rose-500 flex items-center justify-center">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13"></path></svg>
              </div>
              <h3 class="font-bold text-[15px] text-gray-900">Attachments</h3>
            </div>

            <div class="p-4 space-y-3">
              <div *ngIf="!hasUploadedFiles(card)" class="text-[13px] text-gray-500 text-center py-6 px-4 bg-gray-50/50 rounded-xl border border-gray-100 border-dashed">
                No files uploaded for this job card yet.
              </div>

              <!-- Drawing File -->
              <div *ngIf="card.drawing?.filename"
                   class="flex items-center gap-3 p-3 rounded-xl border border-gray-100 bg-white hover:border-emerald-200 hover:shadow-sm transition-all group">
                <div class="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                  <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path></svg>
                </div>
                <div class="flex-1 min-w-0">
                  <p class="text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-0.5">Drawing File</p>
                  <p class="text-[13px] font-bold text-gray-900 truncate">{{ card.drawing.filename }}</p>
                </div>
                <a *ngIf="card.drawing.file_path"
                   [href]="fileUrl(card.drawing.file_path)"
                   target="_blank"
                   rel="noopener noreferrer"
                   class="w-8 h-8 rounded-full bg-gray-50 hover:bg-emerald-50 text-gray-400 hover:text-emerald-600 flex items-center justify-center transition-colors shrink-0">
                  <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"></path></svg>
                </a>
              </div>

              <!-- Other Files -->
              <div *ngFor="let file of card.attachments"
                   class="flex items-center gap-3 p-3 rounded-xl border border-gray-100 bg-white hover:border-emerald-200 hover:shadow-sm transition-all group">
                <div class="w-10 h-10 rounded-lg bg-gray-50 text-gray-500 flex items-center justify-center shrink-0">
                  <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13"></path></svg>
                </div>
                <div class="flex-1 min-w-0">
                  <p class="text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-0.5">{{ attachmentTypeLabel(file) }}</p>
                  <div class="flex items-center gap-2">
                    <p class="text-[13px] font-bold text-gray-900 truncate">{{ file.filename }}</p>
                    <span *ngIf="file.file_size" class="shrink-0 text-[11px] font-medium text-gray-400 bg-gray-100 px-1.5 py-0.5 rounded">{{ formatFileSize(file.file_size) }}</span>
                  </div>
                </div>
                <a [href]="fileUrl(file.file_path)"
                   target="_blank"
                   rel="noopener noreferrer"
                   class="w-8 h-8 rounded-full bg-gray-50 hover:bg-emerald-50 text-gray-400 hover:text-emerald-600 flex items-center justify-center transition-colors shrink-0">
                  <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"></path></svg>
                </a>
              </div>
            </div>
          </div>

        </div>
      </div>

      <div *ngIf="jobCard() as card" class="print-only">
        <app-job-card-print [jobCard]="card"></app-job-card-print>
      </div>
    </div>
  `,
})
export class JobCardManageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(ApiService);
  private readonly notification = inject(NotificationService);

  jobCard = signal<any | null>(null);
  processes = signal<any[]>([]);
  productionReport = signal<any | null>(null);
  saving = signal(false);
  submittingReport = signal(false);
  readonly machineDisplayName = machineDisplayName;
  readonly cuttingOperatorName = cuttingOperatorName;

  workbenchStatus = 'Pending';

  nestPlateNum = '';
  nestSheetSize = '2000 x 1000';
  nestCuttingSize = '102.000 x 121.446';
  nestNumSheets = 1;
  nestUtilRate = 82.5;
  nestScrapRate = 17.5;
  nestCutLength = 0.508;
  nestPunchNum = 4;
  nestSheetPrice = 1850;
  nestCuttingPrice = 25.4;
  nestPunchPrice = 4;

  stockAvailability = signal<{
    available: number;
    material_name: string;
    thickness_mm: number;
    sheet_size: string;
  } | null>(null);

  ngOnInit(): void {
    this.loadJobCard();
  }

  loadJobCard(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) return;

    this.api.get<any>(`job-cards/${id}`).subscribe({
      next: (res) => {
        this.jobCard.set(res);
        this.processes.set((res.processes || []).map((proc: any) => ({ ...proc })));
        this.workbenchStatus = res.status || 'Pending';
        this.loadProductionReport(Number(id));
        this.checkStockAvailability();
      },
      error: () => this.notification.error('Failed to load job card.'),
    });
  }

  loadProductionReport(jobCardId: number): void {
    this.api.get<any>(`production-reports/job-card/${jobCardId}`).subscribe({
      next: (report) => {
        this.productionReport.set(report);
        this.nestPlateNum = report.plate_num || '';
        this.nestSheetSize = report.sheet_size || this.nestSheetSize;
        this.nestCuttingSize = report.cutting_size || this.nestCuttingSize;
        this.nestNumSheets = report.num_of_sheets ?? this.nestNumSheets;
        this.nestUtilRate = Number(report.utilization_rate ?? this.nestUtilRate);
        this.nestScrapRate = Number(report.scrap_rate ?? this.nestScrapRate);
        this.nestCutLength = Number(report.cut_length_m ?? this.nestCutLength);
        this.nestPunchNum = report.punch_num ?? this.nestPunchNum;
        this.nestSheetPrice = Number(report.sheet_price ?? this.nestSheetPrice);
        this.nestCuttingPrice = Number(report.cutting_price ?? this.nestCuttingPrice);
        this.nestPunchPrice = Number(report.punch_price ?? this.nestPunchPrice);
      },
      error: () => this.productionReport.set(null),
    });
  }

  saveProgress(): void {
    const job = this.jobCard();
    if (!job?.id) return;

    this.saving.set(true);
    this.api.put<any>(`job-cards/${job.id}/process`, {
      processes: this.processes().map((proc) => ({
        id: proc.id,
        actual_qty: proc.actual_qty,
        remark: proc.remark,
      })),
      status: this.workbenchStatus,
    }).subscribe({
      next: (res) => {
        this.jobCard.set(res);
        this.processes.set((res.processes || []).map((proc: any) => ({ ...proc })));
        this.workbenchStatus = res.status || this.workbenchStatus;
        this.saving.set(false);
        this.notification.success('Progress saved successfully.');
      },
      error: () => {
        this.saving.set(false);
        this.notification.error('Failed to save progress.');
      },
    });
  }

  checkStockAvailability(): void {
    const job = this.jobCard();
    if (!job?.material_name || !job?.thickness_mm || !this.nestSheetSize?.trim()) {
      this.stockAvailability.set(null);
      return;
    }

    this.api.get<{
      available: number;
      material_name: string;
      thickness_mm: number;
      sheet_size: string;
    }>('sheet-inventory/availability', {
      material_name: job.material_name,
      thickness_mm: job.thickness_mm,
      sheet_size: this.nestSheetSize.trim(),
    }).subscribe({
      next: (res) => this.stockAvailability.set(res),
      error: () => this.stockAvailability.set(null),
    });
  }

  submitNestingReport(): void {
    const job = this.jobCard();
    if (!job?.id) return;

    const nestingData = [
      { type: 'plate', x: 0, y: 0, w: 600, h: 400 },
      { type: 'circle', cx: 150, cy: 150, r: 45, label: 'Part #1' },
      { type: 'circle', cx: 350, cy: 100, r: 35, label: 'Part #2' },
      { type: 'circle', cx: 350, cy: 280, r: 40, label: 'Part #3' },
    ];

    const cuttingPriceTotal = this.nestCutLength * this.nestCuttingPrice;
    const punchPriceTotal = this.nestPunchNum * this.nestPunchPrice;
    const totalPrice = this.nestSheetPrice + cuttingPriceTotal + punchPriceTotal + 3.55;

    this.submittingReport.set(true);
    this.api.post<any>('production-reports', {
      job_card_id: job.id,
      build_time: new Date(),
      trade_name: 'HINDUSTAN LASER',
      job_num: job.job_number,
      client_name: job.customer?.company_name || job.customer?.name,
      plate_num: this.nestPlateNum || 'Parsed Layout',
      material_name: job.material_name,
      thickness: `${job.thickness_mm}mm`,
      sheet_size: this.nestSheetSize,
      cutting_size: this.nestCuttingSize,
      num_of_sheets: this.nestNumSheets,
      utilization_rate: this.nestUtilRate,
      scrap_rate: this.nestScrapRate,
      waste_weight_kg: 5.42,
      cut_length_m: this.nestCutLength,
      cutting_time_seconds: 10,
      punch_num: this.nestPunchNum,
      punch_time_seconds: 2,
      total_time_seconds: 16,
      sheet_price: this.nestSheetPrice,
      cutting_price: cuttingPriceTotal,
      working_price: 3.55,
      punch_price: punchPriceTotal,
      total_price: totalPrice,
      nesting_layout_data: nestingData,
    }).subscribe({
      next: (report) => {
        this.productionReport.set(report);
        this.submittingReport.set(false);
        this.notification.success('CNC Nesting Production Report published successfully!');
        this.loadJobCard();
      },
      error: (err) => {
        this.submittingReport.set(false);
        this.notification.error(err?.error?.error || 'Failed to publish nesting report.');
      },
    });
  }

  hasProductionReport(): boolean {
    return Boolean(this.productionReport());
  }

  printDocument(): void {
    window.print();
  }

  goBack(): void {
    const returnTo = this.route.snapshot.queryParamMap.get('returnTo');
    this.router.navigateByUrl(returnTo || '/production/pending');
  }

  hasUploadedFiles(card: { attachments?: JobCardAttachment[]; drawing?: { filename?: string } | null }): boolean {
    return Boolean(card.drawing?.filename || card.attachments?.length);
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
