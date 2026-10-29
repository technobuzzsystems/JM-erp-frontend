import { Component, OnDestroy, OnInit, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subject, debounceTime, switchMap, takeUntil } from 'rxjs';
import { AuthService } from '../../../../core/services/auth.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { DialogService } from '../../../../core/services/dialog.service';
import { ApiService } from '../../../../core/services/api.service';
import { BendingQcWorkflowService } from '../../services/bending-qc-workflow.service';
import {
  BENDING_QC_REJECT_REASONS,
  BENDING_QC_TABS,
  BendingQcTab,
  bendingOperatorLabel,
  customerLabel,
  passedStatusLabel,
  rejectReasonLabel,
} from '../../constants/bending-qc-workflow.config';
import { bendingMachineLabel } from '../../../bending-workflow/constants/bending-workflow.config';
import { CustomerNamePipe } from '../../../../core/pipes/customer-name.pipe';
import { drawingLabel } from '../../../cutting-workflow/constants/cutting-workflow.config';
import {
  currentMonthDateRange,
  isCurrentMonthDateRange,
  qcInspectionState,
  qcReportState,
  QcStepState,
} from '../../../job-card/models/job-card.model';

@Component({
  selector: 'app-bending-qc-workflow',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, CustomerNamePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './bending-qc-workflow.component.html',
  styleUrl: './bending-qc-workflow.component.scss',
})
export class BendingQcWorkflowComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly workflowService = inject(BendingQcWorkflowService);
  private readonly notification = inject(NotificationService);
  private readonly dialogs = inject(DialogService);
  private readonly api = inject(ApiService);
  private readonly destroy$ = new Subject<void>();
  private readonly reload$ = new Subject<void>();
  private readonly search$ = new Subject<void>();

  readonly tabs = BENDING_QC_TABS;
  readonly rejectReasons = BENDING_QC_REJECT_REASONS;
  readonly customerLabel = customerLabel;
  readonly drawingLabel = drawingLabel;
  readonly bendingOperatorLabel = bendingOperatorLabel;
  readonly bendingMachineLabel = bendingMachineLabel;
  readonly rejectReasonLabel = rejectReasonLabel;
  readonly passedStatusLabel = passedStatusLabel;

  activeTab = signal<BendingQcTab>('pending');
  jobCards = signal<any[]>([]);
  loading = signal(false);
  actionLoading = signal(false);
  total = signal(0);
  page = signal(1);
  limit = signal(25);
  limitOptions = [5, 10, 25, 50];
  Math = Math;

  onLimitChange(newLimit: number | string): void {
    this.limit.set(Number(newLimit));
    this.page.set(1);
    this.reload$.next();
  }
  totalPages = signal(1);
  searchQuery = '';
  filterStartDate = currentMonthDateRange().from;
  filterEndDate = currentMonthDateRange().to;

  showRejectDialog = signal(false);
  rejectTargetJob = signal<any | null>(null);
  rejectReason = '';
  rejectReasonNote = '';

  showInspectionMenu = signal(false);
  selectedJob = signal<any | null>(null);
  menuLoading = signal(false);
  qualityCheckState = signal<QcStepState>('pending');
  bendingInspectionState = signal<QcStepState>('pending');

  ngOnInit(): void {
    const initialTab = this.route.snapshot.data['qcTab'] as BendingQcTab | undefined;
    if (initialTab) {
      this.activeTab.set(initialTab);
    }

    this.reload$
      .pipe(
        switchMap(() => {
          this.loading.set(true);
          return this.workflowService.getJobs(this.activeTab(), this.buildQueryParams());
        }),
        takeUntil(this.destroy$)
      )
      .subscribe({
        next: (res) => {
          this.jobCards.set(res.jobCards ?? []);
          this.total.set(res.total ?? 0);
          this.page.set(res.page ?? 1);
          this.limit.set(res.limit ?? 12);
          this.totalPages.set(Math.max(1, Math.ceil((res.total ?? 0) / (res.limit || 25))));
          this.loading.set(false);
          
          // Check for auto-open inspection modal
          const inspectJobId = this.route.snapshot.queryParamMap.get('inspectJob');
          if (inspectJobId) {
            const job = (res.jobCards ?? []).find((j: any) => j.id == inspectJobId);
            if (job) {
              // Defer to allow UI to render first
              setTimeout(() => this.openInspectionMenu(job), 100);
            }
            // Clear the query parameter so it doesn't trigger again on reload
            this.router.navigate([], { queryParams: { inspectJob: null }, queryParamsHandling: 'merge', replaceUrl: true });
          }
        },
        error: (err: { error?: { error?: string } }) => {
          this.loading.set(false);
          this.notification.error(err?.error?.error || 'Failed to load bending QC jobs.');
        },
      });

    this.search$
      .pipe(debounceTime(300), takeUntil(this.destroy$))
      .subscribe(() => {
        this.page.set(1);
        this.reload$.next();
      });

    this.route.data
      .pipe(takeUntil(this.destroy$))
      .subscribe((data) => {
        const qcTab = data['qcTab'] as BendingQcTab | undefined;
        if (qcTab && qcTab !== this.activeTab()) {
          this.activeTab.set(qcTab);
          this.page.set(1);
          this.reload$.next();
        }
      });

    this.reload$.next();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  canManage(): boolean {
    return this.auth.hasPermission('production.bending_qc.manage');
  }

  pageTitle(): string {
    return this.tabConfig(this.activeTab())?.label ?? 'Bending QC';
  }

  tabConfig(tab: BendingQcTab) {
    return this.tabs.find((item) => item.key === tab);
  }

  currentRoute(): string {
    return this.router.url.split('?')[0];
  }

  jobStatusClass(status: string): string {
    const map: Record<string, string> = {
      Pending: 'bg-slate-500/10 text-gray-500 border-slate-500/20',
      Cutting: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20',
      'Cutting QC': 'bg-sky-500/10 text-sky-400 border-sky-500/20',
      Bending: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20',
      'Bending QC': 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
      Invoicing: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
      Dispatch: 'bg-purple-500/10 text-purple-400 border-purple-500/20',
      Completed: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20',
    };
    return map[status] ?? 'bg-slate-500/10 text-gray-500 border-slate-500/20';
  }

  qcTabLabel(): string {
    switch (this.activeTab()) {
      case 'pending': return 'Pending QC';
      case 'passed': return 'Passed';
      case 'rejected': return 'Rejected';
      default: return '';
    }
  }

  onSearchChange(): void {
    this.search$.next();
  }

  showDateFilter(): boolean {
    return this.activeTab() === 'passed';
  }

  isCurrentMonthFilter(): boolean {
    return isCurrentMonthDateRange(this.filterStartDate, this.filterEndDate);
  }

  onDateFilterChange(): void {
    this.page.set(1);
    this.reload$.next();
  }

  resetToCurrentMonth(): void {
    const current = currentMonthDateRange();
    this.filterStartDate = current.from;
    this.filterEndDate = current.to;
    this.page.set(1);
    this.reload$.next();
  }

  goToPage(nextPage: number): void {
    if (nextPage < 1 || nextPage > this.totalPages()) return;
    this.page.set(nextPage);
    this.reload$.next();
  }

  openInspectionMenu(job: any): void {
    this.selectedJob.set(job);
    this.showInspectionMenu.set(true);
    this.menuLoading.set(true);
    this.qualityCheckState.set(qcReportState(job, 'bending'));

    this.api.get<any>(`job-cards/${job.id}`).subscribe({
      next: (fullJob) => {
        const current = fullJob || job;
        this.selectedJob.set(current);
        this.qualityCheckState.set(qcReportState(current, 'bending'));
        this.api.get<any[]>(`job-cards/${job.id}/qc-inspections`).subscribe({
          next: (inspections) => {
            const bendingInspection = (inspections || []).find((item) => item.inspection_type === 'Bending');
            this.bendingInspectionState.set(qcInspectionState(current, 'bending', bendingInspection));
            this.menuLoading.set(false);
          },
          error: () => {
            this.bendingInspectionState.set(qcInspectionState(current, 'bending', null));
            this.menuLoading.set(false);
          },
        });
      },
      error: () => {
        this.bendingInspectionState.set(qcInspectionState(job, 'bending', null));
        this.menuLoading.set(false);
      },
    });
  }

  qcStateClass(state: QcStepState): string {
    if (state === 'done') return 'bg-emerald-100 text-emerald-700';
    if (state === 'rejected') return 'bg-rose-100 text-rose-700';
    return 'bg-amber-100 text-amber-800';
  }

  qcStateLabel(state: QcStepState): string {
    if (state === 'done') return 'Done';
    if (state === 'rejected') return 'Reject';
    return 'Pending';
  }

  closeInspectionMenu(): void {
    this.showInspectionMenu.set(false);
    this.selectedJob.set(null);
  }

  startQualityCheck(): void {
    const job = this.selectedJob();
    if (!job) return;
    this.closeInspectionMenu();
    this.router.navigate(['/production/job-cards', job.id, 'bending-quality-check']);
  }

  startBendingInspection(): void {
    const job = this.selectedJob();
    if (!job) return;
    this.closeInspectionMenu();
    this.router.navigate(['/production/job-cards', job.id, 'bending-qc']);
  }

  confirmPass(job: any): void {
    this.dialogs.confirm({
      title: 'Approve job',
      message: 'Are you sure you want to approve this job? It will be sent for charge marking.',
      confirmText: 'Approve',
      tone: 'success',
      icon: 'verified',
    }).subscribe((ok) => {
      if (!ok) return;
      this.runWorkflow(job, 'pass_bending_qc', 'Job passed QC and sent for charge marking.');
    });
  }

  openRejectDialog(job: any): void {
    this.rejectTargetJob.set(job);
    this.rejectReason = '';
    this.rejectReasonNote = '';
    this.showRejectDialog.set(true);
  }

  closeRejectDialog(): void {
    this.showRejectDialog.set(false);
    this.rejectTargetJob.set(null);
    this.rejectReason = '';
    this.rejectReasonNote = '';
  }

  confirmReject(): void {
    const job = this.rejectTargetJob();
    if (!job) return;

    if (!this.rejectReason) {
      this.notification.error('Please select a reject reason.');
      return;
    }

    if (this.rejectReason === 'Other' && !this.rejectReasonNote.trim()) {
      this.notification.error('Please enter details for the reject reason.');
      return;
    }

    this.runWorkflow(
      job,
      'reject_bending_qc',
      'Job rejected and sent to Cutting QC (rejected). Admin must approve recut.',
      {
        qc_reject_reason: this.rejectReason,
        qc_reject_note: this.rejectReason === 'Other' ? this.rejectReasonNote.trim() : null,
      },
      () => this.closeRejectDialog()
    );
  }

  private runWorkflow(
    job: any,
    action: string,
    successMessage: string,
    payload: Record<string, unknown> = {},
    onSuccess?: () => void
  ): void {
    this.actionLoading.set(true);
    this.workflowService.runAction(job.id, action, payload).subscribe({
      next: () => {
        this.notification.success(successMessage);
        this.actionLoading.set(false);
        onSuccess?.();
        this.reload$.next();
      },
      error: (err: { error?: { error?: string } }) => {
        this.actionLoading.set(false);
        this.notification.error(err?.error?.error || 'Action failed.');
      },
    });
  }

  private buildQueryParams(): Record<string, string | number> {
    const params: Record<string, string | number> = {
      page: this.page(),
      limit: this.limit(),
    };
    if (this.searchQuery.trim()) {
      params['search'] = this.searchQuery.trim();
    }
    if (this.showDateFilter()) {
      if (this.filterStartDate) params['start_date'] = this.filterStartDate;
      if (this.filterEndDate) params['end_date'] = this.filterEndDate;
    }
    return params;
  }
}
