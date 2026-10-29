import { Component, OnInit, computed, inject, signal, Renderer2, OnDestroy, input } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { ClipboardCheckIcon, LayersIcon, PackageIcon, PrinterIcon, ArrowLeftIcon, XIcon, CheckCircleIcon, AlertTriangleIcon } from 'lucide-angular';
import { LucideAngularModule } from 'lucide-angular';
import { CustomerNamePipe } from '../../../../core/pipes/customer-name.pipe';
import { JobCardService } from '../../../job-card/services/job-card.service';
import { JobCardDetail, jobExpectedTotalQty } from '../../../job-card/models/job-card.model';
import { ApiService } from '../../../../core/services/api.service';

@Component({
  selector: 'app-cutting-quality-check-report',
  standalone: true,
  imports: [CommonModule, LucideAngularModule, CustomerNamePipe],
  templateUrl: './cutting-quality-check-report.component.html',
  styleUrl: './cutting-quality-check-report.component.scss',
})
export class CuttingQualityCheckReportComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly location = inject(Location);
  private readonly jobCardService = inject(JobCardService);
  private readonly api = inject(ApiService);
  private readonly dialogRef = inject(MatDialogRef<CuttingQualityCheckReportComponent>, { optional: true });
  private readonly dialogData = inject(MAT_DIALOG_DATA, { optional: true }) as { jobCardId: number } | null;
  private readonly renderer = inject(Renderer2);

  readonly PrinterIcon = PrinterIcon;
  readonly ArrowLeftIcon = ArrowLeftIcon;
  readonly ClipboardCheckIcon = ClipboardCheckIcon;
  readonly LayersIcon = LayersIcon;
  readonly PackageIcon = PackageIcon;
  readonly XIcon = XIcon;
  readonly CheckCircleIcon = CheckCircleIcon;
  readonly AlertTriangleIcon = AlertTriangleIcon;

  isEmbedded = input<boolean>(false);
  jobCardIdInput = input<number | null>(null, { alias: 'jobCardId' });

  jobCardId = signal<number | null>(null);
  jobCard = signal<JobCardDetail | null>(null);
  loading = signal(true);
  qcAttempts = signal<any[]>([]);

  originalJobQty = computed(() => {
    const job = this.jobCard();
    if (!job) return 0;
    return jobExpectedTotalQty(job);
  });

  remainingQty = computed(() => {
    const actual = this.actualQty();
    const original = this.originalJobQty();
    if (actual != null && original > 0 && actual >= original) return 0;
    const reworkQty = Number(this.jobCard()?.qc_rework?.rework_qty) || 0;
    if (reworkQty > 0) return reworkQty;
    if (actual == null) return 0;
    return Math.max(original - actual, 0);
  });

  thisRoundRequired = computed(() => {
    const checks = this.qcAttempts().filter((log) =>
      log.event === 'blocked' || log.event === 'checked' || log.event === 'rejected'
    );
    const check = checks[checks.length - 1];
    const expected = this.logMeta(check)['expected_qty'];
    if (expected != null && expected !== '') return Number(expected);
    return this.originalJobQty();
  });

  jobQty = computed(() => this.originalJobQty());

  materialName = computed(() => {
    const job = this.jobCard();
    return job?.cutting_qc_material_name || job?.material_name || '—';
  });

  thicknessMm = computed(() => {
    const job = this.jobCard();
    const value = job?.cutting_qc_thickness_mm ?? job?.thickness_mm;
    return value != null ? Number(value) : null;
  });

  actualQty = computed(() => this.jobCard()?.cutting_qc_actual_qty ?? null);

  deviationReason = computed(() => this.jobCard()?.cutting_qc_qty_deviation_reason || '');

  qtyMismatch = computed(() => {
    const actual = this.actualQty();
    if (actual === null) return false;
    return actual !== this.originalJobQty();
  });

  isRework = computed(() => this.remainingQty() > 0);

  reworkSourceLabel = computed(() => {
    const source = this.jobCard()?.qc_rework?.material_source;
    if (source === 'Scrap') return 'Use scrap material only (admin)';
    if (source === 'Fresh Sheet') return 'Use a fresh sheet only (admin)';
    return null;
  });

  reportStatusLabel = computed(() => {
    const job = this.jobCard();
    if (job?.is_qc_blocked) return 'Exception';
    if (this.isRework() || this.qtyMismatch()) return 'Pending';
    return 'Completed';
  });

  inspectedByName = computed(() => {
    const inspector = this.jobCard()?.qualityCheckInspector;
    return inspector?.full_name || inspector?.username || '—';
  });

  reportDate = computed(() => this.jobCard()?.cutting_qc_quality_check_at || null);

  ngOnInit(): void {
    if (this.jobCardIdInput()) {
      // Embedded usage
      this.jobCardId.set(this.jobCardIdInput()!);
      this.loadJobCard(this.jobCardIdInput()!);
    } else if (this.dialogData?.jobCardId) {
      // Modal usage
      this.renderer.addClass(document.body, 'print-modal');
      this.jobCardId.set(this.dialogData.jobCardId);
      this.loadJobCard(this.dialogData.jobCardId);
    } else {
      // Direct route usage (fallback)
      this.route.paramMap.subscribe((params) => {
        const id = params.get('jobCardId');
        if (id) {
          this.loadJobCard(parseInt(id, 10));
        }
      });
    }
  }

  loadJobCard(id: number): void {
    this.loading.set(true);
    this.jobCardService.getById(id).subscribe({
      next: (job) => {
        this.jobCard.set(job);
        this.loading.set(false);
        this.api.get<{ logs?: any[] }>(`job-cards/${id}/stage-logs`).subscribe({
          next: (res) => {
            const logs = (res?.logs || []).filter((log: any) =>
              log.stage === 'Cutting QC'
            );
            this.qcAttempts.set([...logs].reverse());
          },
          error: () => this.qcAttempts.set([]),
        });
      },
      error: () => {
        this.loading.set(false);
      },
    });
  }

  attemptLabel(event: string): string {
    if (event === 'inspection_passed' || event === 'inspected') return 'Inspection Passed';
    if (event === 'inspection_rejected') return 'Inspection Rejected';
    if (event === 'inspection_rework') return 'Inspection Rework';
    if (event === 'inspection_skipped') return 'Inspection Skipped';
    if (event === 'blocked' || event === 'rejected') return 'QC Failed';
    if (event === 'passed' || event === 'checked') return 'Quality Report';
    if (event === 'unblocked') return 'Admin approved rework';
    return event;
  }

  attemptUser(log: any): string {
    return log?.performedByUser?.full_name || log?.performedByUser?.username || '—';
  }

  attemptQty(log: any): string {
    const meta = this.logMeta(log);
    if (meta['actual_qty'] != null) {
      const expected = meta['expected_qty'] ?? meta['original_job_qty'];
      return expected != null ? `${meta['actual_qty']} of ${expected}` : String(meta['actual_qty']);
    }
    if (meta['rework_qty'] != null) {
      return `${meta['rework_qty']} pcs remaining`;
    }
    return '';
  }

  private logMeta(log: any): any {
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

  printReport(): void {
    window.print();
  }

  goBack(): void {
    if (this.dialogRef) {
      this.dialogRef.close();
    } else {
      this.location.back();
    }
  }

  ngOnDestroy(): void {
    if (this.dialogRef) {
      this.renderer.removeClass(document.body, 'print-modal');
    }
  }
}
