import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { ActivatedRoute, Router } from '@angular/router';
import { NotificationService } from '../../../../core/services/notification.service';
import { resolveFileUrl } from '../../../../core/utils/file-url.util';
import { PageBackNavComponent } from '../../../../shared/components/page-back-nav/page-back-nav.component';
import {
  PARSE_ERROR_MESSAGES,
  ParsedProductionReport,
  createEmptyParsedReport,
} from '../../models/production-report.model';
import { ProductionReportService } from '../../services/production-report.service';

@Component({
  selector: 'app-production-report-upload',
  standalone: true,
  imports: [CommonModule, FormsModule, PageBackNavComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './production-report-upload.component.html',
  styleUrl: './production-report-upload.component.scss',
})
export class ProductionReportUploadComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly productionReportService = inject(ProductionReportService);
  private readonly notification = inject(NotificationService);

  private blobUrl: string | null = null;

  jobCardId = signal<number | null>(null);
  parsing = signal(false);
  saving = signal(false);
  dragOver = signal(false);
  selectedFile = signal<File | null>(null);
  previewUrl = signal<string | null>(null);
  safePreviewUrl = signal<SafeResourceUrl | null>(null);
  isPdf = signal(false);

  form = createEmptyParsedReport();
  confidence: Record<string, number> = {};
  lowConfidenceFields = signal<string[]>([]);
  parsingMethod = signal<string | null>(null);
  warning = signal<string | null>(null);
  attachmentId = signal<number | null>(null);
  originalFilename = signal<string | null>(null);
  sourceFilePath = signal<string | null>(null);
  fileMimeType = signal<string | null>(null);
  parsedReady = signal(false);

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.jobCardId.set(Number.isFinite(id) ? id : null);
  }

  ngOnDestroy(): void {
    this.revokeBlobUrl();
  }

  backRoute(): string {
    const id = this.jobCardId();
    return id ? `/job-cards/${id}` : '/job-cards';
  }

  private revokeBlobUrl(): void {
    if (this.blobUrl) {
      URL.revokeObjectURL(this.blobUrl);
      this.blobUrl = null;
    }
  }

  private setPreview(url: string | null): void {
    this.previewUrl.set(url);
    this.safePreviewUrl.set(url ? this.sanitizer.bypassSecurityTrustResourceUrl(url) : null);
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.dragOver.set(true);
  }

  onDragLeave(event: DragEvent): void {
    event.preventDefault();
    this.dragOver.set(false);
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragOver.set(false);
    const file = event.dataTransfer?.files?.[0];
    if (file) {
      this.handleFile(file);
    }
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) {
      this.handleFile(file);
    }
    input.value = '';
  }

  private handleFile(file: File): void {
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    const allowed = ['pdf', 'png', 'jpg', 'jpeg'];
    if (!allowed.includes(ext)) {
      this.notification.error(PARSE_ERROR_MESSAGES['INVALID_FILE_TYPE']);
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      this.notification.error(PARSE_ERROR_MESSAGES['FILE_TOO_LARGE']);
      return;
    }

    this.selectedFile.set(file);
    this.isPdf.set(ext === 'pdf' || file.type === 'application/pdf');
    this.fileMimeType.set(file.type || null);
    this.originalFilename.set(file.name);

    this.revokeBlobUrl();
    this.blobUrl = URL.createObjectURL(file);
    this.setPreview(this.blobUrl);
    this.parseFile(file);
  }

  private parseFile(file: File): void {
    const jobCardId = this.jobCardId();
    this.parsing.set(true);
    this.parsedReady.set(false);
    this.warning.set(null);

    this.productionReportService.parse(file, jobCardId).subscribe({
      next: (res) => {
        this.form = this.mergeReport(res.data);
        this.confidence = res.confidence || {};
        this.lowConfidenceFields.set(res.lowConfidenceFields || []);
        this.parsingMethod.set(res.parsingMethod || null);
        this.warning.set(res.warning || null);
        this.attachmentId.set(res.attachment?.id ?? null);
        this.sourceFilePath.set(res.attachment?.file_path ?? null);
        if (res.attachment?.file_path) {
          this.setPreview(resolveFileUrl(res.attachment.file_path));
        }
        this.parsedReady.set(true);
        this.parsing.set(false);
        if (res.warning) {
          this.notification.warning(res.warning);
        } else {
          this.notification.success('Production report parsed. Review values before saving.');
        }
      },
      error: (err) => {
        this.parsing.set(false);
        const code = err?.error?.code as string | undefined;
        const message = (code && PARSE_ERROR_MESSAGES[code])
          || err?.error?.error
          || 'Failed to parse production report.';
        this.notification.error(message);
      },
    });
  }

  private mergeReport(data?: ParsedProductionReport | null): ParsedProductionReport {
    const empty = createEmptyParsedReport();
    if (!data) return empty;
    return {
      ...empty,
      ...data,
      material: {
        ...empty.material,
        ...(data.material || {}),
        sheetSize: { ...empty.material.sheetSize, ...(data.material?.sheetSize || {}) },
        cuttingSize: { ...empty.material.cuttingSize, ...(data.material?.cuttingSize || {}) },
      },
      production: { ...empty.production, ...(data.production || {}) },
      pricing: {
        ...empty.pricing,
        ...(data.pricing || {}),
        sheetPrice: { ...empty.pricing.sheetPrice, ...(data.pricing?.sheetPrice || {}) },
        cuttingPrice: { ...empty.pricing.cuttingPrice, ...(data.pricing?.cuttingPrice || {}) },
        workingPrice: { ...empty.pricing.workingPrice, ...(data.pricing?.workingPrice || {}) },
        punchPrice: { ...empty.pricing.punchPrice, ...(data.pricing?.punchPrice || {}) },
      },
    };
  }

  isLowConfidence(field: string): boolean {
    const score = this.confidence[field];
    if (score != null && score < 0.7) return true;
    return this.lowConfidenceFields().includes(field);
  }

  isMissing(value: unknown): boolean {
    return value === null || value === undefined || value === '';
  }

  fieldClass(field: string, value: unknown): string {
    if (this.isMissing(value) || this.isLowConfidence(field)) {
      return 'erp-input border-amber-400 bg-amber-50/40';
    }
    return 'erp-input';
  }

  cancel(): void {
    this.router.navigateByUrl(this.backRoute());
  }

  confirmAndSave(): void {
    const jobCardId = this.jobCardId();
    if (!jobCardId) {
      this.notification.error('Job card is required to save the production report.');
      return;
    }

    if (
      this.isMissing(this.form.material.materialName)
      || this.isMissing(this.form.material.thickness)
      || this.isMissing(this.form.material.sheetSize.length)
      || this.isMissing(this.form.material.sheetSize.width)
      || this.isMissing(this.form.production.cutLength)
      || this.isMissing(this.form.production.punchNum)
    ) {
      this.notification.error('Please fill required fields: Material, Thickness, Sheet Size, Cut Length, and Punch Count.');
      return;
    }

    this.saving.set(true);
    this.productionReportService.confirm(jobCardId, {
      data: this.form,
      confidence: this.confidence,
      parsingMethod: this.parsingMethod(),
      attachmentId: this.attachmentId(),
      originalFilename: this.originalFilename(),
      sourceFilePath: this.sourceFilePath(),
      fileMimeType: this.fileMimeType(),
    }).subscribe({
      next: () => {
        this.saving.set(false);
        this.notification.success('Production report saved.');
        this.router.navigateByUrl(this.backRoute());
      },
      error: (err) => {
        this.saving.set(false);
        this.notification.error(err?.error?.error || 'Failed to save production report.');
      },
    });
  }
}
