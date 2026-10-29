import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize } from 'rxjs/operators';
import { ArrowLeftIcon, ClipboardCheckIcon, LayersIcon, PackageIcon } from 'lucide-angular';
import { LucideAngularModule } from 'lucide-angular';
import { JobCardService } from '../../../job-card/services/job-card.service';
import { JobCardDetail, hasOpenRemainingCuttingQc, isCuttingQcReportPending, jobExpectedTotalQty } from '../../../job-card/models/job-card.model';
import { NotificationService } from '../../../../core/services/notification.service';
import { ApiService } from '../../../../core/services/api.service';
import { AuthService } from '../../../../core/services/auth.service';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { CuttingQualityCheckReportComponent } from '../cutting-quality-check-report/cutting-quality-check-report.component';
import { CustomerNamePipe } from '../../../../core/pipes/customer-name.pipe';

@Component({
  selector: 'app-cutting-quality-check',
  standalone: true,
  imports: [CommonModule, FormsModule, LucideAngularModule, MatDialogModule, CuttingQualityCheckReportComponent, CustomerNamePipe],
  templateUrl: './cutting-quality-check.component.html',
  styleUrl: './cutting-quality-check.component.scss',
})
export class CuttingQualityCheckComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly jobCardService = inject(JobCardService);
  private readonly api = inject(ApiService);
  private readonly notification = inject(NotificationService);
  private readonly auth = inject(AuthService);
  private readonly dialog = inject(MatDialog);

  readonly ArrowLeftIcon = ArrowLeftIcon;
  readonly ClipboardCheckIcon = ClipboardCheckIcon;
  readonly LayersIcon = LayersIcon;
  readonly PackageIcon = PackageIcon;

  jobCardId = signal<number | null>(null);
  jobCard = signal<JobCardDetail | null>(null);
  loading = signal(true);
  saving = signal(false);
  completed = signal(false);
  showNewRoundForm = signal(false);
  forceNewRound = signal(false);

  materialName = signal('');
  materials = signal<{ id: number; material_name: string }[]>([]);
  thicknessMm = signal<number | null>(null);
  actualQty = signal<number | null>(null);
  deviationReason = signal('');

  jobQty = computed(() => {
    const job = this.jobCard();
    if (!job) return 0;
    return jobExpectedTotalQty(job);
  });

  expectedQty = computed(() => {
    if (this.showNewRoundForm() && this.remainingQty() > 0) return this.remainingQty();
    return this.jobQty();
  });

  previousInspectedQty = computed(() => this.jobCard()?.cutting_qc_actual_qty ?? null);

  remainingQty = computed(() => {
    const job = this.jobCard();
    if (!job) return 0;
    const reworkQty = Number(job.qc_rework?.rework_qty) || 0;
    if (reworkQty > 0) return reworkQty;
    const qty = this.jobQty();
    const actual = job.cutting_qc_actual_qty == null ? null : Number(job.cutting_qc_actual_qty);
    if (actual == null || qty <= 0) return 0;
    return Math.max(qty - actual, 0);
  });

  canEditReport = computed(() => Boolean(this.jobCard()?.qc_rework) || this.remainingQty() > 0 || this.forceNewRound());

  hasPriorQualityCheck = computed(() => Boolean(this.jobCard()?.cutting_qc_quality_check_at));

  isFirstCuttingQc = computed(() => {
    const job = this.jobCard();
    if (!job || job.is_qc_blocked) return false;
    return !this.hasPriorQualityCheck();
  });

  showInspectionForm = computed(() => {
    const job = this.jobCard();
    if (!job || job.is_qc_blocked) return false;
    if (this.isFirstCuttingQc()) return true;
    return this.canEditReport() && this.showNewRoundForm();
  });

  isQcRework = computed(() => Boolean(this.jobCard()?.qc_rework) || this.remainingQty() > 0);

  isPendingQc = computed(() =>
    this.canEditReport() || this.isFirstCuttingQc() || isCuttingQcReportPending(this.jobCard())
  );

  needsNewQcRound = computed(() => {
    const job = this.jobCard();
    if (!job || job.is_qc_blocked) return false;
    return this.canEditReport();
  });

  canEnrollRemaining = computed(() => this.canEditReport() && this.showNewRoundForm());

  displayBadge = computed(() => {
    const job = this.jobCard();
    if (job?.is_qc_blocked) return 'BLOCKED';
    if (this.canEditReport() || this.isPendingQc()) return 'PENDING';
    if (this.completed()) return 'COMPLETED';
    return 'DRAFT';
  });

  waitingForRecut = computed(() => {
    const job = this.jobCard();
    return Boolean(this.isPendingQc() && job?.status !== 'Cutting QC');
  });

  readyForInspection = computed(() => {
    const job = this.jobCard();
    if (!job || job.status !== 'Cutting QC' || job.is_qc_blocked || this.isPendingQc()) return false;
    return this.hasPriorQualityCheck();
  });

  qtyMismatch = computed(() => {
    const actual = this.actualQty();
    if (actual === null || Number.isNaN(actual)) return false;
    if (this.isQcRework() && this.remainingQty() > 0) {
      return actual !== this.jobQty() && actual !== this.remainingQty();
    }
    return actual !== this.expectedQty();
  });

  materialMismatch = computed(() => {
    const job = this.jobCard();
    if (!job) return false;
    const reported = this.materialName().trim().toLowerCase();
    if (!reported) return false;
    return reported !== String(job.material_name || '').trim().toLowerCase();
  });

  thicknessMismatch = computed(() => {
    const job = this.jobCard();
    const thickness = this.thicknessMm();
    if (!job || thickness === null || Number.isNaN(thickness)) return false;
    return Math.round(thickness * 100) !== Math.round(Number(job.thickness_mm) * 100);
  });

  hasMismatch = computed(() =>
    this.qtyMismatch() || this.materialMismatch() || this.thicknessMismatch()
  );

  mismatchSummary = computed(() => {
    const parts: string[] = [];
    if (this.materialMismatch()) parts.push('material');
    if (this.thicknessMismatch()) parts.push('thickness');
    if (this.qtyMismatch()) parts.push('quantity');
    return parts.join(', ');
  });

  inspectedByName = computed(() => {
    if (this.completed()) {
      const inspector = this.jobCard()?.qualityCheckInspector;
      if (inspector?.full_name || inspector?.username) {
        return inspector.full_name || inspector.username;
      }
    }
    const user = this.auth.currentUser();
    return user?.full_name || user?.username || '—';
  });

  reportDate = computed(() => {
    const completedAt = this.jobCard()?.cutting_qc_quality_check_at;
    if (this.completed() && completedAt) {
      return completedAt;
    }
    return new Date().toISOString();
  });

  ngOnInit(): void {
    this.loadMaterials();

    this.route.paramMap.subscribe((params) => {
      const id = params.get('id');
      if (id) {
        this.jobCardId.set(parseInt(id, 10));
        this.loadJobCard();
      }
    });

    this.route.queryParamMap.subscribe((params) => {
      if (params.get('round') === 'new') {
        this.forceNewRound.set(true);
        this.showNewRoundForm.set(true);
        this.completed.set(false);
        const remaining = this.remainingQty();
        if (remaining > 0) this.actualQty.set(remaining);
      }
    });
  }

  loadMaterials(): void {
    this.api.get<{ materials: { id: number; material_name: string }[] }>('materials', { page: 1, limit: 500 }).subscribe({
      next: (res) => {
        const list = res.materials ?? [];
        this.materials.set(list);
        this.ensureMaterialOption(this.materialName());
        const current = this.materialName().trim();
        if (!current && list.length) {
          this.materialName.set(list[0].material_name);
        }
      },
      error: () => this.notification.error('Failed to load materials.'),
    });
  }

  private remainingFromJob(job: JobCardDetail | null): number {
    if (!job) return 0;
    const reworkQty = Number(job.qc_rework?.rework_qty) || 0;
    if (reworkQty > 0) return reworkQty;
    const qty = jobExpectedTotalQty(job);
    const actual = job.cutting_qc_actual_qty == null ? null : Number(job.cutting_qc_actual_qty);
    if (actual == null || qty <= 0) return 0;
    return Math.max(qty - actual, 0);
  }

  private ensureMaterialOption(name: string): void {
    const trimmed = name.trim();
    if (!trimmed) return;
    if (this.materials().some((m) => m.material_name === trimmed)) return;
    this.materials.update((list) => [...list, { id: 0, material_name: trimmed }]);
  }

  private populateForm(job: JobCardDetail): void {
    this.materialName.set(job.cutting_qc_material_name || job.material_name || '');
    this.ensureMaterialOption(this.materialName());
    this.thicknessMm.set(
      job.cutting_qc_thickness_mm != null
        ? Number(job.cutting_qc_thickness_mm)
        : job.thickness_mm != null
          ? Number(job.thickness_mm)
          : null
    );

    const remaining = this.remainingFromJob(job);
    const isFirstQc = !job.cutting_qc_quality_check_at && !job.is_qc_blocked;
    const stillPending = remaining > 0 || isCuttingQcReportPending(job) || Boolean(job.qc_rework) || this.forceNewRound();

    if (isFirstQc || this.forceNewRound() || (!job.is_qc_blocked && stillPending)) {
      this.completed.set(false);
      this.showNewRoundForm.set(true);
      if (remaining > 0) {
        this.actualQty.set(remaining);
      } else if (isFirstQc) {
        const qty = jobExpectedTotalQty(job);
        this.actualQty.set(qty > 0 ? qty : null);
      } else {
        this.actualQty.set(null);
      }
      this.deviationReason.set('');
      return;
    }

    if (job.cutting_qc_quality_check_at) {
      this.completed.set(true);
      this.actualQty.set(job.cutting_qc_actual_qty ?? null);
      this.deviationReason.set(job.cutting_qc_qty_deviation_reason || '');
      return;
    }

    this.completed.set(false);
    if (job.cutting_qc_actual_qty != null) {
      this.actualQty.set(job.cutting_qc_actual_qty);
      this.deviationReason.set(job.cutting_qc_qty_deviation_reason || '');
    } else {
      this.actualQty.set(null);
      this.deviationReason.set('');
    }
  }

  loadJobCard(): void {
    this.loading.set(true);
    this.jobCardService.getById(this.jobCardId()!).subscribe({
      next: (job) => {
        this.jobCard.set(job);
        this.populateForm(job);
        this.loading.set(false);
      },
      error: () => {
        this.notification.error('Failed to load job card.');
        this.loading.set(false);
      },
    });
  }

  submitQualityCheck(goToDashboard = false): void {
    if (!this.showInspectionForm() && this.isPendingQc()) {
      if (!this.deviationReason().trim()) {
        this.notification.error('Please enter a QC remark.');
        return;
      }
      this.saving.set(true);
      this.api.post<JobCardDetail>(`job-cards/${this.jobCardId()}/cutting-quality-check`, {
        material_name: this.materialName().trim() || this.jobCard()?.material_name,
        thickness_mm: this.thicknessMm() ?? this.jobCard()?.thickness_mm,
        actual_qty: this.actualQty() ?? this.jobCard()?.cutting_qc_actual_qty ?? 0,
        deviation_reason: this.deviationReason().trim(),
        remark_only: true,
      })
        .pipe(finalize(() => this.saving.set(false)))
        .subscribe({
          next: (job) => {
            this.jobCard.set(job);
            this.populateForm(job);
            this.notification.success('QC remark saved. Status stays Pending until remaining QC passes.');
          },
          error: (err: { error?: { error?: string } }) => {
            this.notification.error(err?.error?.error || 'Failed to save QC remark.');
          },
        });
      return;
    }

    const material = this.materialName().trim();
    if (!material) {
      this.notification.error('Please enter the material.');
      return;
    }

    const thickness = this.thicknessMm();
    if (thickness === null || Number.isNaN(thickness) || thickness <= 0) {
      this.notification.error('Please enter a valid thickness.');
      return;
    }

    const actual = this.actualQty();
    if (actual === null || Number.isNaN(actual) || actual < 0) {
      this.notification.error('Please enter a valid actual quantity.');
      return;
    }

    if (this.hasMismatch() && !this.deviationReason().trim()) {
      this.notification.error('Please provide a reason when material, thickness, or quantity differs from the job card.');
      return;
    }

    const remark = this.deviationReason().trim();
    const deviationReason = remark
      || (this.needsNewQcRound() ? (this.jobCard()?.cutting_qc_qty_deviation_reason || null) : null);

    this.saving.set(true);
    this.api.post<JobCardDetail>(`job-cards/${this.jobCardId()}/cutting-quality-check`, {
      material_name: material,
      thickness_mm: thickness,
      actual_qty: actual,
      deviation_reason: deviationReason,
      decision: this.remainingQty() > 0 && this.showNewRoundForm() && actual === this.remainingQty()
        ? 'pass'
        : undefined,
    })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: (job) => {
          this.jobCard.set(job);
          this.showNewRoundForm.set(false);
          this.populateForm(job);
          if (job.is_qc_blocked) {
            this.notification.success(
              'Quality check completed. Job is blocked due to mismatch — Admin must activate it before the next stage.'
            );
          } else if (job.qc_rework) {
            this.notification.success('Remaining quantity enrolled. Status stays QC Rework until inspection passes.');
          } else {
            this.notification.success(`QC report ready for client: ${this.jobQty()} of ${this.jobQty()} good.`);
            if (goToDashboard) {
              this.router.navigate(['/dashboard']);
            }
          }
        },
        error: (err: { error?: { error?: string } }) => {
          this.notification.error(err?.error?.error || 'Failed to save quality check.');
        },
      });
  }

  passRemaining(): void {
    this.actualQty.set(this.remainingQty());
    this.submitQualityCheck(true);
  }

  rejectRemaining(): void {
    if (!this.deviationReason().trim()) {
      this.notification.error('Please enter a reject reason for the remaining quantity.');
      return;
    }
    const material = this.materialName().trim() || this.jobCard()?.material_name;
    const thickness = this.thicknessMm() ?? this.jobCard()?.thickness_mm;
    this.saving.set(true);
    this.api.post<JobCardDetail>(`job-cards/${this.jobCardId()}/cutting-quality-check`, {
      material_name: material,
      thickness_mm: thickness,
      actual_qty: this.actualQty() ?? this.remainingQty(),
      deviation_reason: this.deviationReason().trim(),
      decision: 'reject',
    })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: (job) => {
          this.jobCard.set(job);
          this.showNewRoundForm.set(false);
          this.populateForm(job);
          this.notification.success(
            'Remaining QC rejected. Previous good quantity is kept. Admin must approve rework again.'
          );
        },
        error: (err: { error?: { error?: string } }) => {
          this.notification.error(err?.error?.error || 'Failed to reject remaining QC.');
        },
      });
  }

  startNewQcRound(): void {
    if (this.jobCard()?.is_qc_blocked) {
      this.notification.error('Job is QC blocked. Admin must activate it first.');
      return;
    }
    if (this.remainingQty() <= 0 && !hasOpenRemainingCuttingQc(this.jobCard()) && !this.forceNewRound()) {
      this.notification.error('There is no remaining quantity to QC.');
      return;
    }
    this.showNewRoundForm.set(true);
    this.completed.set(false);
    this.actualQty.set(this.remainingQty() || null);
    this.deviationReason.set('');
  }

  openCuttingInspection(): void {
    this.router.navigate(['/production/job-cards', this.jobCardId(), 'cutting-qc']);
  }

  backToList(): void {
    this.router.navigate(['/production/cutting-qc/pending']);
  }

  printReport(): void {
    window.print();
  }
}
