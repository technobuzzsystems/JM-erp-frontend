import { Component, inject, signal, OnInit, OnDestroy, ChangeDetectionStrategy, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, switchMap, debounceTime, distinctUntilChanged, takeUntil } from 'rxjs';
import { ApiService } from '../../core/services/api.service';
import { NotificationService } from '../../core/services/notification.service';
import { DialogService } from '../../core/services/dialog.service';
import { CustomerNamePipe } from '../../core/pipes/customer-name.pipe';
import { CustomerPrivacyService } from '../../core/services/customer-privacy.service';

interface InquiryEstimation {
  id: number;
  estimation_code: string;
  material_cost: number;
  cutting_cost: number;
  bending_cost: number;
  labour_cost: number;
  machine_cost: number;
  gas_cost: number;
  overhead_cost: number;
  total_estimated_cost: number;
  profit_margin_pct: number;
  quoted_price: number;
  created_at: string;
}

interface InquiryDrawing {
  id: number;
  drawing_code?: string;
  inquiry_id?: number | null;
  filename: string;
  file_path: string;
  file_type: string;
  version: number;
  is_approved: boolean;
  latest_estimation?: InquiryEstimation | null;
}

interface InquiryItem {
  id: number;
  inquiry_code: string;
  customer_id?: number | null;
  company_name?: string | null;
  customer_name?: string | null;
  mobile?: string | null;
  email?: string | null;
  gst_number?: string | null;
  address?: string | null;
  source: string;
  status: string;
  notes?: string;
  created_at: string;
  customer?: {
    id?: number | null;
    customer_code?: string | null;
    company_name?: string;
    name?: string;
    contact_person?: string;
    mobile?: string;
    email?: string;
    gst_number?: string;
    address?: string;
    cutting_rate?: number | string | null;
  };
  drawings?: InquiryDrawing[];
}

interface InquiryListResponse {
  total: number;
  page: number;
  limit: number;
  inquiries: InquiryItem[];
}

