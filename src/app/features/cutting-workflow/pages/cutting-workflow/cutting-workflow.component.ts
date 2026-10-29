import { Component, OnDestroy, OnInit, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subject, debounceTime, switchMap, takeUntil } from 'rxjs';
import { NotificationService } from '../../../../core/services/notification.service';
import { DialogService } from '../../../../core/services/dialog.service';
import { AuthService } from '../../../../core/services/auth.service';
import { CuttingWorkflowService } from '../../services/cutting-workflow.service';
import { StockStartDialogComponent, CuttingStartConfirm } from '../../../../shared/components/stock-start-dialog/stock-start-dialog.component';
import { CustomerNamePipe } from '../../../../core/pipes/customer-name.pipe';
import {
  CUTTING_PAUSE_REASONS,
  CUTTING_WORKFLOW_TABS,
  CuttingWorkflowTab,
  customerLabel,
  drawingLabel,
  priorityBadgeClass,
  stopReasonLabel,
} from '../../constants/cutting-workflow.config';
import {
  currentMonthDateRange,
  cuttingOperatorName,
  isCurrentMonthDateRange,
  machineDisplayName,
} from '../../../job-card/models/job-card.model';

@Component({
  selector: 'app-cutting-workflow',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, StockStartDialogComponent, CustomerNamePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cutting-workflow.component.html',
  styleUrl: './cutting-workflow.component.scss',
})
export class CuttingWorkflowComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly workflowService = inject(CuttingWorkflowService);
  private readonly notification = inject(NotificationService);
  private readonly dialogs = inject(DialogService);
  private readonly auth = inject(AuthService);
  private readonly destroy$ = new Subject<void>();
  private readonly reload$ = new Subject<void>();
  private readonly search$ = new Subject<void>();

  readonly tabs = CUTTING_WORKFLOW_TABS;
  readonly pauseReasons = CUTTING_PAUSE_REASONS;
  readonly customerLabel = customerLabel;
  readonly drawingLabel = drawingLabel;
  readonly priorityBadgeClass = priorityBadgeClass;
  readonly stopReasonLabel = stopReasonLabel;
  readonly machineDisplayName = machineDisplayName;
  readonly cuttingOperatorName = cuttingOperatorName;

  activeTab = signal<CuttingWorkflowTab>('pending');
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

  showStopDialog = signal(false);
  stopTargetJob = signal<any | null>(null);
  stopReason = '';
  stopReasonNote = '';
  startTargetJob = signal<any | null>(null);
  rollbackTargetJob = signal<any | null>(null);

  canRollbackCutting(): boolean {
    return this.auth.hasAnyPermission('jobcards.view_all', 'production.pending.manage', 'sheet_inventory.manage', 'customer_inventory.manage');
  }

  canStopCutting(job: any): boolean {
    return !job?.inventory_deducted;
  }

  ngOnInit(): void {
    const cuttingTab = this.route.snapshot.data['cuttingTab'] as CuttingWorkflowTab | undefined;
    if (cuttingTab) {
      this.activeTab.set(cuttingTab);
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
        },
        error: (err: { error?: { error?: string } }) => {
          this.loading.set(false);
          this.notification.error(err?.error?.error || 'Failed to load cutting jobs.');
        },
      });

    this.search$
      .pipe(debounceTime(300), takeUntil(this.destroy$))
      .subscribe(() => {
        this.page.set(1);
        this.reload$.next();
      });

    this.reload$.next();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  selectTab(tab: CuttingWorkflowTab): void {
    if (this.activeTab() === tab) return;
    this.activeTab.set(tab);
    this.page.set(1);
    this.reload$.next();
  }

  pageTitle(): string {
    return this.tabConfig(this.activeTab())?.label ?? 'Cutting Jobs';
  }

  jobStatusClass(status: string): string {
    const map: Record<string, string> = {
      Pending: 'bg-slate-500/10 text-gray-500 border-slate-500/20',
      Cutting: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20',
      'Cutting QC': 'bg-sky-500/10 text-sky-400 border-sky-500/20',
      Bending: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20',
      'Bending QC': 'bg-violet-500/10 text-violet-400 border-violet-500/20',
      Invoicing: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
      Dispatch: 'bg-purple-500/10 text-purple-400 border-purple-500/20',
      Completed: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20',
    };
    return map[status] ?? 'bg-slate-500/10 text-gray-500 border-slate-500/20';
  }

  workflowTabLabel(): string {
    switch (this.activeTab()) {
      case 'pending': return 'Pending';
      case 'in_progress': return 'In Progress';
      case 'stopped': return 'Stopped';
      case 'completed': return 'Completed';
      default: return '';
    }
  }

  onSearchChange(): void {
    this.search$.next();
  }

  showDateFilter(): boolean {
    return this.activeTab() === 'completed';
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

  tabConfig(tab: CuttingWorkflowTab) {
    return this.tabs.find((item) => item.key === tab);
  }

  currentRoute(): string {
    return this.router.url.split('?')[0];
  }

  confirmStart(job: any): void {
    this.startTargetJob.set(job);
  }

  closeStartDialog(): void {
    this.startTargetJob.set(null);
  }

  acceptStart(result: CuttingStartConfirm): void {
    const job = this.startTargetJob();
    if (!job) return;
    this.runWorkflow(
      job,
      'start_cutting',
      result?.use_scrap
        ? 'Job started using scrap. Inventory was not deducted.'
        : 'Job started and matching sheet stock deducted.',
      {
        use_scrap: Boolean(result?.use_scrap),
        ...(result?.use_scrap ? {} : { num_of_sheets: Number(result?.num_of_sheets) || 1 }),
      },
      () => this.closeStartDialog()
    );
  }

  openRollbackDialog(job: any): void {
    this.rollbackTargetJob.set(job);
  }

  closeRollbackDialog(): void {
    this.rollbackTargetJob.set(null);
  }

  acceptRollback(): void {
    const job = this.rollbackTargetJob();
    if (!job) return;
    this.runWorkflow(
      job,
      'rollback_cutting',
      'Cutting rolled back and deducted sheets restored to inventory.',
      {},
      () => this.closeRollbackDialog()
    );
  }

  openStopDialog(job: any): void {
    if (!this.canStopCutting(job)) {
      this.notification.error('This job cannot be stopped or held because sheet stock has already been deducted. Ask an administrator to roll it back if needed.');
      return;
    }
    this.stopTargetJob.set(job);
    this.stopReason = '';
    this.stopReasonNote = '';
    this.showStopDialog.set(true);
  }

  closeStopDialog(): void {
    this.showStopDialog.set(false);
    this.stopTargetJob.set(null);
    this.stopReason = '';
    this.stopReasonNote = '';
  }

  confirmStop(): void {
    const job = this.stopTargetJob();
    if (!job) return;

    if (!this.stopReason) {
      this.notification.error('Please select a stop reason.');
      return;
    }

    if (this.stopReason === 'Other' && !this.stopReasonNote.trim()) {
      this.notification.error('Please enter details for the stop reason.');
      return;
    }

    this.runWorkflow(
      job,
      'pause_cutting',
      'Job stopped successfully.',
      {
        pause_reason: this.stopReason,
        pause_reason_note: this.stopReason === 'Other' ? this.stopReasonNote.trim() : null,
      },
      () => this.closeStopDialog()
    );
  }

  confirmResume(job: any): void {
    this.dialogs.confirm({
      title: 'Resume cutting',
      message: `Resume job ${job.job_number}?`,
      confirmText: 'Resume',
      tone: 'success',
      icon: 'play_circle',
    }).subscribe((ok) => {
      if (!ok) return;
      this.runWorkflow(job, 'resume_cutting', 'Job resumed successfully.');
    });
  }

  confirmComplete(job: any): void {
    const cycles = Math.max(1, Number(job?.cutting_repetition_cycles) || 1);
    const totalExpected = Number(job?.expected_total_qty ?? job?.job_qty) || 0;
    const message = cycles > 1
      ? `Confirm all ${cycles} cutting repetition cycles on this sheet are completed (Total expected: ${totalExpected} pcs). Mark job ${job.job_number} as cutting complete and send to QC?`
      : `Mark job ${job.job_number} as cutting complete and send to QC?`;

    this.dialogs.confirmWithCheckbox({
      title: 'Complete cutting',
      message,
      confirmText: 'Send to QC',
      tone: 'success',
      icon: 'task_alt',
      checkboxLabel: 'Send Cutting Complete Email to Customer',
      checkboxDefault: true
    }).subscribe((result) => {
      if (!result || !result.confirmed) return;
      this.runWorkflow(job, 'complete_cutting', 'Job sent to Cutting QC for inspection.', {
        sendEmail: result.checked,
        completed_cycles: cycles,
      });
    });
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
