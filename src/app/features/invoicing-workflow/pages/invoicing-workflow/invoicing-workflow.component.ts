import { Component, OnDestroy, OnInit, inject, signal, computed, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subject, debounceTime, switchMap, takeUntil } from 'rxjs';
import { AuthService } from '../../../../core/services/auth.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { JobCardDetail, resolveInvoiceSubtotal, jobHasPurchaseOrder, resolveInvoiceQuantity } from '../../../job-card/models/job-card.model';
import { InvoicePrintComponent } from '../../components/invoice-print/invoice-print.component';
import { INVOICING_TABS, InvoicingTab } from '../../constants/invoicing-workflow.config';
import { InvoiceDetail } from '../../models/invoice.model';
import { InvoicingWorkflowService } from '../../services/invoicing-workflow.service';
import { CustomerNamePipe } from '../../../../core/pipes/customer-name.pipe';

interface CustomerJobGroup {
  customerId: number;
  customerName: string;
  jobs: any[];
}

@Component({
  selector: 'app-invoicing-workflow',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, InvoicePrintComponent, CustomerNamePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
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
  templateUrl: './invoicing-workflow.component.html',
  styleUrl: './invoicing-workflow.component.scss',
})
export class InvoicingWorkflowComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly workflowService = inject(InvoicingWorkflowService);
  private readonly notification = inject(NotificationService);
  private readonly destroy$ = new Subject<void>();
  private readonly reload$ = new Subject<void>();
  private readonly search$ = new Subject<void>();

  readonly tabs = INVOICING_TABS;

  activeTab = signal<InvoicingTab>('pending');
  jobCards = signal<any[]>([]);
  invoices = signal<InvoiceDetail[]>([]);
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

  showInvoiceDialog = signal(false);
  showInvoiceView = signal(false);
  showMergeStudio = signal(false);
  mergePreview = signal<InvoiceDetail | null>(null);
  mergePreviewLoading = signal(false);
  mergeInvoiceType = 'Tax Invoice';
  mergeInvoiceDate = new Date().toISOString().slice(0, 10);
  private mergePreviewSeq = 0;
  invoiceTargetJob = signal<JobCardDetail | null>(null);
  displayedInvoice = signal<InvoiceDetail | null>(null);
  invoiceIsDraft = signal(false);
  invoiceSubtotal = 0;
  invoiceQty: number | null = null;
  invoiceUnitPrice: number | null = null;
  invoiceType = 'Tax Invoice';
  taxRatePct = 18;

  selectedJobsMap = signal<Map<number, any>>(new Map());

  customerGroups = computed<CustomerJobGroup[]>(() => {
    const groups = new Map<number, CustomerJobGroup>();
    for (const job of this.jobCards()) {
      const customerId = Number(job.customer_id || job.customer?.id || 0);
      const customerName = job.customer?.company_name || job.customer?.name || 'Unknown Customer';
      if (!groups.has(customerId)) {
        groups.set(customerId, { customerId, customerName, jobs: [] });
      }
      groups.get(customerId)!.jobs.push(job);
    }
    return [...groups.values()].sort((a, b) => a.customerName.localeCompare(b.customerName));
  });

  selectedJobs = computed(() => [...this.selectedJobsMap().values()]);
  selectedCount = computed(() => this.selectedJobs().length);
  selectedCustomerId = computed(() => this.selectedJobs()[0]?.customer_id || this.selectedJobs()[0]?.customer?.id || null);
  selectedCustomerName = computed(() => {
    const job = this.selectedJobs()[0];
    return job?.customer?.company_name || job?.customer?.name || 'N/A';
  });
  selectedQuantity = computed(() =>
    this.selectedJobs().reduce((sum, job) => sum + Number(job.job_qty || 0), 0)
  );

  ngOnInit(): void {
    const initialTab = this.route.snapshot.data['invoicingTab'] as InvoicingTab | undefined;
    if (initialTab) {
      this.activeTab.set(initialTab);
    }

    this.reload$
      .pipe(
        switchMap(() => {
          this.loading.set(true);
          if (this.activeTab() === 'pending') {
            return this.workflowService.getJobs(this.buildQueryParams());
          }
          return this.workflowService.listInvoices(this.buildQueryParams());
        }),
        takeUntil(this.destroy$)
      )
      .subscribe({
        next: (res: any) => {
          if (this.activeTab() === 'pending') {
            this.jobCards.set(res.jobCards ?? []);
          } else {
            this.invoices.set(res.invoices ?? []);
          }
          this.total.set(res.total ?? 0);
          this.page.set(res.page ?? 1);
          this.limit.set(res.limit ?? 12);
          this.totalPages.set(Math.max(1, Math.ceil((res.total ?? 0) / (res.limit || 25))));
          this.loading.set(false);
        },
        error: () => {
          this.loading.set(false);
          this.notification.error(
            this.activeTab() === 'pending'
              ? 'Failed to load invoicing jobs.'
              : 'Failed to load invoices.'
          );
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
        const invoicingTab = data['invoicingTab'] as InvoicingTab | undefined;
        if (invoicingTab && invoicingTab !== this.activeTab()) {
          this.activeTab.set(invoicingTab);
          this.page.set(1);
          this.searchQuery = '';
          this.clearSelection();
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
    return this.auth.hasPermission('production.invoicing.manage');
  }

  pageTitle(): string {
    return this.tabConfig(this.activeTab())?.label ?? 'Invoicing';
  }

  pageSubtitle(): string {
    return this.tabConfig(this.activeTab())?.subtitle ?? '';
  }

  emptyMessage(): string {
    return this.tabConfig(this.activeTab())?.emptyMessage ?? 'No records found.';
  }

  searchPlaceholder(): string {
    return this.tabConfig(this.activeTab())?.searchPlaceholder ?? 'Search...';
  }

  countLabel(): string {
    return this.tabConfig(this.activeTab())?.countLabel ?? 'Items';
  }

  tabConfig(tab: InvoicingTab) {
    return this.tabs.find((item) => item.key === tab);
  }

  currentRoute(): string {
    return this.router.url.split('?')[0];
  }

  onSearchChange(): void {
    this.search$.next();
  }

  goToPage(nextPage: number): void {
    if (nextPage < 1 || nextPage > this.totalPages()) return;
    this.page.set(nextPage);
    this.reload$.next();
  }

  isSelected(jobId: number): boolean {
    return this.selectedJobsMap().has(jobId);
  }

  canSelectJob(job: any): boolean {
    const lockedId = this.selectedCustomerId();
    if (!lockedId) return true;
    return Number(job.customer_id || job.customer?.id) === Number(lockedId);
  }

  canSelectForMerge(job: any): boolean {
    if (!this.canSelectJob(job)) return false;
    if (this.jobHasPo(job) && resolveInvoiceSubtotal(job) <= 0) return false;
    return true;
  }

  jobHasPo(job: any): boolean {
    return jobHasPurchaseOrder(job);
  }

  invoiceLineTotal(): number {
    const job = this.invoiceTargetJob();
    if (job && jobHasPurchaseOrder(job)) {
      const qty = Number(this.invoiceQty) || 0;
      const price = Number(this.invoiceUnitPrice) || 0;
      return Math.round(qty * price * 100) / 100;
    }
    return this.invoiceSubtotal;
  }

  isGroupFullySelected(group: CustomerJobGroup): boolean {
    const mergeable = group.jobs.filter((job) => this.canSelectForMerge(job) || this.isSelected(job.id));
    return mergeable.length > 0 && mergeable.every((job) => this.isSelected(job.id));
  }

  isGroupLocked(group: CustomerJobGroup): boolean {
    const lockedId = this.selectedCustomerId();
    return lockedId != null && Number(group.customerId) !== Number(lockedId);
  }

  isGroupPartiallySelected(group: CustomerJobGroup): boolean {
    const selected = group.jobs.filter((job) => this.isSelected(job.id)).length;
    return selected > 0 && selected < group.jobs.length;
  }

  jobsReadyLabel(count: number): string {
    return count === 1 ? '1 Job Ready for Invoicing' : `${count} Jobs Ready for Invoicing`;
  }

  cuttingQcLabel(job: any): string {
    return job?.cutting_qc_status || 'N/A';
  }

  bendingQcLabel(job: any): string {
    return job?.bending_qc_status || (job?.bending_required ? 'Pending' : 'N/A');
  }

  qcBadgeClass(status: string): string {
    const value = (status || '').toLowerCase();
    if (value === 'passed' || value === 'approved' || value === 'ok') return 'qc-badge qc-badge--passed';
    if (value === 'pending' || value === 'in progress') return 'qc-badge qc-badge--pending';
    if (value === 'failed' || value === 'rejected') return 'qc-badge qc-badge--failed';
    return 'qc-badge qc-badge--na';
  }

  mergeJobAmount(jobId: number): number | null {
    const row = this.mergePreview()?.jobCards?.find((job) => job.id === jobId);
    if (!row) return null;
    return Number(row.subtotal || 0);
  }

  toggleJob(job: any, checked?: boolean): void {
    if (!this.canSelectForMerge(job) && !this.isSelected(job.id)) return;
    const next = new Map(this.selectedJobsMap());
    const shouldSelect = checked ?? !next.has(job.id);
    if (shouldSelect) next.set(job.id, job);
    else next.delete(job.id);
    this.selectedJobsMap.set(next);
  }

  toggleGroup(group: CustomerJobGroup, checked: boolean): void {
    if (this.isGroupLocked(group)) return;
    const next = new Map(this.selectedJobsMap());
    for (const job of group.jobs) {
      if (checked) {
        if (this.canSelectForMerge(job)) next.set(job.id, job);
      } else {
        next.delete(job.id);
      }
    }
    this.selectedJobsMap.set(next);
  }

  onJobCheck(job: any, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    this.toggleJob(job, checked);
  }

  onGroupCheck(group: CustomerJobGroup, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    this.toggleGroup(group, checked);
  }

  clearSelection(): void {
    this.selectedJobsMap.set(new Map());
    this.closeMergeStudio();
  }

  private mergePayload() {
    const jobs = this.selectedJobs();
    const customerId = Number(this.selectedCustomerId());
    if (jobs.length < 2 || !customerId) return null;
    return {
      customer_id: customerId,
      job_card_ids: jobs.map((job) => job.id),
      invoice_type: this.mergeInvoiceType,
      invoice_date: this.mergeInvoiceDate,
    };
  }

  openMergeStudio(): void {
    if (!this.mergePayload()) return;
    this.mergeInvoiceDate = new Date().toISOString().slice(0, 10);
    this.mergeInvoiceType = 'Tax Invoice';
    this.showMergeStudio.set(true);
    this.mergePreview.set(null);
    this.loadMergePreview();
  }

  refreshMergePreview(): void {
    if (!this.showMergeStudio()) return;
    this.loadMergePreview();
  }

  removeJobFromMerge(job: any): void {
    const next = new Map(this.selectedJobsMap());
    next.delete(job.id);
    this.selectedJobsMap.set(next);
    if (this.selectedCount() < 2) {
      this.closeMergeStudio();
      return;
    }
    this.loadMergePreview();
  }

  private loadMergePreview(): void {
    const payload = this.mergePayload();
    if (!payload) return;

    const seq = ++this.mergePreviewSeq;
    this.mergePreviewLoading.set(true);
    this.workflowService.previewMergedInvoice(payload).pipe(takeUntil(this.destroy$)).subscribe({
      next: (preview) => {
        if (seq !== this.mergePreviewSeq) return;
        this.mergePreviewLoading.set(false);
        this.mergePreview.set({
          ...preview,
          invoice_number: preview.invoice_number || 'DRAFT',
          status: 'Draft',
        });
      },
      error: (err) => {
        if (seq !== this.mergePreviewSeq) return;
        this.mergePreviewLoading.set(false);
        this.notification.error(err?.error?.error || 'Failed to preview combined invoice.');
        if (!this.mergePreview()) {
          this.showMergeStudio.set(false);
        }
      },
    });
  }

  closeMergeStudio(): void {
    this.mergePreviewSeq += 1;
    this.showMergeStudio.set(false);
    this.mergePreview.set(null);
    this.mergePreviewLoading.set(false);
  }

  confirmMergeInvoice(): void {
    const payload = this.mergePayload();
    if (!payload) return;

    this.actionLoading.set(true);
    this.workflowService.mergeJobCards(payload).subscribe({
      next: (invoice) => {
        this.actionLoading.set(false);
        this.selectedJobsMap.set(new Map());
        this.closeMergeStudio();
        this.notification.success(
          `Invoice ${invoice.invoice_number} created with ${invoice.job_card_count || payload.job_card_ids.length} Job Cards.`
        );
        this.displayedInvoice.set(invoice);
        this.invoiceIsDraft.set(false);
        this.showInvoiceView.set(true);
        this.reload$.next();
      },
      error: (err) => {
        this.actionLoading.set(false);
        this.notification.error(err?.error?.error || 'Failed to merge Job Cards.');
      },
    });
  }

  openInvoiceDialog(job: any): void {
    this.actionLoading.set(true);
    this.workflowService.getJobDetail(job.id).subscribe({
      next: (detail) => {
        this.actionLoading.set(false);
        this.invoiceTargetJob.set(detail);
        this.invoiceQty = resolveInvoiceQuantity(detail);
        this.invoiceUnitPrice = detail.unit_price != null ? Number(detail.unit_price) : null;
        this.invoiceSubtotal = jobHasPurchaseOrder(detail)
          ? this.invoiceLineTotal()
          : resolveInvoiceSubtotal(detail);
        this.invoiceType = 'Tax Invoice';
        this.taxRatePct = 18;
        this.showInvoiceDialog.set(true);
      },
      error: () => {
        this.actionLoading.set(false);
        this.notification.error('Failed to load job details for invoice.');
      },
    });
  }

  previewInvoiceForJob(job: any): void {
    this.actionLoading.set(true);
    this.workflowService.getJobDetail(job.id).subscribe({
      next: (detail) => {
        this.actionLoading.set(false);
        this.displayedInvoice.set(this.buildDraftInvoice(detail));
        this.invoiceIsDraft.set(true);
        this.showInvoiceView.set(true);
      },
      error: () => {
        this.actionLoading.set(false);
        this.notification.error('Failed to load job details for invoice preview.');
      },
    });
  }

  previewDraftFromDialog(): void {
    const job = this.invoiceTargetJob();
    if (!job) return;
    this.displayedInvoice.set(this.buildDraftInvoice(job));
    this.invoiceIsDraft.set(true);
    this.showInvoiceView.set(true);
  }

  viewInvoice(invoiceId: number): void {
    this.actionLoading.set(true);
    this.workflowService.getInvoice(invoiceId).subscribe({
      next: (invoice) => {
        this.actionLoading.set(false);
        this.displayedInvoice.set(invoice);
        this.invoiceIsDraft.set(false);
        this.showInvoiceView.set(true);
      },
      error: () => {
        this.actionLoading.set(false);
        this.notification.error('Failed to load invoice.');
      },
    });
  }

  closeInvoiceDialog(): void {
    this.showInvoiceDialog.set(false);
    this.invoiceTargetJob.set(null);
    this.invoiceQty = null;
    this.invoiceUnitPrice = null;
  }

  onInvoiceLineChange(): void {
    this.invoiceSubtotal = this.invoiceLineTotal();
  }

  closeInvoiceView(): void {
    this.showInvoiceView.set(false);
    this.displayedInvoice.set(null);
    this.invoiceIsDraft.set(false);
  }

  estimatedTax(): number {
    return (this.invoiceLineTotal() * this.taxRatePct) / 100;
  }

  estimatedTotal(): number {
    return this.invoiceLineTotal() + this.estimatedTax();
  }

  draftInvoicePreview(): InvoiceDetail | null {
    const job = this.invoiceTargetJob();
    if (!job) return null;
    return this.buildDraftInvoice(job);
  }

  submitInvoice(): void {
    const job = this.invoiceTargetJob();
    if (!job?.id || !job.customer_id) return;

    const isPoJob = jobHasPurchaseOrder(job);
    const subtotal = this.invoiceLineTotal();

    if (isPoJob) {
      if (this.invoiceQty == null || Number.isNaN(Number(this.invoiceQty)) || Number(this.invoiceQty) <= 0) {
        this.notification.error('Please enter a valid quantity.');
        return;
      }
      if (this.invoiceUnitPrice == null || Number.isNaN(Number(this.invoiceUnitPrice)) || Number(this.invoiceUnitPrice) <= 0) {
        this.notification.error('Please enter a valid unit price.');
        return;
      }
    }

    if (subtotal <= 0) {
      this.notification.error('Invoice subtotal must be greater than zero.');
      return;
    }

    this.actionLoading.set(true);
    this.workflowService.createInvoice({
      job_card_id: job.id,
      customer_id: job.customer_id,
      invoice_type: this.invoiceType,
      subtotal,
      tax_rate_pct: this.taxRatePct,
      ...(isPoJob
        ? { quantity: Number(this.invoiceQty), unit_price: Number(this.invoiceUnitPrice) }
        : {}),
    }).subscribe({
      next: (invoice) => {
        this.actionLoading.set(false);
        this.closeInvoiceDialog();
        this.notification.success(
          `Invoice ${invoice.invoice_number} created. Job ${job.job_number} moved to Dispatch.`
        );
        this.workflowService.getInvoice(invoice.id!).subscribe({
          next: (fullInvoice) => {
            this.displayedInvoice.set(fullInvoice);
            this.invoiceIsDraft.set(false);
            this.showInvoiceView.set(true);
          },
        });
        this.reload$.next();
      },
      error: (err) => {
        this.actionLoading.set(false);
        this.notification.error(err?.error?.error || 'Failed to create invoice.');
      },
    });
  }

  printInvoice(): void {
    setTimeout(() => window.print(), 150);
  }

  private buildDraftInvoice(job: JobCardDetail): InvoiceDetail {
    const subtotal = this.showInvoiceDialog()
      ? this.invoiceLineTotal()
      : resolveInvoiceSubtotal(job);
    const taxRate = this.showInvoiceDialog() ? this.taxRatePct : 18;
    const taxAmount = (subtotal * taxRate) / 100;
    const processes = job.processes || [];

    return {
      invoice_number: 'DRAFT',
      invoice_type: this.showInvoiceDialog() ? this.invoiceType : 'Tax Invoice',
      subtotal,
      tax_rate_pct: taxRate,
      tax_amount: taxAmount,
      total_amount: subtotal + taxAmount,
      status: 'Draft',
      invoice_date: new Date().toISOString(),
      customer: job.customer
        ? {
          id: job.customer.id,
          name: job.customer.name,
          company_name: job.customer.company_name,
          mobile: job.customer.mobile,
          email: job.customer.email,
        }
        : null,
      jobCard: {
        id: job.id,
        job_number: job.job_number,
        job_date: job.job_date,
        material_name: job.material_name,
        thickness_mm: Number(job.thickness_mm),
        gas_type: job.gas_type,
        bending_required: job.bending_required,
        with_material: job.with_material,
        customer_challan_no: job.customer_challan_no,
        customer_po_no: job.customer_po_no,
        billing_date: job.billing_date,
        status: job.status,
        job_qty: processes.find((p) => p.particular === 'Job Qty')?.required_qty ?? null,
        bending_stroke: processes.find((p) => p.particular === 'Bending Stroke')?.required_qty ?? 0,
        welding_qty: processes.find((p) => p.particular === 'Welding Qty')?.required_qty ?? 0,
        buffing_qty: processes.find((p) => p.particular === 'Buffing Qty')?.required_qty ?? 0,
      },
    };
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
}
