import {
  Component,
  inject,
  OnInit,
  ChangeDetectionStrategy,
  ElementRef,
  viewChild,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { ApiService } from '../../core/services/api.service';
import { NotificationService } from '../../core/services/notification.service';
import {
  DesignerDashboardService,
  DesignerAttentionAlert,
  AlertSeverity,
} from '../../core/services/designer-dashboard.service';
import { CustomerNamePipe } from '../../core/pipes/customer-name.pipe';

@Component({
  selector: 'app-designer-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink, CustomerNamePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-5 max-w-[1440px] mx-auto">
      @if (dashboard.loading()) {
        <div class="text-center py-12 text-secondary text-sm">Loading dashboard...</div>
      } @else {
        <!-- KPI Row -->
        <section class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          @for (kpi of kpiCards(); track kpi.key) {
            <button type="button" (click)="navigateKpi(kpi.key)"
                    class="text-left p-3 rounded-xl bg-white border border-border-subtle hover:border-primary/30 transition-colors"
                    [class.ring-1]="(kpi.key === 'assignedNotStarted' || kpi.key === 'pendingRelease') && kpi.value > 0"
                    [class.ring-amber-400]="kpi.key === 'assignedNotStarted' && kpi.value > 0"
                    [class.bg-amber-50/40]="kpi.key === 'assignedNotStarted' && kpi.value > 0"
                    [class.ring-red-400]="kpi.key === 'pendingRelease' && kpi.value > 0"
                    [class.bg-red-50/40]="kpi.key === 'pendingRelease' && kpi.value > 0">
              <p class="text-[9px] font-bold text-secondary uppercase tracking-wide leading-tight">{{ kpi.label }}</p>
              <p class="text-xl font-bold mt-1 leading-none"
                 [class.text-amber-600]="kpi.key === 'assignedNotStarted' && kpi.value > 0"
                 [class.text-red-600]="kpi.key === 'pendingRelease' && kpi.value > 0"
                 [class.text-text-main]="(kpi.key !== 'assignedNotStarted' && kpi.key !== 'pendingRelease') || kpi.value === 0">
                @if ((kpi.key === 'assignedNotStarted' || kpi.key === 'pendingRelease') && kpi.value > 0) {
                  <span [class.text-amber-500]="kpi.key === 'assignedNotStarted'"
                        [class.text-red-500]="kpi.key === 'pendingRelease'" class="mr-0.5">⚠</span>
                }
                {{ kpi.value }}
              </p>
              <p class="text-[9px] text-secondary mt-1">{{ kpi.sublabel }}</p>
            </button>
          }
        </section>

        <!-- Main 2-column layout -->
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <!-- Left column -->
          <div class="lg:col-span-7 space-y-4">
            <!-- Needs Attention -->
            <section class="bg-white rounded-xl border border-border-subtle overflow-hidden">
              <div class="px-4 py-2.5 border-b border-border-subtle flex items-center justify-between bg-amber-50/50">
                <h2 class="text-xs font-bold text-text-main uppercase tracking-wider flex items-center gap-1.5">
                  <span class="text-amber-500">⚠</span> Needs Attention
                </h2>
                @if ((dashboard.data()?.needsAttention?.length ?? 0) > 0) {
                  <span class="text-[10px] font-bold text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full">
                    {{ dashboard.data()?.needsAttention?.length }}
                  </span>
                }
              </div>
              <div class="divide-y divide-border-subtle">
                @if (!dashboard.data()?.needsAttention?.length) {
                  <p class="px-4 py-6 text-xs text-secondary text-center">All clear — nothing needs immediate follow-up.</p>
                }
                @for (alert of dashboard.data()?.needsAttention ?? []; track alert.id) {
                  <div class="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                       [ngClass]="severityBg(alert.severity)">
                    <div class="min-w-0">
                      <div class="flex items-center gap-2 flex-wrap">
                        <span class="font-mono text-xs font-bold text-primary">
                          {{ alert.job_number || alert.inquiry_code }}
                        </span>
                        <span class="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded"
                              [ngClass]="severityBadge(alert.severity)">
                          {{ alertSeverityLabel(alert) }}
                        </span>
                      </div>
                      <p class="text-xs text-text-main mt-0.5">{{ alert.message }}</p>
                      <p class="text-[10px] text-secondary mt-0.5">
                        @if (alert.customer_name && !alert.assigned_to) {
                          Customer: {{ alert.customer_name | customerName }}
                        }
                        @if (alert.assigned_to) {
                          Assigned to: {{ alert.assigned_to }}
                          @if (alert.machine) { • {{ alert.machine }} }
                          @if (alert.wait_label) { • {{ alert.wait_label }} }
                        }
                      </p>
                    </div>
                    <button type="button" (click)="handleAlertAction(alert)"
                            class="shrink-0 px-3 py-1.5 rounded-lg text-[10px] font-bold border border-primary/20 text-primary hover:bg-primary/5 transition-colors">
                      {{ alert.action_label }}
                    </button>
                  </div>
                }
              </div>
            </section>

            <!-- Assigned Jobs -->
            <section class="bg-white rounded-xl border border-border-subtle overflow-hidden">
              <div class="px-4 py-2.5 border-b border-border-subtle flex items-center justify-between">
                <h2 class="text-xs font-bold text-text-main uppercase tracking-wider">Assigned Jobs</h2>
                <a routerLink="/job-cards" class="text-[10px] font-semibold text-primary hover:underline">View All Jobs</a>
              </div>
              <div class="overflow-x-auto">
                <table class="w-full text-left text-[11px]">
                  <thead class="bg-surface-container-low text-secondary uppercase text-[9px] font-bold tracking-wider">
                    <tr>
                      <th class="px-3 py-2">Job Card</th>
                      <th class="px-3 py-2">Stage</th>
                      <th class="px-3 py-2 hidden sm:table-cell">Assigned To</th>
                      <th class="px-3 py-2 hidden md:table-cell">Machine</th>
                      <th class="px-3 py-2 hidden sm:table-cell">Assigned</th>
                      <th class="px-3 py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-border-subtle">
                    @if (!dashboard.data()?.assignedJobs?.length) {
                      <tr>
                        <td colspan="6" class="px-3 py-5 text-center text-secondary">No assigned jobs yet.</td>
                      </tr>
                    }
                    @for (job of dashboard.data()?.assignedJobs ?? []; track job.job_card_id) {
                      <tr class="hover:bg-surface-container-lowest cursor-pointer" [routerLink]="['/job-cards', job.job_card_id]">
                        <td class="px-3 py-2 font-mono font-bold text-primary">{{ job.job_number }}</td>
                        <td class="px-3 py-2 text-secondary">{{ job.stage }}</td>
                        <td class="px-3 py-2 hidden sm:table-cell">{{ job.assigned_to || '—' }}</td>
                        <td class="px-3 py-2 hidden md:table-cell">{{ job.machine || '—' }}</td>
                        <td class="px-3 py-2 hidden sm:table-cell text-secondary">{{ job.assigned_label || '—' }}</td>
                        <td class="px-3 py-2">
                          <span class="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase" [ngClass]="statusBadge(job.status)">
                            {{ job.status }}
                          </span>
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            </section>

            <!-- Production Progress -->
            @if (dashboard.data()?.productionProgress?.length) {
              <section class="bg-white rounded-xl border border-border-subtle overflow-hidden">
                <div class="px-4 py-2.5 border-b border-border-subtle">
                  <h2 class="text-xs font-bold text-text-main uppercase tracking-wider">Production Progress</h2>
                </div>
                <div class="divide-y divide-border-subtle">
                  @for (job of dashboard.data()?.productionProgress ?? []; track job.job_card_id) {
                    <div class="px-4 py-3">
                      <div class="flex items-center justify-between gap-2 mb-2">
                        <a [routerLink]="['/job-cards', job.job_card_id]" class="font-mono text-xs font-bold text-primary hover:underline">
                          {{ job.job_number }}
                        </a>
                        <span class="text-[10px] text-secondary truncate">{{ job.customer_name | customerName }}</span>
                      </div>
                      <div class="flex flex-wrap items-center gap-1 text-[10px]">
                        @for (stage of job.stages; track stage.key; let last = $last) {
                          <span [class.text-primary]="stage.state === 'completed'"
                                [class.font-bold]="stage.state === 'active'"
                                [class.text-secondary]="stage.state === 'pending'"
                                [class.opacity-40]="stage.state === 'pending'">
                            {{ stage.label }}
                            @if (stage.state === 'completed') { ✓ }
                            @if (stage.state === 'active') { ● }
                          </span>
                          @if (!last) {
                            <span class="text-secondary opacity-40">→</span>
                          }
                        }
                      </div>
                      <p class="text-[10px] text-secondary mt-1.5">
                        Current: <span class="font-semibold text-text-main">{{ job.current.label }}</span>
                        @if (job.current.operator) {
                          • {{ job.current.operator }}
                        }
                      </p>
                    </div>
                  }
                </div>
              </section>
            }

            <!-- Inquiry Pipeline -->
            <section class="bg-white rounded-xl border border-border-subtle overflow-hidden">
              <div class="px-4 py-2.5 border-b border-border-subtle flex items-center justify-between">
                <h2 class="text-xs font-bold text-text-main uppercase tracking-wider">Inquiry Pipeline</h2>
                <a routerLink="/inquiries" class="text-[10px] font-semibold text-primary hover:underline">View All Inquiries</a>
              </div>
              <div class="grid grid-cols-2 sm:grid-cols-4 gap-px bg-border-subtle">
                <div class="bg-white px-3 py-2.5 text-center">
                  <p class="text-lg font-bold text-text-main">{{ dashboard.data()?.inquiryPipeline?.newReceived ?? 0 }}</p>
                  <p class="text-[9px] text-secondary uppercase font-semibold mt-0.5">New / Received</p>
                </div>
                <div class="bg-white px-3 py-2.5 text-center">
                  <p class="text-lg font-bold text-amber-600">{{ dashboard.data()?.inquiryPipeline?.drawingPending ?? 0 }}</p>
                  <p class="text-[9px] text-secondary uppercase font-semibold mt-0.5">Drawing Pending</p>
                </div>
                <div class="bg-white px-3 py-2.5 text-center">
                  <p class="text-lg font-bold text-primary">{{ dashboard.data()?.inquiryPipeline?.drawingReady ?? 0 }}</p>
                  <p class="text-[9px] text-secondary uppercase font-semibold mt-0.5">Drawing Ready</p>
                </div>
                <div class="bg-white px-3 py-2.5 text-center">
                  <p class="text-lg font-bold text-text-main">{{ dashboard.data()?.inquiryPipeline?.jobCardCreated ?? 0 }}</p>
                  <p class="text-[9px] text-secondary uppercase font-semibold mt-0.5">Job Card Created</p>
                </div>
              </div>
              @if (dashboard.data()?.recentInquiries?.length) {
                <div class="divide-y divide-border-subtle border-t border-border-subtle">
                  @for (inq of dashboard.data()?.recentInquiries ?? []; track inq.inquiry_id) {
                    <div class="px-4 py-2 flex items-center justify-between gap-2 hover:bg-surface-container-lowest">
                      <div class="min-w-0">
                        <span class="font-mono text-[11px] font-bold text-primary">{{ inq.inquiry_code }}</span>
                        <span class="text-[10px] text-secondary ml-2 truncate">{{ inq.customer_name | customerName }}</span>
                      </div>
                      <span class="text-[9px] font-semibold text-secondary shrink-0">{{ inq.pipeline_status }}</span>
                    </div>
                  }
                </div>
              }
            </section>
          </div>

          <!-- Right column -->
          <div class="lg:col-span-5 space-y-4">
            <!-- Drawing Work Queue -->
            <section class="bg-white rounded-xl border border-border-subtle overflow-hidden">
              <div class="px-4 py-2.5 border-b border-border-subtle flex items-center justify-between">
                <h2 class="text-xs font-bold text-text-main uppercase tracking-wider">Drawing Work Queue</h2>
                <a routerLink="/inquiries" class="text-[10px] font-semibold text-primary hover:underline">View All</a>
              </div>
              <div class="divide-y divide-border-subtle">
                @if (!dashboard.data()?.drawingQueue?.length) {
                  <p class="px-4 py-5 text-xs text-secondary text-center">No drawing work pending.</p>
                }
                @for (item of dashboard.data()?.drawingQueue ?? []; track item.inquiry_id) {
                  <div class="px-4 py-3">
                    <div class="flex items-start justify-between gap-2">
                      <div>
                        <p class="font-mono text-xs font-bold text-primary">{{ item.inquiry_code }}</p>
                        <p class="text-[10px] text-secondary">{{ item.customer_name | customerName }}</p>
                        <p class="text-[10px] font-semibold text-text-main mt-0.5">{{ item.drawing_status }}</p>
                        @if (item.latest_drawing_label) {
                          <p class="text-[9px] text-secondary mt-0.5">{{ item.latest_drawing_label }}</p>
                        }
                      </div>
                    </div>
                    <div class="mt-2">
                      @if (item.status_key === 'drawing_required') {
                        <button type="button" (click)="triggerUpload(item.inquiry_id)"
                                class="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-primary text-white hover:bg-primary/90">
                          Upload Drawing
                        </button>
                      } @else if (item.status_key === 'awaiting_review') {
                        <a [routerLink]="['/inquiries']" class="px-2.5 py-1 rounded-lg text-[10px] font-bold border border-primary/20 text-primary inline-block">
                          View Drawing
                        </a>
                      } @else if (item.status_key === 'approved') {
                        <a routerLink="/job-cards/new" class="px-2.5 py-1 rounded-lg text-[10px] font-bold border border-primary/20 text-primary inline-block">
                          Create Job Card
                        </a>
                      }
                    </div>
                  </div>
                }
              </div>
            </section>

            <!-- Quick Actions -->
            <section class="bg-white rounded-xl border border-border-subtle p-4">
              <h2 class="text-xs font-bold text-text-main uppercase tracking-wider mb-3">Quick Actions</h2>
              <div class="grid grid-cols-2 gap-2">
                @if (hasPermission('inquiries.create')) {
                  <a routerLink="/inquiries" class="flex items-center gap-2 px-3 py-2 rounded-lg border border-border-subtle hover:border-primary/30 text-[11px] font-semibold text-text-main transition-colors">
                    <span class="material-symbols-outlined text-primary text-[16px]">add</span> New Inquiry
                  </a>
                }
                @if (hasPermission('customers.view')) {
                  <a routerLink="/customers" class="flex items-center gap-2 px-3 py-2 rounded-lg border border-border-subtle hover:border-primary/30 text-[11px] font-semibold text-text-main transition-colors">
                    <span class="material-symbols-outlined text-primary text-[16px]">person_add</span> New Customer
                  </a>
                }
                @if (canAccessJobCards()) {
                  <a routerLink="/job-cards/new" class="flex items-center gap-2 px-3 py-2 rounded-lg border border-border-subtle hover:border-primary/30 text-[11px] font-semibold text-text-main transition-colors">
                    <span class="material-symbols-outlined text-primary text-[16px]">receipt_long</span> Create Job Card
                  </a>
                }
                <button type="button" (click)="goToUploadDrawing()"
                        class="flex items-center gap-2 px-3 py-2 rounded-lg border border-border-subtle hover:border-primary/30 text-[11px] font-semibold text-text-main transition-colors">
                  <span class="material-symbols-outlined text-primary text-[16px]">upload</span> Upload Drawing
                </button>
              </div>
              <div class="mt-3 pt-3 border-t border-border-subtle flex flex-wrap gap-3">
                <a routerLink="/inquiries" class="text-[10px] font-semibold text-primary hover:underline">All Inquiries</a>
                <a routerLink="/customers" class="text-[10px] font-semibold text-primary hover:underline">Customers</a>
                <a routerLink="/job-cards" class="text-[10px] font-semibold text-primary hover:underline">Job Cards</a>
              </div>
            </section>

            <!-- Recent Activity -->
            <section class="bg-white rounded-xl border border-border-subtle overflow-hidden">
              <div class="px-4 py-2.5 border-b border-border-subtle">
                <h2 class="text-xs font-bold text-text-main uppercase tracking-wider">Recent Activity</h2>
              </div>
              <div class="divide-y divide-border-subtle max-h-72 overflow-y-auto">
                @if (!dashboard.data()?.recentActivity?.length) {
                  <p class="px-4 py-5 text-xs text-secondary text-center">No recent activity.</p>
                }
                @for (event of dashboard.data()?.recentActivity ?? []; track event.timestamp + event.entity_code) {
                  <div class="px-4 py-2.5">
                    <p class="text-[10px] text-secondary">{{ formatActivityTime(event.timestamp) }}</p>
                    <p class="text-[11px] font-mono font-bold text-primary">{{ event.entity_code }}</p>
                    <p class="text-[10px] text-text-main">{{ event.message }}</p>
                  </div>
                }
              </div>
            </section>
          </div>
        </div>
      }

      <input #drawingFileInput type="file" class="hidden" accept=".dxf,.dwg,.pdf,.png,.jpg,.jpeg"
             (change)="onDrawingFileSelected($event)">
    </div>
  `,
})
export class DesignerDashboardComponent implements OnInit {
  readonly dashboard = inject(DesignerDashboardService);
  private readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly notification = inject(NotificationService);

  private readonly fileInput = viewChild<ElementRef<HTMLInputElement>>('drawingFileInput');
  private uploadInquiryId: number | null = null;

  get displayName(): string {
    const user = this.auth.currentUser();
    return user?.full_name || user?.username || 'Designer';
  }

  get greeting(): string {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good Morning';
    if (hour < 17) return 'Good Afternoon';
    return 'Good Evening';
  }

  ngOnInit(): void {
    this.dashboard.load();
  }

  hasPermission(code: string): boolean {
    return this.auth.hasPermission(code);
  }

  canAccessJobCards(): boolean {
    return this.auth.hasPermission('jobcards.create');
  }

  kpiCards() {
    const kpis = this.dashboard.data()?.kpis;
    return [
      { key: 'openInquiries', label: 'Open Inquiries', value: kpis?.openInquiries ?? 0, sublabel: 'Open' },
      { key: 'drawingsPending', label: 'Drawings Pending', value: kpis?.drawingsPending ?? 0, sublabel: 'To Upload / Review' },
      { key: 'activeJobCards', label: 'Active Job Cards', value: kpis?.activeJobCards ?? 0, sublabel: 'Active' },
      { key: 'assignedNotStarted', label: 'Not Started', value: kpis?.assignedNotStarted ?? 0, sublabel: 'Needs Action' },
      { key: 'jobsInProgress', label: 'In Progress', value: kpis?.jobsInProgress ?? 0, sublabel: 'Production' },
      { key: 'pendingRelease', label: 'Release to Cutting', value: kpis?.pendingRelease ?? 0, sublabel: 'Files Uploaded' },
    ];
  }

  navigateKpi(key: string): void {
    switch (key) {
      case 'openInquiries':
      case 'drawingsPending':
        this.router.navigate(['/inquiries']);
        break;
      case 'activeJobCards':
      case 'jobsInProgress':
        this.router.navigate(['/job-cards']);
        break;
      case 'assignedNotStarted':
        this.router.navigate(['/job-cards'], { queryParams: { status: 'Pending' } });
        break;
      case 'pendingRelease':
        this.router.navigate(['/job-cards'], { queryParams: { pending_release: 'true' } });
        break;
    }
  }

  severityBg(severity: AlertSeverity): string {
    switch (severity) {
      case 'red': return 'bg-red-50/60';
      case 'orange': return 'bg-orange-50/50';
      default: return 'bg-amber-50/30';
    }
  }

  severityBadge(severity: AlertSeverity): string {
    switch (severity) {
      case 'red': return 'bg-red-100 text-red-700';
      case 'orange': return 'bg-orange-100 text-orange-700';
      default: return 'bg-amber-100 text-amber-700';
    }
  }

  alertSeverityLabel(alert: DesignerAttentionAlert): string {
    if (alert.type === 'job_not_started') {
      return `NOT STARTED${alert.wait_label ? ' • ' + alert.wait_label : ''}`;
    }
    return alert.stage || alert.drawing_status || 'ALERT';
  }

  statusBadge(status: string): string {
    const normalized = status.toUpperCase();
    if (normalized === 'NOT STARTED') return 'bg-amber-100 text-amber-700';
    if (normalized === 'IN PROGRESS') return 'bg-blue-100 text-blue-700';
    if (normalized.includes('QC')) return 'bg-purple-100 text-purple-700';
    if (normalized === 'COMPLETED') return 'bg-emerald-100 text-emerald-700';
    return 'bg-gray-100 text-gray-600';
  }

  handleAlertAction(alert: DesignerAttentionAlert): void {
    switch (alert.action) {
      case 'view_job':
        if (alert.job_card_id) this.router.navigate(['/job-cards', alert.job_card_id]);
        break;
      case 'view_inquiry':
        this.router.navigate(['/inquiries']);
        break;
      case 'upload_drawing':
        if (alert.inquiry_id) this.triggerUpload(alert.inquiry_id);
        else this.goToUploadDrawing();
        break;
      case 'create_job_card':
        this.router.navigate(['/job-cards/new']);
        break;
    }
  }

  goToUploadDrawing(): void {
    this.router.navigate(['/inquiries']);
  }

  triggerUpload(inquiryId: number): void {
    this.uploadInquiryId = inquiryId;
    this.fileInput()?.nativeElement.click();
  }

  onDrawingFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file || !this.uploadInquiryId) return;

    const formData = new FormData();
    formData.append('file', file);
    formData.append('inquiry_id', String(this.uploadInquiryId));
    formData.append('filename', file.name);
    formData.append('file_type', file.name.split('.').pop()?.toUpperCase() || 'DXF');
    formData.append('version', '1');

    this.api.uploadFile<{ id: number }>('inquiries/drawings/upload', formData).subscribe({
      next: () => {
        this.notification.success('Drawing uploaded successfully.');
        this.uploadInquiryId = null;
        input.value = '';
        this.dashboard.refresh();
      },
      error: () => {
        this.notification.error('Drawing upload failed.');
        input.value = '';
      },
    });
  }

  formatActivityTime(timestamp: string): string {
    const date = new Date(timestamp);
    const now = new Date();
    const isToday = date.toDateString() === now.toDateString();
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    const isYesterday = date.toDateString() === yesterday.toDateString();

    const time = date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    if (isToday) return time;
    if (isYesterday) return `Yesterday, ${time}`;
    return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) + ', ' + time;
  }
}
