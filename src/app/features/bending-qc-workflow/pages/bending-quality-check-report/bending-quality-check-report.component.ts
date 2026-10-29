import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { ClipboardCheckIcon, RepeatIcon, PrinterIcon, ArrowLeftIcon } from 'lucide-angular';
import { LucideAngularModule } from 'lucide-angular';
import { CustomerNamePipe } from '../../../../core/pipes/customer-name.pipe';
import { JobCardService } from '../../../job-card/services/job-card.service';
import { JobCardDetail } from '../../../job-card/models/job-card.model';

@Component({
  selector: 'app-bending-quality-check-report',
  standalone: true,
  imports: [CommonModule, LucideAngularModule, CustomerNamePipe],
  templateUrl: './bending-quality-check-report.component.html',
  styleUrl: './bending-quality-check-report.component.scss',
})
export class BendingQualityCheckReportComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly location = inject(Location);
  private readonly jobCardService = inject(JobCardService);

  readonly PrinterIcon = PrinterIcon;
  readonly ArrowLeftIcon = ArrowLeftIcon;
  readonly ClipboardCheckIcon = ClipboardCheckIcon;
  readonly RepeatIcon = RepeatIcon;

  isEmbedded = input<boolean>(false);
  jobCardIdInput = input<number | null>(null, { alias: 'jobCardId' });

  jobCard = signal<JobCardDetail | null>(null);
  loading = signal(true);

  jobStrokes = computed(() => {
    const job = this.jobCard();
    if (!job) return 0;
    if (job.bending_strokes != null) return Number(job.bending_strokes);
    const process = (job.processes || []).find((p) => p.particular === 'Bending Stroke');
    return process?.required_qty ?? 0;
  });

  actualStrokes = computed(() => this.jobCard()?.bending_qc_actual_strokes ?? null);
  deviationReason = computed(() => this.jobCard()?.bending_qc_stroke_deviation_reason || '');
  strokeMismatch = computed(() => {
    const actual = this.actualStrokes();
    if (actual === null) return false;
    return actual !== this.jobStrokes();
  });
  inspectedByName = computed(() => {
    const inspector = this.jobCard()?.bendingQualityCheckInspector;
    return inspector?.full_name || inspector?.username || '—';
  });
  reportDate = computed(() => this.jobCard()?.bending_qc_quality_check_at || null);

  ngOnInit(): void {
    const fromInput = this.jobCardIdInput();
    if (fromInput) {
      this.loadJobCard(fromInput);
      return;
    }
    this.route.paramMap.subscribe((params) => {
      const id = params.get('jobCardId');
      if (id) this.loadJobCard(parseInt(id, 10));
    });
  }

  loadJobCard(id: number): void {
    this.loading.set(true);
    this.jobCardService.getById(id).subscribe({
      next: (job) => {
        this.jobCard.set(job);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  printReport(): void { window.print(); }
  goBack(): void { this.location.back(); }
}
