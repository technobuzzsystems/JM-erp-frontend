import { Component, OnInit, OnDestroy, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subject, debounceTime, switchMap, takeUntil } from 'rxjs';
import { AuthService } from '../../../../core/services/auth.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { ProductionWorkflowService } from '../../services/production-workflow.service';
import { ProductionStageConfig, ProductionStageAction, getProductionStageByKey } from '../../constants/production-stages.config';
import { StockStartDialogComponent, CuttingStartConfirm } from '../../../../shared/components/stock-start-dialog/stock-start-dialog.component';
import { cuttingOperatorName, machineDisplayName } from '../../../job-card/models/job-card.model';
import { CustomerNamePipe } from '../../../../core/pipes/customer-name.pipe';

@Component({
  selector: 'app-production-stage-list',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, StockStartDialogComponent, CustomerNamePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <div class="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div class="flex items-center gap-2 text-xs text-emerald-500 font-semibold uppercase tracking-wider mb-1">
            <span>{{ stage()?.icon }}</span>
            <span>Production Workflow</span>
          </div>
          <h2 class="text-xl font-bold">{{ stage()?.title }}</h2>
          <p class="text-xs text-gray-500 mt-1">{{ stage()?.subtitle }}</p>
        </div>
        <div class="flex items-center gap-3">
          <span class="px-3 py-1.5 rounded-xl bg-emerald-500/10 text-emerald-400 text-xs font-bold border border-emerald-500/20">
            {{ total() }} Jobs
          </span>
        </div>
      </div>

      <div class="p-4 md:p-6 rounded-2xl bg-white border border-gray-200 shadow-sm rounded-2xl shadow-sm space-y-4">
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div class="md:col-span-2">
            <label class="block text-[10px] uppercase tracking-wider text-gray-500 mb-1 font-semibold">Search</label>
            <input type="text"
                   [(ngModel)]="searchQuery"
                   (ngModelChange)="onSearchChange()"
                   [placeholder]="'Search job number, customer, material...'"
                   class="w-full px-4 py-2.5 rounded-xl bg-gray-50 border border-gray-200 text-sm outline-none focus:border-emerald-500/50" />
          </div>
          <div>
            <label class="block text-[10px] uppercase tracking-wider text-gray-500 mb-1 font-semibold">Page Size</label>
            <select [(ngModel)]="limit" (ngModelChange)="onFilterChange()"
                    class="w-full px-4 py-2.5 rounded-xl bg-gray-50 border border-gray-200 text-sm outline-none focus:border-emerald-500/50 text-gray-900">
              <option [ngValue]="10">10 per page</option>
              <option [ngValue]="20">20 per page</option>
              <option [ngValue]="50">50 per page</option>
            </select>
          </div>
        </div>

        @if (loading()) {
          <div class="py-12 text-center text-gray-500 text-sm">Loading jobs...</div>
        } @else if (!jobCards().length) {
          <div class="py-12 text-center text-gray-500 text-sm">No jobs in this stage.</div>
        } @else {
          <div class="overflow-x-auto">
            <table class="w-full text-left text-xs border-collapse">
              <thead>
                <tr class="text-gray-500 border-b border-gray-200 ">
                  <th class="py-3 px-3">Job Card</th>
                  <th class="py-3 px-3">Customer</th>
                  <th class="py-3 px-3">Material</th>
                  <th class="py-3 px-3">Machine & Operator</th>
                  <th class="py-3 px-3">Status</th>
                  <th class="py-3 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                @for (job of jobCards(); track job.id) {
                  <tr class="border-b border-gray-200 /40 hover:bg-gray-100/50">
                    <td class="py-3 px-3">
                      <div class="font-bold text-emerald-500">{{ job.job_number }}</div>
                      <div class="text-[10px] text-gray-500 font-mono">#{{ job.id }}</div>
                    </td>
                    <td class="py-3 px-3 text-gray-900">{{ (job.customer?.company_name || job.customer?.name || 'N/A') | customerName }}</td>
                    <td class="py-3 px-3 text-gray-900">{{ job.material_name }} / {{ job.thickness_mm }}mm</td>
                    <td class="py-3 px-3">
                      <div class="font-medium text-gray-900">{{ machineDisplayName(job) }}</div>
                      <div class="text-[10px] text-gray-500">{{ cuttingOperatorName(job) }}</div>
                    </td>
                    <td class="py-3 px-3">
                      <span class="px-2 py-0.5 rounded-lg text-[9px] font-bold uppercase border"
                            [ngClass]="statusClass(job)">
                        {{ job.is_paused ? 'Paused' : job.status }}
                      </span>
                    </td>
                    <td class="py-3 px-3">
                      <div class="flex flex-wrap justify-end gap-1.5">
                        @for (action of visibleActions(job); track action.id) {
                          @if (action.type === 'workflow') {
                            <button type="button"
                                    (click)="runAction(job, action)"
                                    [class]="actionButtonClass(action.variant)">
                              {{ action.label }}
                            </button>
                          } @else if (action.type === 'navigate') {
                            <a [routerLink]="action.navigateSuffix ? [action.navigatePath, job.id, action.navigateSuffix] : [action.navigatePath, job.id]"
                               [queryParams]="action.queryParams || null"
                               [class]="actionButtonClass(action.variant)">
                              {{ action.label }}
                            </a>
                          } @else if (action.type === 'print') {
                            <a [routerLink]="['/job-cards', job.id]"
                               [queryParams]="{ view: 'print' }"
                               [class]="actionButtonClass(action.variant)">
                              {{ action.label }}
                            </a>
                          }
                        }
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          <div class="flex items-center justify-between pt-2 text-xs text-gray-500">
            <span>Showing {{ jobCards().length }} of {{ total() }} jobs</span>
            <div class="flex items-center gap-2">
              <button type="button" [disabled]="page() <= 1 || loading()" (click)="goToPage(page() - 1)"
                      class="px-3 py-1.5 rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-gray-100">Previous</button>
              <span>Page {{ page() }} / {{ totalPages() }}</span>
              <button type="button" [disabled]="page() >= totalPages() || loading()" (click)="goToPage(page() + 1)"
                      class="px-3 py-1.5 rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-gray-100">Next</button>
            </div>
          </div>
        }
      </div>
    </div>

    <app-stock-start-dialog
      [job]="dialogJob()"
      [mode]="dialogMode()"
      [loading]="actionLoading()"
      (confirmed)="acceptDialog($event)"
      (cancelled)="closeDialog()">
    </app-stock-start-dialog>
  `,
})
export class ProductionStageListComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly notification = inject(NotificationService);
  private readonly workflowService = inject(ProductionWorkflowService);
  private readonly destroy$ = new Subject<void>();
  private readonly search$ = new Subject<void>();
  private readonly reload$ = new Subject<void>();

  stage = signal<ProductionStageConfig | undefined>(undefined);
  jobCards = signal<any[]>([]);
  loading = signal(false);
  total = signal(0);
  page = signal(1);
  limit = signal(10);
  totalPages = signal(1);
  searchQuery = '';
  dialogJob = signal<any | null>(null);
  dialogMode = signal<'start' | 'rollback'>('start');
  actionLoading = signal(false);
  readonly machineDisplayName = machineDisplayName;
  readonly cuttingOperatorName = cuttingOperatorName;

  ngOnInit(): void {
    const stageKey = this.route.snapshot.data['stageKey'] as string;
    const config = getProductionStageByKey(stageKey);
    if (!config) {
      this.router.navigate(['/dashboard']);
      return;
    }
    this.stage.set(config);

    const fetchJobs = () => {
      this.loading.set(true);
      return this.workflowService.getStageJobs(stageKey, this.buildQueryParams());
    };

    this.search$
      .pipe(debounceTime(300), switchMap(fetchJobs), takeUntil(this.destroy$))
      .subscribe(this.handleResponse());

    this.reload$
      .pipe(switchMap(fetchJobs), takeUntil(this.destroy$))
      .subscribe(this.handleResponse());

    this.reload$.next();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  visibleActions(job: any): ProductionStageAction[] {
    const stage = this.stage();
    if (!stage) return [];
    return stage.actions.filter((action: ProductionStageAction) => {
      if (stage.readOnly && action.type === 'workflow') return false;
      if (action.permission && !this.auth.hasPermission(action.permission)) return false;
      if (action.workflowAction === 'start_cutting' && job.status !== 'Pending') return false;
      if (action.workflowAction === 'pause_cutting' && (job.status !== 'Cutting' || job.is_paused || job.inventory_deducted)) return false;
      if (action.workflowAction === 'rollback_cutting') {
        if (!this.auth.hasAnyPermission('jobcards.view_all', 'production.pending.manage', 'sheet_inventory.manage', 'customer_inventory.manage')) return false;
        if (job.status !== 'Cutting' || !job.inventory_deducted) return false;
      }
      if (action.workflowAction === 'resume_cutting' && (job.status !== 'Cutting' || !job.is_paused || job.inventory_deducted)) return false;
      if (action.workflowAction === 'start_bending' && !job.bending_required) return false;
      return true;
    });
  }

  statusClass(job: any): string {
    if (job.is_paused) {
      return 'bg-amber-500/10 text-amber-400 border-amber-500/20';
    }
    return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
  }

  actionButtonClass(variant: 'primary' | 'secondary' | 'danger'): string {
    const base = 'px-2.5 py-1.5 rounded-lg font-semibold text-[10px] transition-all';
    if (variant === 'primary') return `${base} bg-emerald-600 hover:bg-emerald-500 text-white`;
    if (variant === 'danger') return `${base} bg-rose-500/10 hover:bg-rose-500 text-rose-400 hover:text-white`;
    return `${base} bg-gray-200/40 hover:bg-gray-200 text-gray-900`;
  }

  runAction(job: any, action: ProductionStageAction) {
    if (!action.workflowAction) return;
    if (action.workflowAction === 'start_cutting') {
      this.dialogMode.set('start');
      this.dialogJob.set(job);
      return;
    }
    if (action.workflowAction === 'rollback_cutting') {
      this.dialogMode.set('rollback');
      this.dialogJob.set(job);
      return;
    }
    this.workflowService.runWorkflowAction(job.id, action.workflowAction).subscribe({
      next: () => {
        this.notification.success(`${action.label} completed for ${job.job_number}`);
        this.reload$.next();
      },
      error: (err: { error?: { error?: string } }) => this.notification.error(err?.error?.error || `Failed: ${action.label}`),
    });
  }

  closeDialog(): void {
    this.dialogJob.set(null);
  }

  acceptDialog(result?: CuttingStartConfirm): void {
    const job = this.dialogJob();
    if (!job) return;
    const action = this.dialogMode() === 'rollback' ? 'rollback_cutting' : 'start_cutting';
    this.actionLoading.set(true);
    this.workflowService.runWorkflowAction(
      job.id,
      action,
      action === 'start_cutting'
        ? {
            use_scrap: Boolean(result?.use_scrap),
            ...(result?.use_scrap ? {} : { num_of_sheets: Number(result?.num_of_sheets) || 1 }),
          }
        : {}
    ).subscribe({
      next: () => {
        this.notification.success(
          action === 'rollback_cutting'
            ? `Cutting rolled back for ${job.job_number}. Stock restored.`
            : result?.use_scrap
              ? `Cutting started for ${job.job_number} using scrap. Inventory was not deducted.`
              : `Cutting started for ${job.job_number}. Matching sheet stock deducted.`
        );
        this.actionLoading.set(false);
        this.closeDialog();
        this.reload$.next();
      },
      error: (err: { error?: { error?: string } }) => {
        this.actionLoading.set(false);
        this.notification.error(err?.error?.error || `Failed: ${action}`);
      },
    });
  }

  onSearchChange(): void {
    this.page.set(1);
    this.search$.next();
  }

  onFilterChange(): void {
    this.page.set(1);
    this.reload$.next();
  }

  goToPage(nextPage: number): void {
    if (nextPage < 1 || nextPage > this.totalPages()) return;
    this.page.set(nextPage);
    this.reload$.next();
  }

  private buildQueryParams(): Record<string, string | number> {
    const params: Record<string, string | number> = {
      page: this.page(),
      limit: this.limit(),
    };
    if (this.searchQuery.trim()) {
      params['search'] = this.searchQuery.trim();
    }
    return params;
  }

  private handleResponse() {
    return {
      next: (res: { jobCards?: any[]; total?: number; page?: number; limit?: number }) => {
        this.jobCards.set(res.jobCards ?? []);
        this.total.set(res.total ?? 0);
        this.page.set(res.page ?? 1);
        this.limit.set(res.limit ?? 10);
        this.totalPages.set(Math.max(1, Math.ceil((res.total ?? 0) / (res.limit || 10))));
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.notification.error('Failed to load production jobs.');
      },
    };
  }
}