@Component({
  selector: 'app-inquiries',
  standalone: true,
  imports: [CommonModule, FormsModule, CustomerNamePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    :host {
      display: block;
      height: 100%;
    }
  `],
  template: `
    <div class="h-full bg-slate-50 flex flex-col relative overflow-hidden no-print">

      <!-- 2. SUMMARY SECTION & 3. SEARCH + FILTER BAR (Combined Header Area) -->
      <div class="px-6 py-3 bg-white border-b border-slate-200 shadow-[0_4px_20px_-15px_rgba(0,0,0,0.1)] z-10 shrink-0 flex flex-col gap-3">
        
        <!-- Summary Stats (Horizontal) -->
        <div class="flex items-center gap-4 text-sm">
          <div class="flex items-center gap-2 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg">
            <span class="text-slate-500 font-medium text-xs uppercase tracking-widest">Total</span>
            <span class="font-black text-slate-800">{{ total() }}</span>
          </div>
          <div class="flex items-center gap-2 px-3 py-1.5 bg-blue-50 border border-blue-100 rounded-lg">
            <span class="text-blue-600 font-medium text-xs uppercase tracking-widest">Received</span>
            <span class="font-black text-blue-800">{{ receivedCount }}</span>
          </div>
          <div class="flex items-center gap-2 px-3 py-1.5 bg-emerald-50 border border-emerald-100 rounded-lg">
            <span class="text-emerald-600 font-medium text-xs uppercase tracking-widest">Approved</span>
            <span class="font-black text-emerald-800">{{ approvedCount }}</span>
          </div>
          <div class="flex items-center gap-2 px-3 py-1.5 bg-purple-50 border border-purple-100 rounded-lg">
            <span class="text-purple-600 font-medium text-xs uppercase tracking-widest">Drawings</span>
            <span class="font-black text-purple-800">{{ drawingsCount }}</span>
          </div>
        </div>

        <!-- Toolbar (Search & Filter) -->
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex flex-1 items-center gap-3 min-w-[300px]">
            <!-- Search -->
            <div class="relative flex-1 max-w-sm">
              <span class="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[18px]">search</span>
              <input type="text" [(ngModel)]="searchQuery" (ngModelChange)="onSearchChange($event)"
                placeholder="Search inquiry, company, customer..."
                class="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all outline-none font-medium placeholder-slate-400">
            </div>
            
            <!-- Filters -->
            <select [(ngModel)]="statusFilter" (change)="onFilterChange()" 
              class="py-2 pl-3 pr-8 bg-slate-50 border border-slate-200 rounded-lg text-sm font-medium focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all outline-none text-slate-700 appearance-none bg-[url('data:image/svg+xml;charset=US-ASCII,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22292.4%22%20height%3D%22292.4%22%3E%3Cpath%20fill%3D%22%2394a3b8%22%20d%3D%22M287%2069.4a17.6%2017.6%200%200%200-13-5.4H18.4c-5%200-9.3%201.8-12.9%205.4A17.6%2017.6%200%200%200%200%2082.2c0%205%201.8%209.3%205.4%2012.9l128%20127.9c3.6%203.6%207.8%205.4%2012.8%205.4s9.2-1.8%2012.8-5.4L287%2095c3.5-3.5%205.4-7.8%205.4-12.8%200-5-1.9-9.2-5.5-12.8z%22%2F%3E%3C%2Fsvg%3E')] bg-[length:10px_10px] bg-no-repeat bg-[position:right_10px_center]">
              <option value="">Status: All</option>
              <option value="Received">Received</option>
              <option value="Approved">Approved</option>
              <option value="Closed">Closed</option>
            </select>
          </div>
          
          <button (click)="showCreateInquiryModal.set(true)"
            class="bg-slate-800 hover:bg-slate-900 text-white px-4 py-2 rounded-lg text-sm font-bold shadow-sm flex items-center gap-2 transition-all">
            <span class="material-symbols-outlined text-[18px]">add</span>
            New Inquiry
          </button>
        </div>
      </div>

      <!-- 4. MAIN INQUIRY LIST -->
      <div class="flex-1 flex flex-col p-6 min-h-0">
        
        <!-- Loading State -->
        <div *ngIf="loading()" class="flex items-center justify-center h-40">
          <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-600"></div>
        </div>

        <!-- Empty State -->
        <div *ngIf="!loading() && inquiries().length === 0" class="flex flex-col items-center justify-center h-64 bg-white border border-slate-200 rounded-xl border-dashed">
          <span class="material-symbols-outlined text-4xl text-slate-300 mb-2">inbox</span>
          <p class="text-slate-500 font-medium">No inquiries found matching your criteria.</p>
        </div>

        <!-- Compact Table Layout -->
        <div *ngIf="!loading() && inquiries().length > 0" class="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden flex flex-col flex-1 min-h-0">
          
          <!-- Table Header -->
          <div class="grid grid-cols-12 gap-4 px-5 py-3 border-b border-slate-200 bg-slate-50 text-[11px] font-extrabold text-slate-500 uppercase tracking-widest shrink-0">
            <div class="col-span-2">Inquiry</div>
            <div class="col-span-2">Customer</div>
            <div class="col-span-2">Source / Date</div>
            <div class="col-span-1">Drawings</div>
            <div class="col-span-1">Status</div>
            <div class="col-span-2 text-right">Quoted Price</div>
            <div class="col-span-2 text-right">Actions</div>
          </div>
          
          <!-- Table Body -->
          <div class="flex-1 overflow-y-auto flex flex-col divide-y divide-slate-100 relative">
            <div *ngFor="let inq of inquiries(); trackBy: trackInquiry" 
                 class="grid grid-cols-12 gap-4 px-5 py-3 items-center hover:bg-slate-50/80 transition-colors cursor-pointer"
                 [class.bg-emerald-50]="selectedDetailInquiry()?.id === inq.id"
                 (click)="openDetailDrawer(inq)">
              
              <!-- Inquiry Info -->
              <div class="col-span-2">
                <div class="font-black text-slate-800 text-sm">{{ inq.inquiry_code }}</div>
                <div class="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">ID: {{ inq.id }}</div>
              </div>
              
              <!-- Customer Info -->
              <div class="col-span-2">
                <div class="font-bold text-slate-700 text-sm truncate" [title]="(inq.customer?.company_name || inq.company_name) | customerName">{{ (inq.customer?.company_name || inq.company_name) | customerName }}</div>
                <div class="text-[10px] text-slate-500 font-medium truncate mt-0.5">{{ inq.customer?.customer_code || 'Unregistered' }}</div>
              </div>
              
              <!-- Source & Date -->
              <div class="col-span-2">
                <div class="flex items-center gap-1.5 text-xs font-medium text-slate-600">
                  <span class="material-symbols-outlined text-[14px] text-slate-400" *ngIf="inq.source === 'WhatsApp'">chat</span>
                  <span class="material-symbols-outlined text-[14px] text-slate-400" *ngIf="inq.source === 'Email'">mail</span>
                  <span class="material-symbols-outlined text-[14px] text-slate-400" *ngIf="inq.source !== 'WhatsApp' && inq.source !== 'Email'">assignment_ind</span>
                  {{ inq.source }}
                </div>
                <div class="text-[11px] text-slate-400 mt-0.5">{{ inq.created_at | date:'dd MMM yyyy' }}</div>
              </div>
              
              <!-- Drawings (7. DRAWING INFORMATION) -->
              <div class="col-span-1">
                <div class="flex items-center gap-1 text-xs font-bold" [ngClass]="(inq.drawings?.length || 0) > 0 ? 'text-slate-700' : 'text-slate-400'">
                  <span class="material-symbols-outlined text-[16px]" [ngClass]="(inq.drawings?.length || 0) > 0 ? 'text-blue-500' : 'text-slate-300'">description</span>
                  {{ (inq.drawings?.length || 0) > 0 ? (inq.drawings?.length + ' Drawing' + (inq.drawings?.length !== 1 ? 's' : '')) : 'Needs DWG' }}
                </div>
              </div>
              
              <!-- Workflow Status (5. WORKFLOW STATUS) -->
              <div class="col-span-1">
                <!-- Status Badge -->
                <div class="mt-1">
                  <span class="inline-block px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-widest"
                        [ngClass]="{
                          'bg-emerald-100 text-emerald-700': inq.status === 'Approved',
                          'bg-blue-100 text-blue-700': inq.status === 'Received',
                          'bg-slate-100 text-slate-500': inq.status === 'Closed'
                        }">
                    {{ inq.status }}
                  </span>
                </div>
              </div>
              
              <!-- Quoted Price -->
              <div class="col-span-2 text-right text-sm font-bold text-slate-800">
                <ng-container *ngIf="inq.drawings?.[0]?.latest_estimation?.quoted_price as quote; else noQuote">
                  ₹{{ quote | number:'1.2-2' }}
                </ng-container>
                <ng-template #noQuote>
                  <span class="text-slate-300">—</span>
                </ng-template>
              </div>
              
              <!-- Actions (6. INQUIRY ROW ACTIONS) -->
              <div class="col-span-2 flex items-center justify-end gap-1" (click)="$event.stopPropagation()">
                <button (click)="openDetailDrawer(inq)" class="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold shadow-sm hover:bg-emerald-700">Quotation</button>
                <button (click)="openDetailDrawer(inq)" class="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded transition-colors" title="View Details">
                  <span class="material-symbols-outlined text-[18px]">visibility</span>
                </button>
                <button *ngIf="inq.drawings?.length" (click)="openEstimatorDrawer(inq)" class="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors" title="Quote/Estimator">
                  <span class="material-symbols-outlined text-[18px]">request_quote</span>
                </button>
                <!-- Kebab Menu -->
                <div class="relative">
                  <button (click)="toggleDropdown(inq.id); $event.stopPropagation()" class="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded transition-colors">
                    <span class="material-symbols-outlined text-[18px]">more_vert</span>
                  </button>
                  <!-- Click-based Dropdown -->
                  <div *ngIf="openDropdownId() === inq.id" (click)="$event.stopPropagation()" class="absolute right-0 top-full bg-white border border-slate-200 rounded-lg shadow-lg py-1 w-40 z-20">
                    <button (click)="openDetailDrawer(inq); openDropdownId.set(null)" class="w-full text-left px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">View Inquiry</button>
                    <button *ngIf="inq.drawings?.length" (click)="openEstimatorDrawer(inq); openDropdownId.set(null)" class="w-full text-left px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">Cost Estimator</button>
                    <button *ngIf="inq.status !== 'Closed'" (click)="closeInquiry(inq.id); openDropdownId.set(null)" class="w-full text-left px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 border-t border-slate-100">Delete / Close</button>
                    <button *ngIf="inq.status === 'Closed'" (click)="reopenInquiry(inq.id); openDropdownId.set(null)" class="w-full text-left px-3 py-1.5 text-xs font-medium text-emerald-600 hover:bg-emerald-50 border-t border-slate-100">Re-open</button>
                  </div>
                </div>
              </div>
              
            </div>
          </div>
          
          <!-- Pagination -->
          <div class="flex items-center justify-between px-5 py-3 border-t border-slate-200 bg-slate-50 shrink-0">
            <span class="text-xs font-medium text-slate-500">Showing page {{ page() }} of {{ totalPages() }}</span>
            <div class="flex gap-2">
              <button [disabled]="page() === 1" (click)="goToPage(page() - 1)" 
                class="px-3 py-1 border border-slate-200 rounded bg-white text-xs font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50 transition-colors">
                Prev
              </button>
              <button [disabled]="page() === totalPages()" (click)="goToPage(page() + 1)"
                class="px-3 py-1 border border-slate-200 rounded bg-white text-xs font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50 transition-colors">
                Next
              </button>
            </div>
          </div>
          
        </div>
      </div>

      <!-- 8. RIGHT-SIDE DETAIL DRAWER -->
      <div *ngIf="isDetailDrawerOpen() && selectedDetailInquiry()" 
           class="absolute inset-y-0 right-0 w-[460px] bg-white border-l border-slate-200 shadow-2xl z-20 flex flex-col transform transition-transform no-print"
           style="box-shadow: -10px 0 30px -10px rgba(0,0,0,0.1);">
        
        <!-- Drawer Header -->
        <div class="px-6 py-5 border-b border-slate-100 bg-slate-50/50 flex justify-between items-start shrink-0">
          <div>
            <div class="flex items-center gap-3 mb-1">
              <h2 class="text-xl font-black text-slate-800">{{ selectedDetailInquiry()?.inquiry_code }}</h2>
              <span class="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-widest"
                    [ngClass]="{
                      'bg-emerald-100 text-emerald-700': selectedDetailInquiry()?.status === 'Approved',
                      'bg-blue-100 text-blue-700': selectedDetailInquiry()?.status === 'Received',
                      'bg-slate-200 text-slate-600': selectedDetailInquiry()?.status === 'Closed'
                    }">
                {{ selectedDetailInquiry()?.status }}
              </span>
            </div>
            <div class="text-sm font-bold text-slate-600">{{ (selectedDetailInquiry()?.customer?.company_name || selectedDetailInquiry()?.company_name) | customerName }}</div>
            <div class="text-[11px] text-slate-400 font-medium">{{ selectedDetailInquiry()?.customer?.customer_code || 'Unregistered' }}</div>
          </div>
          <button (click)="closeDetailDrawer()" class="p-1.5 text-slate-400 hover:text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-100 transition-colors">
            <span class="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        <div class="flex-1 overflow-y-auto p-6 space-y-6">

          <div class="rounded-2xl border border-emerald-200 bg-gradient-to-b from-emerald-50 to-white p-4 shadow-sm space-y-3">
            <div>
              <h3 class="text-sm font-black text-slate-800">Production report</h3>
              <p class="text-[11px] text-slate-500 mt-0.5">Upload the report for this enquiry. The quotation sheet is calculated from it.</p>
            </div>
            <label class="flex items-center justify-center gap-2 w-full px-3 py-3 rounded-xl border border-dashed border-emerald-300 bg-white text-xs font-bold text-emerald-800 cursor-pointer hover:bg-emerald-50">
              <span class="material-symbols-outlined text-[18px]">upload_file</span>
              Choose production report
              <input #inquiryReportInput type="file" accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
                     (change)="onInquiryReportSelected($event)" class="hidden">
            </label>
            <div *ngIf="inquiryReportLabel()" class="flex items-center gap-2 rounded-xl bg-white border border-slate-200 px-3 py-2">
              <span class="material-symbols-outlined text-emerald-600 text-[18px]">description</span>
              <span class="text-xs font-semibold text-slate-700 truncate flex-1">{{ inquiryReportLabel() }}</span>
              <button type="button" (click)="openInquiryReport()" class="text-emerald-700 font-bold text-xs">Open</button>
              <button type="button" (click)="removeInquiryReport(inquiryReportInput)" class="text-rose-600 font-bold text-xs">Remove</button>
            </div>
            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="block text-[10px] font-bold text-slate-500 uppercase mb-1">Cutting rate</label>
                <input type="number" min="0" step="0.0001" [(ngModel)]="inquiryCuttingRate" name="inquiryCuttingRate"
                       class="w-full px-3 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-semibold outline-none focus:border-emerald-500"
                       placeholder="0.015">
              </div>
              <div>
                <label class="block text-[10px] font-bold text-slate-500 uppercase mb-1">Bending cost, if any</label>
                <input type="number" min="0" step="0.01" [(ngModel)]="inquiryBendingCost" name="inquiryBendingCost"
                       class="w-full px-3 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-semibold outline-none focus:border-emerald-500"
                       placeholder="0">
              </div>
            </div>
            <label class="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
              <input type="checkbox" [(ngModel)]="inquiryCustomerMaterial" name="inquiryCustomerMaterial" class="accent-emerald-600">
              Customer is providing the material
            </label>
            <button type="button" (click)="calculateInquiryQuotation()" [disabled]="inquiryQuoteCalculating()"
                    class="w-full bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white py-2.5 rounded-xl text-xs font-black shadow-sm">
              {{ inquiryQuoteCalculating() ? 'Reading report...' : 'Calculate quotation' }}
            </button>
            <div *ngIf="inquiryQuote() as quote" class="rounded-xl border border-emerald-200 bg-white p-3 space-y-2 text-xs">
              <div class="grid grid-cols-2 gap-2">
                <div class="rounded-lg bg-slate-50 px-2.5 py-2"><div class="text-[10px] text-slate-500">Weight</div><div class="font-bold">{{ quote.material_weight_kg | number:'1.3-3' }} Kg</div></div>
                <div class="rounded-lg bg-slate-50 px-2.5 py-2"><div class="text-[10px] text-slate-500">Material</div><div class="font-bold">₹{{ quote.material_cost | number:'1.2-2' }}</div></div>
                <div class="rounded-lg bg-slate-50 px-2.5 py-2"><div class="text-[10px] text-slate-500">Cutting</div><div class="font-bold">₹{{ quote.cutting_cost | number:'1.2-2' }}</div></div>
                <div class="rounded-lg bg-slate-50 px-2.5 py-2"><div class="text-[10px] text-slate-500">Punch</div><div class="font-bold">₹{{ quote.punch_cost | number:'1.2-2' }}</div></div>
              </div>
              <div class="flex justify-between px-1"><span class="text-slate-500">Without GST</span><span class="font-bold">₹{{ quote.taxable_amount | number:'1.2-2' }}</span></div>
              <div class="flex justify-between rounded-lg bg-emerald-50 px-2.5 py-2 text-emerald-800"><span>Grand total</span><span class="font-black">₹{{ quote.grand_total | number:'1.2-2' }}</span></div>
              <button type="button" (click)="openInquiryQuotation()"
                      class="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-2.5 rounded-xl text-xs font-black">
                View quotation {{ quote.quotation_number }}
              </button>
            </div>
          </div>

          <!-- Inquiry Details -->
          <div>
            <h3 class="text-[11px] font-extrabold text-slate-400 uppercase tracking-widest border-b border-slate-200 pb-1 mb-3">Inquiry Details</h3>
            <div class="grid grid-cols-2 gap-y-3 gap-x-4 text-sm">
              <div>
                <div class="text-[10px] text-slate-400 font-bold uppercase">Source</div>
                <div class="font-medium text-slate-800">{{ selectedDetailInquiry()?.source }}</div>
              </div>
              <div>
                <div class="text-[10px] text-slate-400 font-bold uppercase">Date</div>
                <div class="font-medium text-slate-800">{{ selectedDetailInquiry()?.created_at | date:'dd MMM, yyyy HH:mm' }}</div>
              </div>
              <div class="col-span-2">
                <div class="text-[10px] text-slate-400 font-bold uppercase">Contact Person</div>
                <div class="font-medium text-slate-800">{{ (selectedDetailInquiry()?.customer?.contact_person || selectedDetailInquiry()?.customer_name) | customerName }}</div>
              </div>
              <div>
                <div class="text-[10px] text-slate-400 font-bold uppercase">Mobile</div>
                <div class="font-medium text-slate-800">{{ selectedDetailInquiry()?.customer?.mobile || selectedDetailInquiry()?.mobile }}</div>
              </div>
              <div>
                <div class="text-[10px] text-slate-400 font-bold uppercase">Email</div>
                <div class="font-medium text-slate-800">{{ selectedDetailInquiry()?.customer?.email || selectedDetailInquiry()?.email || '—' }}</div>
              </div>
            </div>
          </div>

          <!-- Drawings -->
          <div>
            <div class="flex items-center justify-between border-b border-slate-200 pb-1 mb-3">
              <h3 class="text-[11px] font-extrabold text-slate-400 uppercase tracking-widest">Drawings ({{ selectedDetailInquiry()?.drawings?.length || 0 }})</h3>
              <button (click)="triggerUpload(selectedDetailInquiry()!.id)" class="text-xs font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1">
                <span class="material-symbols-outlined text-[14px]">upload</span> Upload
              </button>
            </div>
            
            <div *ngIf="(selectedDetailInquiry()?.drawings?.length || 0) === 0" class="text-sm font-medium text-slate-500 italic bg-slate-50 p-3 rounded-lg border border-slate-100 text-center">
              No drawings uploaded yet. Please upload a drawing to create a quotation.
            </div>

            <div *ngFor="let draw of selectedDetailInquiry()?.drawings; trackBy: trackDrawing" class="bg-white border border-slate-200 rounded-lg p-3 shadow-sm mb-2 hover:border-slate-300 transition-colors">
              <div class="flex justify-between items-start mb-2">
                <div class="flex items-start gap-2">
                  <span class="material-symbols-outlined text-blue-500 mt-0.5">draft</span>
                  <div>
                    <div class="text-sm font-bold text-slate-800">{{ draw.drawing_code }}</div>
                    <div class="text-[11px] text-slate-500 font-medium truncate max-w-[200px]" title="{{ draw.filename }}">{{ draw.filename }} <span class="text-slate-400 ml-1">v{{ draw.version }}</span></div>
                  </div>
                </div>
                <div class="flex flex-col items-end gap-1">
                  <span class="px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-widest"
                        [ngClass]="draw.is_approved ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'">
                    {{ draw.is_approved ? 'Approved' : 'Pending' }}
                  </span>
                  <a [href]="'/' + draw.file_path" download
                     class="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600 hover:text-emerald-700 hover:underline">
                    <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                    </svg>
                    Download
                  </a>
                </div>
              </div>
              
              <!-- Drawing Quotaion Info -->
              <div *ngIf="draw.latest_estimation" class="mt-2 pt-2 border-t border-slate-100 flex justify-between items-center">
                <div class="text-[11px] font-bold text-slate-600">Est: {{ draw.latest_estimation.estimation_code }}</div>
                <div class="text-sm font-black text-emerald-700">₹{{ draw.latest_estimation.quoted_price | number:'1.2-2' }}</div>
              </div>

              <!-- Drawing Actions -->
              <div class="mt-3 flex items-center gap-2">
                <button (click)="openEstimatorDrawer(selectedDetailInquiry()!, draw)" class="flex-1 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-xs font-bold transition-colors">
                  Estimator
                </button>
                <button *ngIf="draw.latest_estimation" (click)="viewQuotationModal(selectedDetailInquiry()!, draw)" class="flex-1 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded text-xs font-bold transition-colors">
                  View Quote
                </button>
                <button *ngIf="!draw.is_approved" (click)="approveDrawing(draw.id)" class="py-1.5 px-3 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded text-xs font-bold transition-colors" title="Approve Drawing">
                  <span class="material-symbols-outlined text-[16px]">thumb_up</span>
                </button>
              </div>
            </div>
          </div>

          <!-- Action Button -->
          <div>
            <button *ngIf="selectedDetailInquiry()?.status === 'Received'" (click)="approveInquiry(selectedDetailInquiry()!.id)" 
              class="w-full mt-3 bg-emerald-600 hover:bg-emerald-700 text-white py-2 rounded-lg text-sm font-bold transition-colors">
              Approve & Register Customer
            </button>
          </div>

        </div>
        
        <!-- Drawer Actions Footer -->
        <div class="p-4 border-t border-slate-200 bg-slate-50 shrink-0 grid grid-cols-2 gap-2">
          <button (click)="closeDetailDrawer()" class="py-2 bg-white border border-slate-200 text-slate-700 rounded-lg text-sm font-bold shadow-sm hover:bg-slate-50 transition-colors">
            Close
          </button>
          <button *ngIf="selectedDetailInquiry()?.drawings?.length" (click)="openEstimatorDrawer(selectedDetailInquiry()!)" class="py-2 bg-slate-800 text-white rounded-lg text-sm font-bold shadow-sm hover:bg-slate-900 transition-colors">
            Cost Estimator
          </button>
        </div>
      </div>

      <!-- Hidden File Input for Drawing Uploads -->
      <input type="file" id="drawingFileInput" class="hidden" (change)="onFileSelected($event)" accept=".dxf,.pdf,.dwg" />

      <!-- Create Inquiry Modal (Retained existing design) -->
      <div *ngIf="showCreateInquiryModal()" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
        <div class="bg-white rounded-2xl shadow-2xl w-full max-w-3xl overflow-hidden flex flex-col max-h-[90vh]">
          <!-- Modal Header -->
          <div class="px-6 py-5 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
            <h2 class="text-lg font-black text-slate-800 flex items-center gap-2">
              <span class="material-symbols-outlined text-slate-500">note_add</span> Record New Inquiry
            </h2>
            <button (click)="showCreateInquiryModal.set(false)" class="text-slate-400 hover:text-slate-600 bg-white hover:bg-slate-100 rounded-lg p-1.5 transition-colors border border-slate-200 shadow-sm">
              <span class="material-symbols-outlined text-[20px]">close</span>
            </button>
          </div>
          
          <!-- Modal Body -->
          <div class="p-6 overflow-y-auto bg-white flex-1">
            <div class="grid grid-cols-2 gap-6">
              <!-- Company Info -->
              <div class="space-y-4">
                <h3 class="text-xs font-black text-slate-400 uppercase tracking-widest border-b border-slate-100 pb-2">Client Information</h3>
                
                <div>
                  <label class="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5 ml-1">Company / Business Name *</label>
                  <input type="text" [(ngModel)]="newInquiryCompany" placeholder="e.g. JM Laser" class="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold focus:bg-white focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 transition-all outline-none text-slate-800 placeholder-slate-400">
                </div>
                
                <div>
                  <label class="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5 ml-1">Contact Person</label>
                  <input type="text" [(ngModel)]="newInquiryCustomerName" placeholder="e.g. Rahul Sharma" class="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold focus:bg-white focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 transition-all outline-none text-slate-800 placeholder-slate-400">
                </div>

                <div>
                  <label class="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5 ml-1">GST Number (Optional)</label>
                  <input type="text" [(ngModel)]="newInquiryGST" placeholder="22AAAAA0000A1Z5" class="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold focus:bg-white focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 transition-all outline-none text-slate-800 placeholder-slate-400 uppercase">
                </div>
              </div>

              <!-- Contact & Source -->
              <div class="space-y-4">
                <h3 class="text-xs font-black text-slate-400 uppercase tracking-widest border-b border-slate-100 pb-2">Contact Details</h3>
                
                <div class="grid grid-cols-2 gap-4">
                  <div>
                    <label class="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5 ml-1">Mobile No *</label>
                    <input type="tel" [(ngModel)]="newInquiryMobile" placeholder="9876543210" maxlength="10" class="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold focus:bg-white focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 transition-all outline-none text-slate-800 placeholder-slate-400">
                  </div>
                  <div>
                    <label class="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5 ml-1">Email Address</label>
                    <input type="email" [(ngModel)]="newInquiryEmail" placeholder="info@company.com" class="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold focus:bg-white focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 transition-all outline-none text-slate-800 placeholder-slate-400">
                  </div>
                </div>

                <div>
                  <label class="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5 ml-1">Inquiry Source</label>
                  <select [(ngModel)]="newInquirySource" class="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold focus:bg-white focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 transition-all outline-none text-slate-800 appearance-none bg-[url('data:image/svg+xml;charset=US-ASCII,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22292.4%22%20height%3D%22292.4%22%3E%3Cpath%20fill%3D%22%2394a3b8%22%20d%3D%22M287%2069.4a17.6%2017.6%200%200%200-13-5.4H18.4c-5%200-9.3%201.8-12.9%205.4A17.6%2017.6%200%200%200%200%2082.2c0%205%201.8%209.3%205.4%2012.9l128%20127.9c3.6%203.6%207.8%205.4%2012.8%205.4s9.2-1.8%2012.8-5.4L287%2095c3.5-3.5%205.4-7.8%205.4-12.8%200-5-1.9-9.2-5.5-12.8z%22%2F%3E%3C%2Fsvg%3E')] bg-[length:12px_12px] bg-no-repeat bg-[position:right_16px_center]">
                    <option value="Manual">Walk-in / Manual</option>
                    <option value="WhatsApp">WhatsApp</option>
                    <option value="Email">Email</option>
                  </select>
                </div>
              </div>

              <!-- Full Width Details -->
              <div class="col-span-2 space-y-4">
                <div>
                  <label class="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5 ml-1">Billing/Shipping Address</label>
                  <textarea [(ngModel)]="newInquiryAddress" rows="2" placeholder="Full address for future invoicing and delivery..." class="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold focus:bg-white focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 transition-all outline-none text-slate-800 placeholder-slate-400 resize-none"></textarea>
                </div>
                
                <div>
                  <label class="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5 ml-1">Internal Notes / Requirements</label>
                  <textarea [(ngModel)]="newInquiryNotes" rows="2" placeholder="Material preferences, thickness, urgent delivery required..." class="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold focus:bg-white focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 transition-all outline-none text-slate-800 placeholder-slate-400 resize-none"></textarea>
                </div>
              </div>
            </div>
          </div>
          
          <!-- Modal Footer -->
          <div class="p-5 border-t border-slate-100 bg-slate-50 flex justify-end gap-3 rounded-b-2xl">
            <button (click)="showCreateInquiryModal.set(false)" class="px-5 py-2.5 rounded-xl text-sm font-bold text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 transition-colors">
              Cancel
            </button>
            <button (click)="onCreateInquiry()" class="px-6 py-2.5 rounded-xl text-sm font-black text-white bg-slate-800 hover:bg-slate-900 shadow-sm hover:shadow transition-all flex items-center gap-2">
              <span class="material-symbols-outlined text-[18px]">save</span>
              Save Inquiry Record
            </button>
          </div>
        </div>
      </div>

    </div>

      <!-- Cost Estimator: full-screen overlay so it never stacks on the inquiry details drawer -->
      <div *ngIf="isEstimatorDrawerOpen() && activeEstimatorInquiryId()"
           class="inquiry-estimator-overlay no-print fixed inset-0 z-[100] flex justify-end">
        <div class="absolute inset-0 bg-slate-900/50 backdrop-blur-sm" (click)="closeEstimatorDrawer()"></div>
        <div class="relative w-full max-w-[420px] h-full bg-white border-l border-slate-200 shadow-2xl flex flex-col min-h-0"
             (click)="$event.stopPropagation()">
        
        <!-- Estimator Header -->
        <div class="px-5 py-4 bg-gradient-to-r from-slate-900 to-slate-800 flex justify-between items-center shrink-0">
          <div class="text-white">
            <h2 class="text-lg font-black tracking-tight">Cost Estimator</h2>
            <div class="text-xs font-medium text-slate-300 opacity-80 mt-0.5">INQ ID: {{ activeEstimatorInquiryId() }}</div>
          </div>
          <button (click)="closeEstimatorDrawer()" class="p-1.5 text-slate-300 hover:text-white bg-white/10 rounded hover:bg-white/20 transition-colors">
            <span class="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        <!-- Estimator Body -->
        <div class="flex-1 min-h-0 overflow-y-auto overscroll-contain p-5 bg-slate-50/50">
          <div class="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-4">
            
            <div class="grid grid-cols-2 gap-4">
              <div>
                <label class="block text-[10px] font-extrabold text-slate-500 uppercase tracking-widest mb-1.5 ml-1">Total Weight (Kg)</label>
                <div class="relative">
                  <input type="number" [(ngModel)]="estWeight" class="w-full pl-3 pr-8 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm font-bold text-slate-800 focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/10 transition-all outline-none">
                  <span class="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-black text-slate-400">KG</span>
                </div>
              </div>
              <div>
                <label class="block text-[10px] font-extrabold text-slate-500 uppercase tracking-widest mb-1.5 ml-1">Mat Rate (₹/Kg)</label>
                <div class="relative">
                  <span class="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-black text-slate-400">₹</span>
                  <input type="number" [(ngModel)]="estMaterialRate" class="w-full pl-7 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm font-bold text-slate-800 focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/10 transition-all outline-none">
                </div>
              </div>
            </div>

            <div class="grid grid-cols-2 gap-4">
              <div>
                <label class="block text-[10px] font-extrabold text-slate-500 uppercase tracking-widest mb-1.5 ml-1">Cut Length (M)</label>
                <div class="relative">
                  <input type="number" [(ngModel)]="estCutLength" class="w-full pl-3 pr-8 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm font-bold text-slate-800 focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/10 transition-all outline-none">
                  <span class="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-black text-slate-400">M</span>
                </div>
              </div>
              <div>
                <label class="block text-[10px] font-extrabold text-slate-500 uppercase tracking-widest mb-1.5 ml-1">Cut Rate (₹/M)</label>
                <div class="relative">
                  <span class="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-black text-slate-400">₹</span>
                  <input type="number" [(ngModel)]="estCuttingRate" class="w-full pl-7 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm font-bold text-slate-800 focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/10 transition-all outline-none">
                </div>
              </div>
            </div>

            <div class="grid grid-cols-2 gap-4">
              <div>
                <label class="block text-[10px] font-extrabold text-slate-500 uppercase tracking-widest mb-1.5 ml-1">No. of Bends</label>
                <input type="number" [(ngModel)]="estBends" class="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm font-bold text-slate-800 focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/10 transition-all outline-none">
              </div>
              <div>
                <label class="block text-[10px] font-extrabold text-slate-500 uppercase tracking-widest mb-1.5 ml-1">Bend Rate (₹)</label>
                <div class="relative">
                  <span class="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-black text-slate-400">₹</span>
                  <input type="number" [(ngModel)]="estBendingRate" class="w-full pl-7 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm font-bold text-slate-800 focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/10 transition-all outline-none">
                </div>
              </div>
            </div>

            <div class="grid grid-cols-2 gap-4">
              <div>
                <label class="block text-[10px] font-extrabold text-slate-500 uppercase tracking-widest mb-1.5 ml-1">M/C Hours</label>
                <div class="relative">
                  <input type="number" [(ngModel)]="estHours" class="w-full pl-3 pr-8 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm font-bold text-slate-800 focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/10 transition-all outline-none">
                  <span class="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-black text-slate-400">HRS</span>
                </div>
              </div>
              <div>
                <label class="block text-[10px] font-extrabold text-slate-500 uppercase tracking-widest mb-1.5 ml-1">Profit Margin</label>
                <div class="relative">
                  <input type="number" [(ngModel)]="estMargin" class="w-full pl-3 pr-8 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm font-bold text-slate-800 focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/10 transition-all outline-none">
                  <span class="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-black text-slate-400">%</span>
                </div>
              </div>
            </div>

            <button (click)="calculateCost()" class="w-full mt-2 bg-slate-800 hover:bg-slate-900 text-white py-3 rounded-xl text-sm font-black tracking-wide shadow-sm flex items-center justify-center gap-2 transition-all">
              <span class="material-symbols-outlined text-[18px]">calculate</span>
              Calculate Estimation
            </button>
          </div>

          <!-- Calculation Results -->
          <div *ngIf="calculations()" class="mt-5 bg-gradient-to-br from-emerald-50 via-white to-teal-50 border border-emerald-100 rounded-xl p-5 shadow-sm relative overflow-hidden">
            <div class="absolute top-0 right-0 w-32 h-32 bg-emerald-500/5 rounded-full -translate-y-1/2 translate-x-1/3 blur-2xl"></div>
            
            <h3 class="text-[10px] font-black text-emerald-800 uppercase tracking-widest mb-4 flex items-center gap-2">
              <span class="material-symbols-outlined text-[14px]">receipt_long</span> Estimation Breakdown
            </h3>
            
            <div class="space-y-2 mb-4 relative z-10">
              <div class="flex justify-between text-xs font-bold text-slate-600 pb-2 border-b border-slate-200/60 border-dashed">
                <span>Material Cost</span>
                <span class="text-slate-800">₹{{ calculations().material_cost | number:'1.2-2' }}</span>
              </div>
              <div class="flex justify-between text-xs font-bold text-slate-600 pb-2 border-b border-slate-200/60 border-dashed">
                <span>Cutting Cost</span>
                <span class="text-slate-800">₹{{ calculations().cutting_cost | number:'1.2-2' }}</span>
              </div>
              <div class="flex justify-between text-xs font-bold text-slate-600 pb-2 border-b border-slate-200/60 border-dashed">
                <span>Bending Cost</span>
                <span class="text-slate-800">₹{{ calculations().bending_cost | number:'1.2-2' }}</span>
              </div>
              <div class="flex justify-between text-xs font-bold text-slate-600 pb-2 border-b border-slate-200/60 border-dashed">
                <span>Machine / Labour</span>
                <span class="text-slate-800">₹{{ (calculations().machine_cost || calculations().labour_cost || 0) | number:'1.2-2' }}</span>
              </div>
              <div class="flex justify-between text-xs font-bold text-slate-600 pb-2 border-b border-slate-200/60 border-dashed" *ngIf="calculations().overhead_cost">
                <span>Overhead (10%)</span>
                <span class="text-slate-800">₹{{ calculations().overhead_cost | number:'1.2-2' }}</span>
              </div>
              <div class="flex justify-between text-xs font-extrabold text-slate-700 pt-1">
                <span>Production Cost</span>
                <span>₹{{ calculations().total_estimated_cost | number:'1.2-2' }}</span>
              </div>
            </div>

            <div class="bg-white rounded-lg p-3 border border-emerald-100 shadow-sm relative z-10 mb-4">
              <div class="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Final Quoted Price</div>
              <div class="text-2xl font-black text-emerald-700 tracking-tight">₹{{ calculations().quoted_price | number:'1.2-2' }}</div>
            </div>
            
            <button (click)="viewActiveQuotationModal()" class="w-full bg-white hover:bg-emerald-50 text-emerald-700 border-2 border-emerald-200 py-2.5 rounded-lg text-sm font-black shadow-sm transition-colors flex items-center justify-center gap-2">
              <span class="material-symbols-outlined text-[18px]">visibility</span> Preview Quotation
            </button>
          </div>
        </div>
        </div>
      </div>

      <!-- Formal Quotation Modal: rendered as a sibling so page overflow-hidden cannot clip it -->
      <div *ngIf="showQuotationModal()"
           class="inquiry-quotation-overlay fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 bg-slate-900/60 backdrop-blur-sm"
           (click)="showQuotationModal.set(false)">
        <div class="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[calc(100vh-2rem)] sm:max-h-[calc(100vh-3rem)] min-h-0 overflow-hidden flex flex-col"
             (click)="$event.stopPropagation()">
          
          <!-- Quotation Action Bar -->
          <div class="no-print px-6 py-4 bg-slate-800 text-white flex justify-between items-center gap-3 shrink-0">
            <div class="flex items-center gap-3 min-w-0">
              <span class="material-symbols-outlined text-emerald-400 text-[24px]">request_quote</span>
              <div class="min-w-0">
                <h2 class="text-lg font-black tracking-tight">Formal Quotation</h2>
                <div class="text-[11px] text-slate-300 font-medium truncate">Ref: {{ selectedQuotationData()?.estimation_code || 'PROFORMA' }}</div>
              </div>
            </div>
            <div class="flex items-center gap-2 shrink-0">
              <button (click)="copyQuotationSummary()" class="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 border border-white/10">
                <span class="material-symbols-outlined text-[16px]">content_copy</span> Copy Text
              </button>
              <button (click)="sendQuotationEmail(selectedQuotationInquiry()!, selectedQuotationDrawing()!)" [disabled]="sendingQuotationEmail()" class="px-4 py-1.5 bg-blue-500 hover:bg-blue-600 disabled:bg-blue-800 disabled:opacity-50 text-white rounded-lg text-sm font-bold transition-colors shadow-sm flex items-center gap-1.5 border border-blue-400">
                <span class="material-symbols-outlined text-[18px]" *ngIf="!sendingQuotationEmail()">send</span>
                <span class="material-symbols-outlined text-[18px] animate-spin" *ngIf="sendingQuotationEmail()">sync</span>
                {{ sendingQuotationEmail() ? 'Sending...' : 'Email Quote' }}
              </button>
              <button (click)="printQuotation()" class="px-4 py-1.5 bg-emerald-500 hover:bg-emerald-600 text-white rounded-lg text-sm font-bold transition-colors shadow-sm flex items-center gap-1.5 border border-emerald-400">
                <span class="material-symbols-outlined text-[18px]">print</span> Print PDF
              </button>
              <button (click)="showQuotationModal.set(false)" class="ml-2 p-1.5 text-slate-300 hover:text-white bg-white/5 rounded-lg hover:bg-white/10 transition-colors border border-transparent hover:border-white/10">
                <span class="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
          </div>

          <!-- Printable Area -->
          <div class="flex-1 min-h-0 overflow-y-auto overscroll-contain p-8 pb-10 bg-white" id="printableQuotation">
            <!-- Company Header -->
            <div class="flex justify-between items-start border-b-2 border-slate-800 pb-6 mb-6">
              <div>
                <h1 class="text-2xl font-black text-slate-800 tracking-tighter">JM LASER ERP</h1>
                <p class="text-[11px] text-slate-500 font-bold tracking-widest mt-0.5">PRECISION MANUFACTURING DIVISION</p>
                <p class="text-[11px] text-slate-400 font-medium mt-1">Sr. No.44/20, Gala no.7, Renuka Inds Estate, Narhe, Pune | amoldoundaj@gmail.com</p>
              </div>
              <div class="text-right">
                <span class="inline-block px-3 py-1 rounded bg-emerald-100 text-emerald-800 font-black text-xs uppercase tracking-widest mb-2">QUOTATION</span>
                <div class="text-sm font-extrabold text-slate-800">{{ selectedQuotationData()?.estimation_code || 'EST-PROFORMA' }}</div>
                <div class="text-[11px] text-slate-500 font-medium mt-0.5">Date: <span class="font-bold">{{ today | date:'dd MMM yyyy' }}</span></div>
              </div>
            </div>

            <!-- Customer & Inquiry Details -->
            <div class="grid grid-cols-2 gap-6 bg-slate-50 rounded-xl p-6 border border-slate-100 mb-8">
              <div>
                <span class="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest block mb-3 border-b border-slate-200 pb-1">Quotation For</span>
                <div class="font-black text-slate-800 text-lg mb-1">{{ (selectedQuotationInquiry()?.customer?.company_name || selectedQuotationInquiry()?.company_name || selectedQuotationInquiry()?.customer_name || 'Client') | customerName }}</div>
                
                <div class="space-y-1 mt-2">
                  <div class="text-slate-600 text-[11px] font-medium flex items-center gap-2" *ngIf="selectedQuotationInquiry()?.customer?.contact_person || selectedQuotationInquiry()?.customer_name">
                    <span class="material-symbols-outlined text-[14px] text-slate-400">person</span> {{ (selectedQuotationInquiry()?.customer?.contact_person || selectedQuotationInquiry()?.customer_name) | customerName }}
                  </div>
                  <div class="text-slate-600 text-[11px] font-medium flex items-center gap-2" *ngIf="selectedQuotationInquiry()?.customer?.mobile || selectedQuotationInquiry()?.mobile">
                    <span class="material-symbols-outlined text-[14px] text-slate-400">call</span> {{ selectedQuotationInquiry()?.customer?.mobile || selectedQuotationInquiry()?.mobile }}
                  </div>
                  <div class="text-slate-600 text-[11px] font-medium flex items-center gap-2" *ngIf="selectedQuotationInquiry()?.customer?.email || selectedQuotationInquiry()?.email">
                    <span class="material-symbols-outlined text-[14px] text-slate-400">mail</span> {{ selectedQuotationInquiry()?.customer?.email || selectedQuotationInquiry()?.email }}
                  </div>
                </div>
                
                <div class="mt-3 inline-block bg-white px-2 py-1 rounded border border-slate-200 text-[10px] font-bold text-slate-500 uppercase tracking-wider" *ngIf="selectedQuotationInquiry()?.customer?.gst_number || selectedQuotationInquiry()?.gst_number">
                  GSTIN: <span class="text-slate-800">{{ selectedQuotationInquiry()?.customer?.gst_number || selectedQuotationInquiry()?.gst_number }}</span>
                </div>
              </div>
              
              <div>
                <span class="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest block mb-3 border-b border-slate-200 pb-1">Project Details</span>
                <div class="space-y-2 text-sm">
                  <div class="flex justify-between border-b border-slate-200 border-dashed pb-1">
                    <span class="font-medium text-slate-500">Inquiry No:</span> 
                    <span class="font-extrabold text-slate-800">{{ selectedQuotationInquiry()?.inquiry_code }}</span>
                  </div>
                  <div class="flex justify-between border-b border-slate-200 border-dashed pb-1" *ngIf="selectedQuotationDrawing()?.drawing_code">
                    <span class="font-medium text-slate-500">Drawing Code:</span> 
                    <span class="font-extrabold text-emerald-700 bg-emerald-50 px-1 rounded">{{ selectedQuotationDrawing()?.drawing_code }}</span>
                  </div>
                  <div class="flex justify-between border-b border-slate-200 border-dashed pb-1" *ngIf="selectedQuotationDrawing()?.filename">
                    <span class="font-medium text-slate-500">File:</span> 
                    <span class="font-bold text-slate-700 truncate max-w-[150px]" title="{{ selectedQuotationDrawing()?.filename }}">{{ selectedQuotationDrawing()?.filename }} (v{{ selectedQuotationDrawing()?.version }})</span>
                  </div>
                  <div class="flex justify-between pt-1">
                    <span class="font-medium text-slate-500">Status:</span> 
                    <span class="font-bold text-xs uppercase tracking-wider px-2 py-0.5 rounded-full" [ngClass]="selectedQuotationDrawing()?.is_approved ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'">
                      {{ selectedQuotationDrawing()?.is_approved ? 'Approved for Prod' : 'Pending Approval' }}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <!-- Cost Breakdown Table -->
            <div class="mb-8">
              <h4 class="font-black text-sm text-slate-800 mb-3 uppercase tracking-widest">Manufacturing Breakdown</h4>
              <table class="w-full text-sm text-left border-2 border-slate-100 rounded-xl overflow-hidden shadow-sm table-fixed">
                <colgroup>
                  <col>
                  <col class="w-[180px]">
                </colgroup>
                <thead class="bg-slate-100 text-slate-600 font-extrabold text-xs uppercase tracking-widest">
                  <tr>
                    <th class="px-4 py-3">Description of Work</th>
                    <th class="px-4 py-3 pr-5 text-right">Amount (₹)</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100 text-slate-700 font-medium">
                  <tr class="hover:bg-slate-50 transition-colors">
                    <td class="px-4 py-3">Raw Material (Sheet / Plate)</td>
                    <td class="px-4 py-3 pr-5 text-right font-bold whitespace-nowrap">₹{{ selectedQuotationData()?.material_cost | number:'1.2-2' }}</td>
                  </tr>
                  <tr class="hover:bg-slate-50 transition-colors">
                    <td class="px-4 py-3">CNC Laser Cutting Operations</td>
                    <td class="px-4 py-3 pr-5 text-right font-bold whitespace-nowrap">₹{{ selectedQuotationData()?.cutting_cost | number:'1.2-2' }}</td>
                  </tr>
                  <tr class="hover:bg-slate-50 transition-colors">
                    <td class="px-4 py-3">CNC Press Brake Bending</td>
                    <td class="px-4 py-3 pr-5 text-right font-bold whitespace-nowrap">₹{{ selectedQuotationData()?.bending_cost | number:'1.2-2' }}</td>
                  </tr>
                  <tr class="hover:bg-slate-50 transition-colors">
                    <td class="px-4 py-3">Machining, Labour & Handling</td>
                    <td class="px-4 py-3 pr-5 text-right font-bold whitespace-nowrap">₹{{ (selectedQuotationData()?.machine_cost || selectedQuotationData()?.labour_cost || 0) | number:'1.2-2' }}</td>
                  </tr>
                  <tr class="hover:bg-slate-50 transition-colors">
                    <td class="px-4 py-3">Factory Overhead & Consumables</td>
                    <td class="px-4 py-3 pr-5 text-right font-bold whitespace-nowrap">₹{{ selectedQuotationData()?.overhead_cost | number:'1.2-2' }}</td>
                  </tr>
                  <tr class="bg-slate-100/50 font-extrabold text-slate-800 border-t-2 border-slate-200">
                    <td class="px-4 py-4 text-right">Total Estimated Production Cost</td>
                    <td class="px-4 py-4 pr-5 text-right text-base whitespace-nowrap">₹{{ selectedQuotationData()?.total_estimated_cost | number:'1.2-2' }}</td>
                  </tr>
                  <tr class="bg-gradient-to-r from-emerald-50 to-teal-50 text-emerald-900 font-black border-t-2 border-emerald-300">
                    <td class="px-4 py-5 text-right text-base tracking-wide">FINAL QUOTED PRICE (Excl. Taxes)</td>
                    <td class="px-4 py-5 pr-5 text-right text-xl text-emerald-700 whitespace-nowrap">₹{{ selectedQuotationData()?.quoted_price | number:'1.2-2' }}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <!-- Terms & Footer -->
            <div class="text-[11px] text-slate-500 space-y-2 border-t border-slate-200 pt-5 mt-auto">
              <div class="font-black text-slate-700 uppercase tracking-widest text-xs">Terms & Conditions:</div>
              <ul class="list-none space-y-1.5 font-medium">
                <li class="flex items-start gap-2"><span class="text-emerald-500 font-bold">•</span> Quotation is valid for 15 days from the date of issue.</li>
                <li class="flex items-start gap-2"><span class="text-emerald-500 font-bold">•</span> GST and Freight charges applicable as per actuals at the time of invoicing.</li>
                <li class="flex items-start gap-2"><span class="text-emerald-500 font-bold">•</span> Production commences upon drawing approval and purchase order confirmation.</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
`
})
export class InquiriesComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(ApiService);
  private readonly privacy = inject(CustomerPrivacyService);
  private inquiryReportFile: File | null = null;
  private inquiryReportUrl: string | null = null;
  private readonly notification = inject(NotificationService);
  private readonly dialogs = inject(DialogService);
  private readonly destroy$ = new Subject<void>();
  private readonly search$ = new Subject<void>();
  private readonly reload$ = new Subject<void>();

  inquiries = signal<InquiryItem[]>([]);
  calculations = signal<any | null>(null);
  loading = signal(false);
  total = signal(0);
  page = signal(1);
  limit = signal(10);
  totalPages = signal(1);

  searchQuery = '';
  statusFilter = '';

  // Quotation Modal & Selection variables
  showQuotationModal = signal<boolean>(false);
  selectedQuotationInquiry = signal<InquiryItem | null>(null);
  selectedQuotationDrawing = signal<InquiryDrawing | null>(null);
  selectedQuotationData = signal<any | null>(null);
  sendingQuotationEmail = signal<boolean>(false);
  today = new Date();

  // Inquiry form variables
  showCreateInquiryModal = signal<boolean>(false);
  newInquiryCompany = '';
  newInquiryCustomerName = '';
  newInquiryMobile = '';
  newInquiryEmail = '';
  newInquiryGST = '';
  newInquiryAddress = '';
  newInquirySource = 'Manual';
  newInquiryNotes = '';
  inquiryReportLabel = signal('');
  inquiryQuoteCalculating = signal(false);
  inquiryQuote = signal<{
    id: number;
    quotation_number: string;
    taxable_amount: number;
    grand_total: number;
    material_weight_kg: number | null;
    material_cost: number | null;
    cutting_cost: number | null;
    punch_cost: number | null;
  } | null>(null);
  inquiryCuttingRate = '';
  inquiryBendingCost = 0;
  inquiryCustomerMaterial = false;

  // Drawing Upload parameters
  activeUploadInquiryId: number | null = null;

  // Drawer states
  isDetailDrawerOpen = signal<boolean>(false);
  openDropdownId = signal<number | null>(null);
  isEstimatorDrawerOpen = signal<boolean>(false);
  selectedDetailInquiry = signal<InquiryItem | null>(null);

  // Estimator Form variables
  activeEstimatorInquiryId = signal<number | null>(null);
  activeEstimatorDrawingId = signal<number | null>(null);
  estWeight = 25.5;
  estMaterialRate = 85;
  estCutLength = 12.4;
  estCuttingRate = 45;
  estBends = 4;
  estBendingRate = 15;
  estHours = 1.5;
  estMargin = 20;

  get receivedCount() {
    return this.inquiries().filter(i => i.status === 'Received').length;
  }
  
  get approvedCount() {
    return this.inquiries().filter(i => i.status === 'Approved').length;
  }
  
  get drawingsCount() {
    return this.inquiries().reduce((acc, inq) => acc + (inq.drawings?.length || 0), 0);
  }

  ngOnInit() {
    if (this.route.snapshot.queryParamMap.get('new') === '1') {
      this.showCreateInquiryModal.set(true);
    }
    const fetchInquiries = () => {
      this.loading.set(true);
      return this.api.get<InquiryListResponse>('inquiries', this.buildQueryParams());
    };

    this.search$
      .pipe(
        debounceTime(300),
        switchMap(fetchInquiries),
        takeUntil(this.destroy$)
      )
      .subscribe(this.handleInquiryResponse());

    this.reload$
      .pipe(
        switchMap(fetchInquiries),
        takeUntil(this.destroy$)
      )
      .subscribe(this.handleInquiryResponse());

    this.loadInquiries();
  }

  private handleInquiryResponse() {
    return {
      next: (res: InquiryListResponse) => {
        const inquiries = res.inquiries ?? [];
        this.inquiries.set(inquiries);
        this.total.set(res.total ?? 0);
        this.page.set(res.page ?? 1);
        this.limit.set(res.limit ?? 10);
        this.totalPages.set(Math.max(1, Math.ceil((res.total ?? 0) / (res.limit || 10))));
        this.loading.set(false);
        this.syncOpenInquiry(inquiries);
      },
      error: (err: unknown) => {
        console.error(err);
        this.loading.set(false);
        this.notification.error('Failed to load inquiries.');
      },
    };
  }

  ngOnDestroy() {
    this.setInquiryReport(null);
    this.destroy$.next();
    this.destroy$.complete();
  }

  @HostListener('document:click')
  onDocumentClick() {
    if (this.openDropdownId() !== null) {
      this.openDropdownId.set(null);
    }
  }

  toggleDropdown(id: number) {
    if (this.openDropdownId() === id) {
      this.openDropdownId.set(null);
    } else {
      this.openDropdownId.set(id);
    }
  }

  trackInquiry(_index: number, inquiry: InquiryItem): number {
    return inquiry.id;
  }

  trackDrawing(_index: number, drawing: InquiryDrawing): number {
    return drawing.id;
  }

  buildQueryParams() {
    const params: Record<string, string | number> = {
      page: this.page(),
      limit: this.limit(),
      sortBy: 'created_at',
      sortOrder: 'DESC',
    };
    if (this.searchQuery.trim()) {
      params['search'] = this.searchQuery.trim();
    }
    if (this.statusFilter) {
      params['status'] = this.statusFilter;
    }
    return params;
  }

  loadInquiries(debounced = false) {
    if (debounced) {
      this.search$.next();
      return;
    }
    this.reload$.next();
  }

  onSearchChange(_value: string) {
    this.page.set(1);
    this.loadInquiries(true);
  }

  onFilterChange() {
    this.page.set(1);
    this.loadInquiries();
  }

  goToPage(nextPage: number) {
    if (nextPage < 1 || nextPage > this.totalPages()) return;
    this.page.set(nextPage);
    this.loadInquiries();
  }

  onCreateInquiry() {
    const companyName = this.newInquiryCompany.trim();
    const customerName = this.newInquiryCustomerName.trim();
    const mobile = this.newInquiryMobile.trim();
    if (!companyName || !mobile) {
      this.notification.error('Please fill in customer company and mobile.');
      return;
    }

    if (!/^\d{10}$/.test(mobile)) {
      this.notification.error('Please enter a valid 10-digit mobile number.');
      return;
    }

    const inquiryPayload = {
      company_name: companyName,
      customer_name: customerName,
      mobile,
      email: this.newInquiryEmail?.trim() || null,
      gst_number: this.newInquiryGST?.trim() || null,
      address: this.newInquiryAddress?.trim() || null,
      source: this.newInquirySource,
      notes: this.newInquiryNotes?.trim() || null,
    };

    this.api.post<any>('inquiries', inquiryPayload).subscribe({
      next: () => {
        this.notification.success('Inquiry registered successfully!');
        this.showCreateInquiryModal.set(false);
        this.loadInquiries();
        this.resetInquiryForm();
      },
      error: err => this.notification.error(err?.error?.error || err?.error?.message || 'Failed to register inquiry.')
    });
  }

  approveInquiry(inquiryId: number) {
    this.api.post<any>(`inquiries/${inquiryId}/approve`, {}).subscribe({
      next: () => {
        this.notification.success('Inquiry approved & customer added to customers directory!');
        this.loadInquiries();
      },
      error: err => this.notification.error(err?.error?.error || err?.error?.message || 'Failed to approve inquiry.')
    });
  }

  closeInquiry(inquiryId: number) {
    this.dialogs.confirm({
      title: 'Close inquiry?',
      message: 'Close this inquiry? Auto reminder emails will be stopped.',
      confirmText: 'Close inquiry',
      tone: 'warning',
      icon: 'cancel',
    }).subscribe((ok) => {
      if (!ok) return;
      this.api.post<any>(`inquiries/${inquiryId}/close`, {}).subscribe({
        next: () => {
          this.notification.success('Inquiry closed. No further auto emails will be sent.');
          this.loadInquiries();
        },
        error: err => this.notification.error(err?.error?.error || 'Failed to close inquiry.')
      });
    });
  }

  reopenInquiry(inquiryId: number) {
    this.api.patch<any>(`inquiries/${inquiryId}/status`, { status: 'Received' }).subscribe({
      next: () => {
        this.notification.success('Inquiry re-opened.');
        this.loadInquiries();
      },
      error: err => this.notification.error(err?.error?.error || 'Failed to re-open inquiry.')
    });
  }

  sendQuotationEmail(inquiry: InquiryItem, drawing: InquiryDrawing) {
    const recipientEmail = inquiry.customer?.email || inquiry.email;
    if (!recipientEmail) {
      this.notification.error('No email address found. Add an email to the customer record first.');
      return;
    }

    this.dialogs.confirm({
      title: 'Send quotation?',
      message: `Send quotation email to ${recipientEmail}?`,
      confirmText: 'Send email',
      tone: 'success',
      icon: 'forward_to_inbox',
    }).subscribe((ok) => {
      if (!ok) return;

      this.sendingQuotationEmail.set(true);
      this.api.post<any>(`inquiries/${inquiry.id}/send-quotation`, {
        drawing_id:    drawing.id,
        estimation_id: drawing.latest_estimation?.id ?? null,
      }).subscribe({
        next: res => {
          this.sendingQuotationEmail.set(false);
          this.notification.success(`Quotation email sent to ${res.recipientEmail}`);
          this.loadInquiries();
        },
        error: err => {
          this.sendingQuotationEmail.set(false);
          this.notification.error(err?.error?.error || 'Failed to send quotation email.');
        }
      });
    });
  }

  resetInquiryForm() {
    this.newInquiryCompany = '';
    this.newInquiryCustomerName = '';
    this.newInquiryMobile = '';
    this.newInquiryEmail = '';
    this.newInquiryGST = '';
    this.newInquiryAddress = '';
    this.newInquirySource = 'Manual';
    this.newInquiryNotes = '';
  }

  triggerUpload(inquiryId: number) {
    this.activeUploadInquiryId = inquiryId;
    const input = document.getElementById('drawingFileInput') as HTMLInputElement;
    if (input) {
      input.click();
    }
  }

  onFileSelected(event: any) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file || !this.activeUploadInquiryId) return;

    const uploadInquiryId = this.activeUploadInquiryId;
    const formData = new FormData();
    formData.append('file', file);
    formData.append('inquiry_id', String(uploadInquiryId));
    formData.append('filename', file.name);
    formData.append('file_type', file.name.split('.').pop()?.toUpperCase() || 'DXF');
    formData.append('version', '1');

    this.api.uploadFile<InquiryDrawing>('inquiries/drawings/upload', formData).subscribe({
      next: (drawing) => {
        this.notification.success('Drawing file uploaded successfully!');
        this.attachDrawingToOpenInquiry(uploadInquiryId, drawing);
        this.loadInquiries();
        this.activeUploadInquiryId = null;
        input.value = '';
      },
      error: () => {
        this.notification.error('Drawing upload failed.');
        input.value = '';
      }
    });
  }

  private attachDrawingToOpenInquiry(inquiryId: number, drawing: InquiryDrawing) {
    const current = this.selectedDetailInquiry();
    if (!current || current.id !== inquiryId || !drawing?.id) return;

    const drawings = [...(current.drawings || [])];
    if (!drawings.some(d => d.id === drawing.id)) {
      drawings.push(drawing);
    }
    this.selectedDetailInquiry.set({ ...current, drawings });
  }

  private syncOpenInquiry(list: InquiryItem[]) {
    const current = this.selectedDetailInquiry();
    if (!current) return;
    const updated = list.find(i => i.id === current.id);
    if (updated) {
      this.selectedDetailInquiry.set(updated);
    }
  }

  approveDrawing(drawingId: number) {
    this.api.post<any>(`inquiries/drawings/${drawingId}/approve`, {}).subscribe({
      next: () => {
        this.notification.success('Drawing approved for manufacture!');
        this.loadInquiries();
      },
      error: () => this.notification.error('Failed to approve drawing.')
    });
  }

  activeEstimatorDrawing() {
    if (!this.activeEstimatorInquiryId() || !this.activeEstimatorDrawingId()) return null;
    const inq = this.inquiries().find(i => i.id === this.activeEstimatorInquiryId());
    return inq?.drawings?.find(d => d.id === this.activeEstimatorDrawingId()) || null;
  }

  openEstimator(inquiryId: number, drawingId: number) {
    this.activeEstimatorInquiryId.set(inquiryId);
    this.activeEstimatorDrawingId.set(drawingId);

    const inq = this.inquiries().find(i => i.id === inquiryId);
    const draw = inq?.drawings?.find(d => d.id === drawingId);

    if (draw?.latest_estimation) {
      this.calculations.set({
        ...draw.latest_estimation
      });
      if (draw.latest_estimation.profit_margin_pct) {
        this.estMargin = draw.latest_estimation.profit_margin_pct;
      }
    } else {
      this.calculations.set(null);
    }
  }

  /** Click on inquiry code → open estimator for first drawing, or toggle off if same inquiry already active */
  openDetailDrawer(inq: InquiryItem) {
    this.selectedDetailInquiry.set(inq);
    this.isDetailDrawerOpen.set(true);
    this.isEstimatorDrawerOpen.set(false);
    this.resetInquiryReport(inq);
  }

  onInquiryReportSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files && input.files[0] ? input.files[0] : null;
    this.setInquiryReport(file);
    this.inquiryQuote.set(null);
  }

  openInquiryReport() {
    if (!this.inquiryReportUrl) return;
    window.open(this.inquiryReportUrl, '_blank', 'noopener');
  }

  removeInquiryReport(input: HTMLInputElement) {
    this.setInquiryReport(null);
    this.inquiryQuote.set(null);
    input.value = '';
  }

  calculateInquiryQuotation() {
    const inquiry = this.selectedDetailInquiry();
    if (!inquiry || !this.inquiryReportFile) {
      this.notification.error('Upload the production report.');
      return;
    }
    const body = new FormData();
    body.append('file', this.inquiryReportFile);
    body.append('cutting_rate', this.inquiryCuttingRate || '');
    body.append('bending_cost', String(Number(this.inquiryBendingCost) || 0));
    body.append('customer_provides_material', this.inquiryCustomerMaterial ? 'true' : 'false');
    this.inquiryQuoteCalculating.set(true);
    this.api.uploadFile<{
      id: number;
      quotation_number: string;
      taxable_amount: number;
      grand_total: number;
      material_weight_kg: number | null;
      material_cost: number | null;
      cutting_cost: number | null;
      punch_cost: number | null;
    }>(`inquiries/${inquiry.id}/production-quotation`, body).subscribe({
      next: (quote) => {
        this.inquiryQuoteCalculating.set(false);
        this.inquiryQuote.set(quote);
        this.notification.success(`Quotation ${quote.quotation_number} is ready.`);
      },
      error: (err) => {
        this.inquiryQuoteCalculating.set(false);
        this.notification.error(err?.error?.error || 'Could not calculate the quotation from this report.');
      },
    });
  }

  openInquiryQuotation() {
    const quote = this.inquiryQuote();
    if (!quote) return;
    this.router.navigate(['/quotations', quote.id, 'print']);
  }

  private resetInquiryReport(inq: InquiryItem) {
    this.setInquiryReport(null);
    this.inquiryQuote.set(null);
    this.inquiryBendingCost = 0;
    this.inquiryCustomerMaterial = false;
    const rate = inq.customer?.cutting_rate;
    this.inquiryCuttingRate = rate != null && rate !== '' ? String(rate) : '';
  }

  private setInquiryReport(file: File | null) {
    if (this.inquiryReportUrl) {
      URL.revokeObjectURL(this.inquiryReportUrl);
      this.inquiryReportUrl = null;
    }
    this.inquiryReportFile = file;
    this.inquiryReportLabel.set(file?.name || '');
    if (file) {
      this.inquiryReportUrl = URL.createObjectURL(file);
    }
  }

  closeDetailDrawer() {
    this.isDetailDrawerOpen.set(false);
    this.selectedDetailInquiry.set(null);
  }

  openEstimatorDrawer(inq: InquiryItem, draw: InquiryDrawing | null = null) {
    this.isEstimatorDrawerOpen.set(true);
    this.isDetailDrawerOpen.set(false);
    if (!this.selectedDetailInquiry()) {
      this.selectedDetailInquiry.set(inq);
    }
    
    // Pick the given drawing or first drawing available
    const targetDraw = draw ?? inq.drawings?.[0] ?? null;

    this.activeEstimatorInquiryId.set(inq.id);
    this.activeEstimatorDrawingId.set(targetDraw?.id ?? null);

    if (targetDraw?.latest_estimation) {
      this.calculations.set({ ...targetDraw.latest_estimation });
      if (targetDraw.latest_estimation.profit_margin_pct) {
        this.estMargin = targetDraw.latest_estimation.profit_margin_pct;
      }
    } else {
      this.calculations.set(null);
    }
  }

  closeEstimatorDrawer() {
    this.isEstimatorDrawerOpen.set(false);
    this.activeEstimatorInquiryId.set(null);
    this.activeEstimatorDrawingId.set(null);
    this.calculations.set(null);
    if (this.selectedDetailInquiry()) {
      this.isDetailDrawerOpen.set(true);
    }
  }

  selectInquiryEstimator(inq: InquiryItem) {
    // Toggle off if already selected
    if (this.activeEstimatorInquiryId() === inq.id) {
      this.activeEstimatorInquiryId.set(null);
      this.activeEstimatorDrawingId.set(null);
      this.calculations.set(null);
      return;
    }

    // Pick the first drawing available
    const firstDraw = inq.drawings?.[0] ?? null;

    this.activeEstimatorInquiryId.set(inq.id);
    this.activeEstimatorDrawingId.set(firstDraw?.id ?? null);

    if (firstDraw?.latest_estimation) {
      this.calculations.set({ ...firstDraw.latest_estimation });
      if (firstDraw.latest_estimation.profit_margin_pct) {
        this.estMargin = firstDraw.latest_estimation.profit_margin_pct;
      }
    } else {
      this.calculations.set(null);
    }
  }

  viewQuotationModal(inquiry: InquiryItem, drawing: InquiryDrawing) {
    this.selectedQuotationInquiry.set(inquiry);
    this.selectedQuotationDrawing.set(drawing);
    this.selectedQuotationData.set(drawing.latest_estimation || null);
    this.showQuotationModal.set(true);
  }

  viewActiveQuotationModal() {
    const inq = this.inquiries().find(i => i.id === this.activeEstimatorInquiryId());
    const draw = this.activeEstimatorDrawing();
    if (inq && draw) {
      this.selectedQuotationInquiry.set(inq);
      this.selectedQuotationDrawing.set(draw);
      this.selectedQuotationData.set(this.calculations() || draw.latest_estimation);
      this.showQuotationModal.set(true);
    }
  }

  copyQuotationSummary() {
    const inq = this.selectedQuotationInquiry() || this.inquiries().find(i => i.id === this.activeEstimatorInquiryId());
    const draw = this.selectedQuotationDrawing() || this.activeEstimatorDrawing();
    const data = this.selectedQuotationData() || this.calculations();
    if (!data) return;

    const text = `*QUOTATION ESTIMATE*
Reference: ${data.estimation_code || 'EST-PROFORMA'}
Customer: ${this.privacy.label(inq?.customer?.company_name || inq?.company_name || inq?.customer_name || 'Client')}
Drawing: ${draw?.drawing_code || ''} (${draw?.filename || ''})

- Material Cost: ₹${data.material_cost}
- Cutting Cost: ₹${data.cutting_cost}
- Bending Cost: ₹${data.bending_cost}
- Machine/Labour: ₹${data.machine_cost || data.labour_cost || 0}
- Overhead: ₹${data.overhead_cost || 0}
----------------------------------
Total Cost: ₹${Number(data.total_estimated_cost).toFixed(2)}
*Final Quoted Price: ₹${Number(data.quoted_price).toFixed(2)}*

JM Laser ERP`;

    navigator.clipboard.writeText(text).then(() => {
      this.notification.success('Quotation summary copied to clipboard!');
    }).catch(() => {
      this.notification.info('Quotation summary ready.');
    });
  }

  printQuotation() {
    const printArea = document.getElementById('printableQuotation');
    if (!printArea) {
      window.print();
      return;
    }

    const printWindow = window.open('', '_blank', 'width=900,height=1100');
    if (!printWindow) {
      window.print();
      return;
    }

    const styles = Array.from(document.querySelectorAll('link[rel="stylesheet"], style'))
      .map((el) => el.outerHTML)
      .join('\n');
    const title = this.selectedQuotationData()?.estimation_code || 'Quotation';

    printWindow.document.open();
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>${title}</title>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1">
          ${styles}
          <style>
            @page { size: A4 portrait; margin: 12mm; }
            html, body {
              background: #ffffff !important;
              color: #000000 !important;
              margin: 0 !important;
              padding: 0 !important;
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
            }
            body { padding: 8mm; }
            .inquiry-quotation-overlay,
            .no-print { display: none !important; }
          </style>
        </head>
        <body>
          ${printArea.outerHTML}
          <script>
            window.onload = function() {
              window.focus();
              setTimeout(function() {
                window.print();
                window.close();
              }, 250);
            };
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  }

  calculateCost() {
    if (!this.activeEstimatorInquiryId() || !this.activeEstimatorDrawingId()) return;

    const payload = {
      inquiry_id: this.activeEstimatorInquiryId(),
      drawing_id: this.activeEstimatorDrawingId(),
      weight_kg: this.estWeight,
      material_rate_per_kg: this.estMaterialRate,
      cut_length_m: this.estCutLength,
      cutting_rate_per_m: this.estCuttingRate,
      bend_count: this.estBends,
      bending_rate_per_stroke: this.estBendingRate,
      machine_hours: this.estHours,
      profit_margin_pct: this.estMargin
    };

    this.api.post<any>('inquiries/estimations/calculate', payload).subscribe({
      next: res => {
        this.notification.success('Cost estimation calculated!');
        this.calculations.set(res.calculations);
        this.loadInquiries(); // Reload inquiry status and drawings
      },
      error: () => this.notification.error('Failed to run estimations.')
    });
  }
}
