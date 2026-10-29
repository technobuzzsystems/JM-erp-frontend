import { Component, inject, signal, OnInit, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import { DialogService } from '../../core/services/dialog.service';
import { RouterLink, Router } from '@angular/router';
import { DatePipe } from '@angular/common';
import { StockStartDialogComponent, CuttingStartConfirm } from '../../shared/components/stock-start-dialog/stock-start-dialog.component';
import { CustomerNamePipe } from '../../core/pipes/customer-name.pipe';
import { qcInspectionState, qcReportState, hasOpenRemainingCuttingQc, needsNewCuttingQualityReport, QcStepState } from '../../features/job-card/models/job-card.model';

interface JobCard {
  id: number;
  job_number: string;
  customer_name: string;
  status: string;
  material_name: string;
  thickness: string;
  thickness_mm?: number;
  priority: string;
  cutting_started_at?: string;
  bending_started_at?: string;
  cutting_completed_at?: string;
  bending_completed_at?: string;
  created_at: string;
  with_material?: boolean;
  inventory_deducted?: boolean;
  inventory_deducted_qty?: number;
  sheet_stock?: {
    customer_material?: boolean;
    required: number;
    available: number | null;
    sufficient: boolean;
  };
  qc_rework?: {
    id: number;
    stage: string;
    material_source: 'Scrap' | 'Fresh Sheet';
    rework_qty: number;
    reason?: string | null;
    status: string;
    requires_fresh_sheet?: boolean;
    requires_scrap?: boolean;
  };
  [key: string]: any;
}

interface WorkflowStats {
  pending: number;
  inProgress: number;
  completed: number;
  stopped: number;
}

@Component({
  selector: 'app-operator-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink, DatePipe, StockStartDialogComponent, CustomerNamePipe],
  template: `
    <div class="space-y-6 pb-12">
      <!-- Top Production Summary -->
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-4">
        <div class="bg-white rounded-xl p-3 border border-gray-200 shadow-sm relative overflow-hidden group hover:shadow-md transition-shadow">
          <div class="absolute -right-3 -top-3 w-12 h-12 bg-blue-500/10 rounded-full group-hover:scale-150 transition-transform duration-500"></div>
          <div class="flex justify-between items-start relative z-10">
            <div>
              <p class="text-[9px] font-bold text-gray-500 uppercase tracking-wider mb-0.5">Assigned</p>
              <h3 class="text-2xl font-bold text-gray-900 leading-none">{{ stats().pending < 10 ? '0' + stats().pending : stats().pending }}</h3>
            </div>
            <span class="material-symbols-outlined text-blue-500 text-xl">assignment</span>
          </div>
        </div>

        <div class="bg-white rounded-xl p-3 border border-gray-200 shadow-sm relative overflow-hidden group hover:shadow-md transition-shadow">
          <div class="absolute -right-3 -top-3 w-12 h-12 bg-amber-500/10 rounded-full group-hover:scale-150 transition-transform duration-500"></div>
          <div class="flex justify-between items-start relative z-10">
            <div>
              <p class="text-[9px] font-bold text-gray-500 uppercase tracking-wider mb-0.5">In Progress</p>
              <h3 class="text-2xl font-bold text-gray-900 leading-none">{{ stats().inProgress < 10 ? '0' + stats().inProgress : stats().inProgress }}</h3>
            </div>
            <span class="material-symbols-outlined text-amber-500 text-xl">precision_manufacturing</span>
          </div>
        </div>

        <div class="bg-white rounded-xl p-3 border border-gray-200 shadow-sm relative overflow-hidden group hover:shadow-md transition-shadow">
          <div class="absolute -right-3 -top-3 w-12 h-12 bg-emerald-500/10 rounded-full group-hover:scale-150 transition-transform duration-500"></div>
          <div class="flex justify-between items-start relative z-10">
            <div>
              <p class="text-[9px] font-bold text-gray-500 uppercase tracking-wider mb-0.5">Completed Today</p>
              <h3 class="text-2xl font-bold text-gray-900 leading-none">{{ stats().completed < 10 ? '0' + stats().completed : stats().completed }}</h3>
            </div>
            <span class="material-symbols-outlined text-emerald-500 text-xl">task_alt</span>
          </div>
        </div>

        <div class="bg-white rounded-xl p-3 border border-gray-200 shadow-sm relative overflow-hidden group hover:shadow-md transition-shadow">
          <div class="absolute -right-3 -top-3 w-12 h-12 bg-red-500/10 rounded-full group-hover:scale-150 transition-transform duration-500"></div>
          <div class="flex justify-between items-start relative z-10">
            <div>
              <p class="text-[9px] font-bold text-gray-500 uppercase tracking-wider mb-0.5">Stopped / Hold</p>
              <h3 class="text-2xl font-bold text-gray-900 leading-none">{{ stats().stopped < 10 ? '0' + stats().stopped : stats().stopped }}</h3>
            </div>
            <span class="material-symbols-outlined text-red-500 text-xl">error</span>
          </div>
        </div>
      </div>

      <!-- Current Active Job -->
      @if (currentJob()) {
        <section class="bg-gradient-to-r from-blue-50 to-indigo-50/30 rounded-[20px] border border-blue-200 shadow-sm overflow-hidden border-l-4 border-l-blue-600">
          <div class="px-6 py-4 border-b border-blue-100 flex justify-between items-center bg-white/50">
            <h3 class="font-bold text-blue-900 flex items-center gap-2">
              <span class="material-symbols-outlined text-blue-600 animate-pulse">play_circle</span>
              CURRENT JOB
            </h3>
            <span class="bg-blue-600 text-white text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wide shadow-sm shadow-blue-600/30">In Progress</span>
          </div>
          <div class="p-6">
            <div class="flex flex-col lg:flex-row gap-6 justify-between items-start lg:items-center">
              <div class="space-y-2">
                <div class="flex items-center gap-3">
                  <a [routerLink]="['/job-cards', currentJob()?.id]" class="text-xl font-mono font-black text-emerald-700 hover:text-emerald-800 hover:underline">{{ currentJob()?.job_number }}</a>
                  <span class="text-sm font-bold text-gray-600 bg-white px-2 py-0.5 rounded shadow-sm border border-gray-200">{{ currentJob()?.customer_name | customerName }}</span>
                  @if (currentJob()?.priority === 'Urgent' || currentJob()?.priority === 'High') {
                    <span class="px-2 py-0.5 rounded text-[10px] font-bold bg-red-100 text-red-700 border border-red-200 uppercase">{{ currentJob()?.priority }}</span>
                  }
                </div>
                <div class="flex flex-wrap items-center gap-4 text-sm text-gray-600 font-medium pt-2">
                  <span class="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-md border border-gray-200 shadow-sm"><span class="material-symbols-outlined text-[16px] text-gray-400">layers</span> {{ currentJob()?.material_name }} • {{ currentJob()?.thickness }}</span>
                  @if (activeWorkflow() === 'cutting') {
                    <span class="flex items-center gap-1.5 bg-indigo-50 text-indigo-700 font-bold px-2.5 py-1 rounded-md border border-indigo-200 shadow-sm">
                      <span class="material-symbols-outlined text-[16px]">repeat</span> {{ currentJob()?.['cutting_repetition_cycles'] || 1 }}x Cycles
                    </span>
                  }
                  <span class="flex items-center gap-1.5"><span class="material-symbols-outlined text-[16px] text-gray-400">schedule</span> Started {{ getStartTime(currentJob()!) | date:'shortTime' }}</span>
                </div>
              </div>
              <div class="flex flex-wrap gap-3">
                <a [routerLink]="['/job-cards', currentJob()?.id]" class="px-5 py-2.5 bg-white text-gray-700 text-sm font-bold rounded-xl border border-gray-300 hover:bg-gray-50 transition-colors shadow-sm flex items-center gap-2">
                  <span class="material-symbols-outlined text-[18px]">visibility</span> View Job Card
                </a>
                @if (canRollbackCutting(currentJob()!)) {
                  <button (click)="openRollbackDialog(currentJob()!)" class="px-5 py-2.5 bg-amber-50 text-amber-700 text-sm font-bold rounded-xl border border-amber-200 hover:bg-amber-100 transition-colors shadow-sm flex items-center gap-2">
                    <span class="material-symbols-outlined text-[18px]">undo</span> Roll Back
                  </button>
                }
                @if (canStopJob(currentJob()!)) {
                  <button (click)="stopJob(currentJob()!)" class="px-5 py-2.5 bg-red-50 text-red-700 text-sm font-bold rounded-xl border border-red-200 hover:bg-red-100 transition-colors shadow-sm flex items-center gap-2">
                    <span class="material-symbols-outlined text-[18px]">pause</span> Stop
                  </button>
                }
                @if (canComplete()) {
                  <button (click)="completeJob(currentJob()!)" class="px-6 py-2.5 bg-emerald-600 text-white text-sm font-bold rounded-xl shadow-md shadow-emerald-600/20 hover:bg-emerald-500 transition-all hover:-translate-y-0.5 flex items-center gap-2">
                    <span class="material-symbols-outlined text-[18px]">check_circle</span> Complete Job
                  </button>
                }
              </div>
            </div>
          </div>
        </section>
      }

      <div class="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <!-- My Job Queue -->
        <div class="xl:col-span-2 space-y-4">
          <section class="bg-white rounded-[20px] border border-gray-200 shadow-sm overflow-hidden">
            <div class="px-6 py-4 border-b border-gray-200 flex justify-between items-center bg-gray-50/80">
              <h3 class="font-bold text-gray-900 flex items-center gap-2">
                <span class="material-symbols-outlined text-emerald-600 bg-emerald-50 p-1 rounded">list_alt</span>
                MY JOB QUEUE
              </h3>
              <a [routerLink]="['/job-cards']" class="text-[13px] font-bold text-emerald-600 hover:text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full">View All Jobs &rarr;</a>
            </div>
            <div class="overflow-x-auto">
              <table class="w-full text-left border-collapse">
                <thead>
                  <tr class="bg-white border-b border-gray-100">
                    <th class="px-6 py-4 text-[10px] font-bold text-gray-500 uppercase tracking-wider">Job Card</th>
                    <th class="px-6 py-4 text-[10px] font-bold text-gray-500 uppercase tracking-wider">Material</th>
                    <th class="px-6 py-4 text-[10px] font-bold text-gray-500 uppercase tracking-wider">Status</th>
                    <th class="px-6 py-4 text-[10px] font-bold text-gray-500 uppercase tracking-wider text-right">Actions</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-gray-100">
                  @for (job of pendingJobs(); track job.id) {
                    <tr class="hover:bg-gray-50/80 transition-colors group">
                      <td class="px-6 py-4">
                        <div class="font-bold text-gray-900 flex items-center gap-2 text-sm">
                          <a [routerLink]="['/job-cards', job.id]" class="font-mono text-xs text-emerald-700 font-bold hover:text-emerald-800 hover:underline">
                            {{ job.job_number }}
                          </a>
                          @if (job.qc_rework) {
                            <span class="px-1.5 py-0.5 rounded text-[9px] font-bold bg-rose-100 text-rose-700 border border-rose-200 uppercase">QC Rework</span>
                          }
                          @if (activeWorkflow() === 'cutting' && (job['cutting_repetition_cycles'] || 1) > 1) {
                            <span class="px-1.5 py-0.5 rounded text-[9px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 uppercase">{{ job['cutting_repetition_cycles'] }}x Cycles</span>
                          }
                          @if (job.priority === 'Urgent' || job.priority === 'High') {
                            <span class="px-1.5 py-0.5 rounded text-[9px] font-bold bg-red-100 text-red-700 border border-red-200 uppercase">{{ job.priority }}</span>
                          }
                        </div>
                        <div class="text-[13px] font-medium text-gray-500 mt-1">{{ job.customer_name | customerName }}</div>
                        @if (job.qc_rework) {
                          <div class="mt-1.5 text-[11px] font-semibold text-rose-700">
                            Remaining {{ job.qc_rework.rework_qty || 'qty' }} pcs ·
                            {{ job.qc_rework.material_source === 'Scrap' ? 'Use scrap (admin)' : 'Use fresh sheet (admin)' }}
                          </div>
                          @if (job.qc_rework.reason) {
                            <div class="text-[10px] text-rose-600 mt-0.5 line-clamp-1" [title]="job.qc_rework.reason">QC: {{ job.qc_rework.reason }}</div>
                          }
                        }
                      </td>
                      <td class="px-6 py-4">
                        <div class="text-[13px] font-bold text-gray-900">{{ job.material_name }}</div>
                        <div class="text-xs font-medium text-gray-500 mt-1 bg-white px-2 py-0.5 rounded border border-gray-100 inline-block">{{ job.thickness_mm }}mm</div>
                        @if (activeWorkflow() === 'cutting' && job.sheet_stock?.customer_material) {
                          <div class="mt-1 text-[9px] font-bold uppercase"
                               [class.text-emerald-700]="job.sheet_stock?.sufficient"
                               [class.text-rose-700]="!job.sheet_stock?.sufficient">
                            Cust stock {{ job.sheet_stock?.available }}/{{ job.sheet_stock?.required }}
                          </div>
                        } @else if (activeWorkflow() === 'cutting' && job.sheet_stock) {
                          <div class="mt-1 text-[9px] font-bold uppercase"
                               [class.text-emerald-700]="job.sheet_stock.sufficient"
                               [class.text-rose-700]="!job.sheet_stock.sufficient">
                            Stock {{ job.sheet_stock.available }}/{{ job.sheet_stock.required }}
                          </div>
                        }
                      </td>
                      <td class="px-6 py-4">
                        <span class="inline-flex items-center px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider"
                              [class.bg-rose-50]="job.qc_rework"
                              [class.text-rose-700]="job.qc_rework"
                              [class.border]="true"
                              [class.border-rose-200]="job.qc_rework"
                              [class.bg-amber-50]="!job.qc_rework"
                              [class.text-amber-700]="!job.qc_rework"
                              [class.border-amber-200]="!job.qc_rework">
                          {{ job.qc_rework ? 'QC Rework' : job.status }}
                        </span>
                      </td>
                      <td class="px-6 py-4 text-right">
                        <div class="flex items-center justify-end gap-2">
                          @if (isQcRole()) {
                            <button (click)="openInspectionMenu(job)" class="px-4 py-2 text-[13px] font-bold text-white bg-emerald-600 rounded-lg hover:bg-emerald-500 transition-colors shadow-sm shadow-emerald-600/20 flex items-center gap-1.5"><span class="material-symbols-outlined text-[16px]">fact_check</span> Start Inspection</button>
                          } @else if (canStart()) {
                            <button (click)="startJob(job)"
                                    title="Start job"
                                    class="px-4 py-2 text-[13px] font-bold text-white bg-emerald-600 rounded-lg hover:bg-emerald-500 transition-colors shadow-sm shadow-emerald-600/20 flex items-center gap-1.5">
                              <span class="material-symbols-outlined text-[16px]">play_arrow</span> Start
                            </button>
                          }
                        </div>
                      </td>
                    </tr>
                  }
                  @if (pendingJobs().length === 0) {
                    <tr>
                      <td colspan="4" class="px-6 py-16 text-center text-gray-500">
                        <div class="w-16 h-16 mx-auto bg-gray-100 rounded-full flex items-center justify-center mb-3">
                          <span class="material-symbols-outlined text-3xl opacity-50">task</span>
                        </div>
                        <p class="font-medium text-gray-900">Your job queue is currently empty.</p>
                        <p class="text-sm mt-1">There are no pending jobs assigned to your workflow.</p>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <!-- Sidebar Section -->
        <div class="space-y-6">
          <section class="bg-white rounded-[20px] border border-gray-200 shadow-sm overflow-hidden relative group">
            <div class="px-6 py-4 border-b border-gray-100 bg-gradient-to-r from-emerald-50 to-transparent">
              <h3 class="text-sm font-bold text-gray-900 flex items-center gap-2">
                <span class="material-symbols-outlined text-emerald-600 text-lg">insights</span>
                TODAY'S PRODUCTION
              </h3>
            </div>
            <div class="p-6 space-y-5">
              <div class="flex justify-between items-center pb-4 border-b border-gray-100">
                <span class="text-sm text-gray-500 font-bold uppercase tracking-wider">Completed Jobs</span>
                <span class="text-xl font-black text-emerald-600">{{ stats().completed < 10 && stats().completed > 0 ? '0' + stats().completed : stats().completed }}</span>
              </div>
              <div class="flex justify-between items-center pb-4 border-b border-gray-100">
                <span class="text-sm text-gray-500 font-bold uppercase tracking-wider">In Progress</span>
                <span class="text-xl font-black text-amber-500">{{ stats().inProgress < 10 && stats().inProgress > 0 ? '0' + stats().inProgress : stats().inProgress }}</span>
              </div>
              <div class="flex justify-between items-center pb-4 border-b border-gray-100">
                <span class="text-sm text-gray-500 font-bold uppercase tracking-wider">Pending Queue</span>
                <span class="text-xl font-black text-blue-600">{{ stats().pending < 10 && stats().pending > 0 ? '0' + stats().pending : stats().pending }}</span>
              </div>
              <div class="flex justify-between items-center">
                <span class="text-sm text-gray-500 font-bold uppercase tracking-wider">Stopped / Hold</span>
                <span class="text-xl font-black text-red-600">{{ stats().stopped < 10 && stats().stopped > 0 ? '0' + stats().stopped : stats().stopped }}</span>
              </div>
            </div>
          </section>


        </div>
      </div>
    </div>
    
    @if (showInspectionMenu()) {
      <div class="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" (click)="closeInspectionMenu()">
        <div class="w-full max-w-md rounded-2xl bg-white shadow-2xl p-6 space-y-5" (click)="$event.stopPropagation()">
          <div>
            <h3 class="text-lg font-bold text-gray-900">Start Inspection</h3>
            <p class="text-xs text-gray-500 mt-1">
              Job {{ selectedJob()?.job_number }} —
              @if (canCreateNewQualityReport()) {
                first quality report is done. Create a new remaining QC report (pass combines, reject needs admin approval again).
              } @else {
                choose one or both reports (both are optional).
              }
            </p>
          </div>

          @if (menuLoading()) {
            <div class="py-6 text-center text-sm text-gray-500">Loading...</div>
          } @else {
            <div class="space-y-3">
              @if (hasPreviousQualityReport() && canCreateNewQualityReport()) {
                <button type="button" (click)="startPreviousQualityReport()"
                        class="w-full flex items-center justify-between gap-3 p-4 rounded-xl border-2 border-gray-200 hover:border-emerald-500 hover:bg-emerald-50/50 transition-all text-left group">
                  <div>
                    <div class="font-bold text-gray-900 group-hover:text-emerald-700">Previous {{ activeWorkflow() === 'cutting-qc' ? 'Cutting' : 'Bending' }} Quality Report</div>
                    <div class="text-xs text-gray-500 mt-0.5">First QC round — view previous details</div>
                  </div>
                  <span class="shrink-0 px-2 py-0.5 text-[10px] font-bold uppercase rounded bg-emerald-100 text-emerald-700">Done</span>
                </button>
                <button type="button" (click)="startRemainingQualityReport()"
                        class="w-full flex items-center justify-between gap-3 p-4 rounded-xl border-2 border-amber-300 hover:border-amber-500 hover:bg-amber-50/50 transition-all text-left group">
                  <div>
                    <div class="font-bold text-gray-900 group-hover:text-amber-800">Create Remaining QC Report</div>
                    <div class="text-xs text-gray-500 mt-0.5">New report for remaining qty. Pass combines with previous; reject repeats admin approval.</div>
                  </div>
                  <span class="shrink-0 px-2 py-0.5 text-[10px] font-bold uppercase rounded bg-amber-100 text-amber-800">Pending</span>
                </button>
              } @else {
                <button type="button" (click)="startQualityCheck()"
                        class="w-full flex items-center justify-between gap-3 p-4 rounded-xl border-2 border-gray-200 hover:border-emerald-500 hover:bg-emerald-50/50 transition-all text-left group">
                  <div>
                    <div class="font-bold text-gray-900 group-hover:text-emerald-700">{{ activeWorkflow() === 'cutting-qc' ? 'Cutting' : 'Bending' }} Quality Report</div>
                    <div class="text-xs text-gray-500 mt-0.5">Verify job qty, material, thickness & actual qty</div>
                  </div>
                  @if (qualityCheckState(); as state) {
                    <span class="shrink-0 px-2 py-0.5 text-[10px] font-bold uppercase rounded"
                          [class.bg-emerald-100]="state === 'done'"
                          [class.text-emerald-700]="state === 'done'"
                          [class.bg-rose-100]="state === 'rejected'"
                          [class.text-rose-700]="state === 'rejected'"
                          [class.bg-amber-100]="state === 'pending'"
                          [class.text-amber-800]="state === 'pending'">
                      {{ state === 'done' ? 'Done' : (state === 'rejected' ? 'Reject' : 'Pending') }}
                    </span>
                  }
                </button>
              }

              <button type="button" (click)="startInspectionReport()"
                      class="w-full flex items-center justify-between gap-3 p-4 rounded-xl border-2 border-gray-200 hover:border-sky-500 hover:bg-sky-50/50 transition-all text-left group">
                <div>
                  <div class="font-bold text-gray-900 group-hover:text-sky-700">{{ activeWorkflow() === 'cutting-qc' ? 'Cutting' : 'Bending' }} Inspection Report</div>
                  <div class="text-xs text-gray-500 mt-0.5">Dimensional & visual inspection form</div>
                </div>
                @if (inspectionState(); as state) {
                  <span class="shrink-0 px-2 py-0.5 text-[10px] font-bold uppercase rounded"
                        [class.bg-sky-100]="state === 'done'"
                        [class.text-sky-700]="state === 'done'"
                        [class.bg-rose-100]="state === 'rejected'"
                        [class.text-rose-700]="state === 'rejected'"
                        [class.bg-amber-100]="state === 'pending'"
                        [class.text-amber-800]="state === 'pending'">
                    {{ state === 'done' ? 'Done' : (state === 'rejected' ? 'Reject' : 'Pending') }}
                  </span>
                }
              </button>
            </div>
          }

          <button type="button" (click)="closeInspectionMenu()"
                  class="w-full py-2.5 rounded-xl border border-gray-200 hover:bg-gray-100 text-sm font-semibold text-gray-700">
            Cancel
          </button>
        </div>
      </div>
    }

    <app-stock-start-dialog
      [job]="startTargetJob()"
      mode="start"
      [loading]="startLoading()"
      (confirmed)="acceptStart($event)"
      (cancelled)="closeStartDialog()">
    </app-stock-start-dialog>

    <app-stock-start-dialog
      [job]="rollbackTargetJob()"
      mode="rollback"
      [loading]="startLoading()"
      (confirmed)="acceptRollback()"
      (cancelled)="closeRollbackDialog()">
    </app-stock-start-dialog>
  `
})
export class OperatorDashboardComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly notification = inject(NotificationService);
  private readonly dialogs = inject(DialogService);
  private readonly router = inject(Router);

  showInspectionMenu = signal(false);
  selectedJob = signal<JobCard | null>(null);
  menuLoading = signal(false);
  qualityCheckState = signal<QcStepState>('pending');
  inspectionState = signal<QcStepState>('pending');

  currentUser = signal<any>(null);
  activeWorkflow = signal<'cutting' | 'bending' | 'cutting-qc' | 'bending-qc' | 'dispatch' | null>(null);

  stats = signal<WorkflowStats>({ pending: 0, inProgress: 0, completed: 0, stopped: 0 });
  pendingJobs = signal<JobCard[]>([]);
  currentJob = signal<JobCard | null>(null);
  recentActivity = signal<JobCard[]>([]);
  startTargetJob = signal<JobCard | null>(null);
  rollbackTargetJob = signal<JobCard | null>(null);
  startLoading = signal(false);

  ngOnInit() {
    const user = this.auth.currentUser();
    this.currentUser.set(user);
    this.determineActiveWorkflow();
    this.loadDashboardData();
  }

  determineActiveWorkflow() {
    // Check permissions to determine which workflow this operator handles
    if (this.auth.hasPermission('production.cutting.manage')) {
      this.activeWorkflow.set('cutting');
    } else if (this.auth.hasPermission('production.bending.manage')) {
      this.activeWorkflow.set('bending');
    } else if (this.auth.hasPermission('production.cutting_qc.manage')) {
      this.activeWorkflow.set('cutting-qc');
    } else if (this.auth.hasPermission('production.bending_qc.manage')) {
      this.activeWorkflow.set('bending-qc');
    } else if (this.auth.hasPermission('production.dispatch.manage')) {
      this.activeWorkflow.set('dispatch');
    } else {
      this.activeWorkflow.set(null);
    }
  }

  displayRole(): string {
    const wf = this.activeWorkflow();
    if (wf === 'cutting') return 'Cutting Operator';
    if (wf === 'bending') return 'Bending Operator';
    if (wf === 'cutting-qc') return 'Cutting Quality Control';
    if (wf === 'bending-qc') return 'Bending Quality Control';
    if (wf === 'dispatch') return 'Dispatch Operator';
    return this.currentUser()?.role || 'Operator';
  }

  getStartTime(job: JobCard): string | Date {
    const wf = this.activeWorkflow();
    if (wf === 'cutting') return job.cutting_started_at || new Date();
    if (wf === 'bending') return job.bending_started_at || new Date();
    return job.created_at;
  }
  
  getLatestTime(job: JobCard): string | Date {
    return job['updated_at'] || job.created_at;
  }
  
  getLatestActivityMessage(job: JobCard): string {
    const status = job.status?.toLowerCase() || '';
    if (status.includes('completed') || status.includes('passed') || status.includes('dispatched')) {
      return 'Operation completed successfully';
    } else if (status.includes('cutting') || status.includes('bending')) {
      return 'Started operation on machine';
    } else if (status.includes('stopped') || status.includes('rejected')) {
      return 'Operation halted/rejected';
    }
    return 'Job status updated';
  }

  canStart(): boolean {
    return !!this.activeWorkflow() && !this.isQcRole();
  }

  canStop(): boolean {
    const wf = this.activeWorkflow();
    return wf === 'cutting' || wf === 'bending';
  }

  canStopJob(job: JobCard): boolean {
    if (this.activeWorkflow() === 'bending') return true;
    if (this.activeWorkflow() !== 'cutting') return false;
    return !job.inventory_deducted;
  }

  canRollbackCutting(job: JobCard): boolean {
    if (this.activeWorkflow() !== 'cutting') return false;
    if (!job?.inventory_deducted) return false;
    return this.auth.hasAnyPermission('jobcards.view_all', 'production.pending.manage', 'sheet_inventory.manage', 'customer_inventory.manage');
  }

  canComplete(): boolean {
    return !!this.activeWorkflow() && !this.isQcRole();
  }

  isQcRole(): boolean {
    const wf = this.activeWorkflow();
    return wf === 'cutting-qc' || wf === 'bending-qc';
  }

  loadDashboardData() {
    const wf = this.activeWorkflow();
    if (!wf) return;

    // Based on backend endpoints
    const endpoint = `job-cards/${wf}-workflow`;
    const inProgressTab = wf.includes('qc') ? 'pending' : 'in_progress';
    const pendingTab = 'pending';
    const stoppedTab = wf.includes('qc') ? 'rejected' : 'stopped';
    const completedTab = wf === 'dispatch' ? 'dispatched' : (wf.includes('qc') ? 'passed' : 'completed');

    // Reset stats
    this.stats.set({ pending: 0, inProgress: 0, completed: 0, stopped: 0 });
    let activityPool: JobCard[] = [];

    // Fetch Pending
    this.api.get<any>(endpoint, { tab: pendingTab, limit: 10 }).subscribe({
      next: (res) => {
        this.pendingJobs.set(res.jobCards);
        this.stats.update(s => ({ ...s, pending: res.total }));
        activityPool = [...activityPool, ...res.jobCards];
        this.updateActivity(activityPool);
      }
    });

    // Fetch In Progress
    this.api.get<any>(endpoint, { tab: inProgressTab, limit: 5 }).subscribe({
      next: (res) => {
        if (res.jobCards.length > 0 && !wf.includes('qc')) {
          this.currentJob.set(res.jobCards[0]);
        } else {
          this.currentJob.set(null);
        }
        this.stats.update(s => ({ ...s, inProgress: res.total }));
        activityPool = [...activityPool, ...res.jobCards];
        this.updateActivity(activityPool);
      }
    });

    // Fetch Completed
    if (completedTab) {
      this.api.get<any>(endpoint, { tab: completedTab, limit: 5 }).subscribe({
        next: (res) => {
          this.stats.update(s => ({ ...s, completed: res.total }));
          activityPool = [...activityPool, ...res.jobCards];
          this.updateActivity(activityPool);
        }
      });
    }

    // Fetch Stopped/Rejected
    if (stoppedTab) {
      this.api.get<any>(endpoint, { tab: stoppedTab, limit: 5 }).subscribe({
        next: (res) => {
          this.stats.update(s => ({ ...s, stopped: res.total }));
          activityPool = [...activityPool, ...res.jobCards];
          this.updateActivity(activityPool);
        }
      });
    }
  }
  
  private updateActivity(jobs: JobCard[]) {
    // Sort by updated_at desc and take top 4
    const sorted = jobs.sort((a, b) => new Date(b['updated_at'] || 0).getTime() - new Date(a['updated_at'] || 0).getTime());
    
    // Deduplicate
    const unique = [];
    const ids = new Set();
    for (const job of sorted) {
      if (!ids.has(job.id)) {
        ids.add(job.id);
        unique.push(job);
      }
    }
    
    this.recentActivity.set(unique.slice(0, 4));
  }

  startJob(job: JobCard) {
    const actionMap: any = {
      'cutting': 'start_cutting',
      'bending': 'start_bending'
    };
    
    const action = actionMap[this.activeWorkflow() || ''];
    if (!action) {
      this.notification.error('Starting job is not supported for this role from the dashboard.');
      return;
    }

    if (action === 'start_cutting') {
      this.startTargetJob.set(job);
      return;
    }

    this.dialogs.confirm({
      title: job.qc_rework ? 'Start QC rework' : 'Start job',
      message: job.qc_rework
        ? `Start QC rework for ${job.job_number}? Remaining ${job.qc_rework.rework_qty || 'qty'} pcs.`
        : `Start ${job.job_number}?`,
      confirmText: 'Start',
      cancelText: 'Cancel',
      tone: 'success',
      icon: 'play_circle',
    }).subscribe((ok) => {
      if (!ok) return;
      this.api.put(`job-cards/${job.id}/workflow`, { action }).subscribe({
        next: () => {
          this.notification.success('Job started successfully');
          this.loadDashboardData();
        },
        error: (err) => {
          this.notification.error(err.error?.error || 'Failed to start job');
        }
      });
    });
  }

  closeStartDialog(): void {
    this.startTargetJob.set(null);
  }

  acceptStart(result: CuttingStartConfirm): void {
    const job = this.startTargetJob();
    if (!job) return;
    this.startLoading.set(true);
    this.api.put(`job-cards/${job.id}/workflow`, {
      action: 'start_cutting',
      num_of_sheets: result?.use_scrap ? undefined : (Number(result?.num_of_sheets) || 1),
      use_scrap: Boolean(result?.use_scrap),
    }).subscribe({
      next: () => {
        this.notification.success(
          result?.use_scrap
            ? 'Job started using scrap. Inventory was not deducted.'
            : 'Job started and matching sheet stock deducted'
        );
        this.startLoading.set(false);
        this.closeStartDialog();
        this.loadDashboardData();
      },
      error: (err) => {
        this.startLoading.set(false);
        this.notification.error(err.error?.error || 'Failed to start job');
      }
    });
  }

  openRollbackDialog(job: JobCard): void {
    this.rollbackTargetJob.set(job);
  }

  closeRollbackDialog(): void {
    this.rollbackTargetJob.set(null);
  }

  acceptRollback(): void {
    const job = this.rollbackTargetJob();
    if (!job) return;
    this.startLoading.set(true);
    this.api.put(`job-cards/${job.id}/workflow`, { action: 'rollback_cutting' }).subscribe({
      next: () => {
        this.notification.success('Cutting rolled back and deducted sheets restored to inventory');
        this.startLoading.set(false);
        this.closeRollbackDialog();
        this.loadDashboardData();
      },
      error: (err) => {
        this.startLoading.set(false);
        this.notification.error(err.error?.error || 'Failed to roll back cutting');
      }
    });
  }

  stopJob(job: JobCard) {
    if (this.activeWorkflow() === 'cutting' && !this.canStopJob(job)) {
      this.notification.error('This job cannot be stopped or held because sheet stock has already been deducted. Ask an administrator to roll it back if needed.');
      return;
    }
    const actionMap: any = {
      'cutting': 'pause_cutting',
      'bending': 'pause_bending'
    };
    
    const action = actionMap[this.activeWorkflow() || ''];
    if (!action) return;

    const reason$ = this.dialogs.prompt({
      title: 'Stop job',
      message: `Please enter a reason for stopping ${job.job_number}.`,
      confirmText: 'Stop job',
      cancelText: 'Cancel',
      tone: 'warning',
      icon: 'pause_circle',
      promptLabel: 'Reason',
      promptPlaceholder: 'e.g. Machine issue, waiting for material...',
    });

    reason$.subscribe((reason) => {
      if (reason === null) return;

      this.api.put(`job-cards/${job.id}/workflow`, { 
        action,
        pause_reason: 'Other',
        pause_reason_note: reason || 'Other'
      }).subscribe({
        next: () => {
          this.notification.success('Job stopped');
          this.loadDashboardData();
        },
        error: (err) => {
          this.notification.error(err.error?.error || 'Failed to stop job');
        }
      });
    });
  }

  completeJob(job: JobCard) {
    const actionMap: any = {
      'cutting': 'complete_cutting',
      'bending': 'complete_bending',
      'cutting-qc': 'pass_cutting_qc',
      'bending-qc': 'pass_bending_qc',
      'dispatch': 'complete_job'
    };
    
    const action = actionMap[this.activeWorkflow() || ''];
    if (!action) return;

    if (action === 'complete_bending' || action === 'complete_cutting') {
      const isCutting = action === 'complete_cutting';
      const cycles = Math.max(1, Number(job?.['cutting_repetition_cycles']) || 1);
      const message = isCutting && cycles > 1
        ? `Confirm all ${cycles} cutting repetition cycle(s) on the sheet have finished and mark ${job.job_number} as cutting complete?`
        : `Mark ${job.job_number} as completed?`;
      this.dialogs.confirmWithCheckbox({
        title: 'Complete job',
        message,
        confirmText: 'Complete',
        cancelText: 'Cancel',
        tone: 'success',
        icon: 'task_alt',
        checkboxLabel: isCutting ? 'Send Cutting Complete Email to Customer' : 'Send Production Complete Email to Customer',
        checkboxDefault: true
      }).subscribe((result) => {
        if (!result || !result.confirmed) return;
        const payload: any = { action, sendEmail: result.checked };
        if (isCutting) {
          payload.completed_cycles = cycles;
        }
        this.api.put(`job-cards/${job.id}/workflow`, payload).subscribe({
          next: () => {
            this.notification.success('Job marked as completed');
            this.loadDashboardData();
          },
          error: (err) => {
            this.notification.error(err.error?.error || 'Failed to complete job');
          }
        });
      });
      return;
    }

    this.dialogs.confirm({
      title: 'Complete job',
      message: `Mark ${job.job_number} as completed?`,
      confirmText: 'Complete',
      cancelText: 'Cancel',
      tone: 'success',
      icon: 'task_alt',
    }).subscribe((ok) => {
      if (!ok) return;
      this.api.put(`job-cards/${job.id}/workflow`, { action }).subscribe({
        next: () => {
          this.notification.success('Job marked as completed');
          this.loadDashboardData();
        },
        error: (err) => {
          this.notification.error(err.error?.error || 'Failed to complete job');
        }
      });
    });
  }

  openInspectionMenu(job: JobCard): void {
    this.selectedJob.set(job);
    this.showInspectionMenu.set(true);
    this.menuLoading.set(true);

    const wf = this.activeWorkflow();
    const kind = wf === 'bending-qc' ? 'bending' : 'cutting';
    this.qualityCheckState.set(qcReportState(job, kind));

    this.api.get<any>(`job-cards/${job.id}`).subscribe({
      next: (fullJob) => {
        const current = fullJob || job;
        this.selectedJob.set(current);
        this.qualityCheckState.set(qcReportState(current, kind));
        this.api.get<any[]>(`job-cards/${job.id}/qc-inspections`).subscribe({
          next: (inspections) => {
            const inspectionType = kind === 'cutting' ? 'Cutting' : 'Bending';
            const inspection = (inspections || []).find((item) => item.inspection_type === inspectionType);
            this.inspectionState.set(qcInspectionState(current, kind, inspection));
            this.menuLoading.set(false);
          },
          error: () => {
            this.inspectionState.set(qcInspectionState(current, kind, null));
            this.menuLoading.set(false);
          },
        });
      },
      error: () => {
        this.inspectionState.set(qcInspectionState(job, kind, null));
        this.menuLoading.set(false);
      },
    });
  }

  closeInspectionMenu(): void {
    this.showInspectionMenu.set(false);
    this.selectedJob.set(null);
  }

  startQualityCheck(): void {
    const job = this.selectedJob();
    if (!job) return;
    const remaining = this.activeWorkflow() === 'cutting-qc' && needsNewCuttingQualityReport(job);
    this.closeInspectionMenu();
    const type = this.activeWorkflow() === 'cutting-qc' ? 'cutting-quality-check' : 'bending-quality-check';
    this.router.navigate(
      ['/production/job-cards', job.id, type],
      remaining ? { queryParams: { round: 'new' } } : {},
    );
  }

  startPreviousQualityReport(): void {
    const job = this.selectedJob();
    if (!job) return;
    this.closeInspectionMenu();
    const type = this.activeWorkflow() === 'cutting-qc' ? 'cutting-quality-check' : 'bending-quality-check';
    this.router.navigate(['/production/job-cards', job.id, type]);
  }

  startRemainingQualityReport(): void {
    const job = this.selectedJob();
    if (!job) return;
    this.closeInspectionMenu();
    const type = this.activeWorkflow() === 'cutting-qc' ? 'cutting-quality-check' : 'bending-quality-check';
    this.router.navigate(
      ['/production/job-cards', job.id, type],
      { queryParams: { round: 'new' } },
    );
  }

  hasPreviousQualityReport(): boolean {
    return Boolean(this.selectedJob()?.['cutting_qc_quality_check_at']);
  }

  hasRemainingQualityReport(): boolean {
    return this.canCreateNewQualityReport();
  }

  canCreateNewQualityReport(): boolean {
    const job = this.selectedJob();
    if (!job) return false;
    if (this.activeWorkflow() === 'cutting-qc') {
      return needsNewCuttingQualityReport(job);
    }
    return hasOpenRemainingCuttingQc(job);
  }

  startInspectionReport(): void {
    const job = this.selectedJob();
    if (!job) return;
    this.closeInspectionMenu();
    const type = this.activeWorkflow() === 'cutting-qc' ? 'cutting-qc' : 'bending-qc';
    this.router.navigate(['/production/job-cards', job.id, type]);
  }
}
