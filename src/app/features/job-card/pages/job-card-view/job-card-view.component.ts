import { Component, OnInit, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { ApiService } from '../../../../core/services/api.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { JobCardPrintComponent } from '../../components/job-card-print/job-card-print.component';
import { JobCardAttachment, cuttingOperatorName, getAttachmentTypeLabel, machineDisplayName } from '../../models/job-card.model';
import { resolveFileUrl } from '../../../../core/utils/file-url.util';
import { CustomerNamePipe } from '../../../../core/pipes/customer-name.pipe';

@Component({
  selector: 'app-job-card-view',
  standalone: true,
  imports: [CommonModule, JobCardPrintComponent, CustomerNamePipe],
  styles: [`
    .print-only { display: none; }
    @media print {
      .no-print { display: none !important; }
      .print-only { display: block !important; }
    }
  `],
  template: `
    <div class="space-y-6">
      <div class="flex items-center justify-between no-print border-b border-gray-200 pb-4">
        <div>
          <button type="button" (click)="goBack()" class="text-xs text-gray-500 hover:text-white flex items-center gap-1 mb-2">
            ← Back
          </button>
          <h2 class="text-xl font-bold flex items-center gap-3">
            <span>Job Card:</span>
            <span class="text-emerald-500 font-semibold">{{ jobCard()?.job_number }}</span>
            <span *ngIf="jobCard()?.id" class="text-xs text-gray-500 font-mono">#{{ jobCard()?.id }}</span>
          </h2>
        </div>
        <button type="button" (click)="printDocument()"
                [disabled]="!jobCard()"
                class="px-4 py-2.5 rounded-xl text-xs bg-emerald-600 hover:bg-emerald-500 text-white font-bold transition-all disabled:opacity-50">
          Print Job Card
        </button>
      </div>

      <div *ngIf="loading()" class="py-16 text-center text-gray-500 text-sm no-print">
        Loading job card...
      </div>

      <div *ngIf="!loading() && loadFailed()" class="py-16 text-center text-gray-500 text-sm no-print rounded-2xl bg-white border border-gray-200 shadow-sm rounded-2xl">
        Unable to load this job card. You may not have access, or the job was removed.
      </div>

      <div *ngIf="!loading() && jobCard() as card" class="grid grid-cols-1 lg:grid-cols-3 gap-6 no-print">
        <div class="lg:col-span-2">
          <div class="p-4 md:p-6 rounded-2xl bg-white border border-gray-200 shadow-sm rounded-2xl shadow-sm border border-gray-200 overflow-x-auto">
            <h3 class="font-bold text-sm text-gray-900 border-b border-gray-200 pb-3 mb-4">Job Card</h3>
            <app-job-card-print [jobCard]="card"></app-job-card-print>
          </div>
        </div>

        <div class="space-y-6">
          <div class="p-6 rounded-2xl bg-white border border-gray-200 shadow-sm rounded-2xl shadow-sm border border-gray-200 space-y-4">
            <h3 class="font-bold text-sm text-gray-900 border-b border-gray-200 pb-3">Uploaded Files</h3>

            <div *ngIf="!hasUploadedFiles(card)" class="text-xs text-gray-500">
              No files uploaded for this job card yet.
            </div>

            <div *ngIf="card.drawing?.filename"
                 class="flex items-center justify-between gap-3 rounded-lg border border-gray-200 bg-white/50 px-3 py-2.5 text-xs">
              <div class="min-w-0">
                <span class="text-emerald-400 font-semibold">Drawing</span>
                <span class="text-gray-500 mx-2">·</span>
                <span class="text-gray-900 break-all">{{ card.drawing.filename }}</span>
              </div>
              <a *ngIf="card.drawing.file_path"
                 [href]="fileUrl(card.drawing.file_path)"
                 target="_blank"
                 rel="noopener noreferrer"
                 class="shrink-0 text-emerald-400 hover:text-emerald-300 font-semibold">
                Download
              </a>
            </div>

            <div *ngFor="let file of card.attachments"
                 class="flex items-center justify-between gap-3 rounded-lg border border-gray-200 bg-white/50 px-3 py-2.5 text-xs">
              <div class="min-w-0">
                <span class="text-emerald-400 font-semibold">{{ attachmentTypeLabel(file) }}</span>
                <span class="text-gray-500 mx-2">·</span>
                <span class="text-gray-900 break-all">{{ file.filename }}</span>
                <span *ngIf="file.file_size" class="text-gray-500 ml-2">({{ formatFileSize(file.file_size) }})</span>
              </div>
              <a [href]="fileUrl(file.file_path)"
                 target="_blank"
                 rel="noopener noreferrer"
                 class="shrink-0 text-emerald-400 hover:text-emerald-300 font-semibold">
                Download
              </a>
            </div>
          </div>

          <div class="p-6 rounded-2xl bg-white border border-gray-200 shadow-sm rounded-2xl shadow-sm border border-gray-200 space-y-3 text-xs">
            <h3 class="font-bold text-sm text-gray-900 border-b border-gray-200 pb-3">Job Summary</h3>
            <div class="flex justify-between gap-3">
              <span class="text-gray-500">Customer</span>
              <span class="font-semibold text-gray-900 text-right">{{ (card.customer?.company_name || card.customer?.name || 'N/A') | customerName }}</span>
            </div>
            <div class="flex justify-between gap-3">
              <span class="text-gray-500">Material</span>
              <span class="font-semibold text-gray-900">{{ card.material_name }}<ng-container *ngIf="card.sub_material_name"> / {{ card.sub_material_name }}</ng-container> / {{ card.thickness_mm }}mm</span>
            </div>
            <div class="flex justify-between gap-3">
              <span class="text-gray-500">Assist Gas</span>
              <span class="font-semibold text-gray-900">{{ card.gas_type }}</span>
            </div>
            <div class="flex justify-between gap-3">
              <span class="text-gray-500">Machine / Op</span>
              <span class="font-semibold text-gray-900 text-right">
                {{ machineDisplayName(card) }}
                ({{ cuttingOperatorName(card) }})
              </span>
            </div>
            <div class="flex justify-between gap-3">
              <span class="text-gray-500">Status</span>
              <span class="font-semibold text-emerald-400">{{ card.status }}</span>
            </div>
          </div>
        </div>
      </div>

      <div *ngIf="jobCard() as card" class="print-only">
        <app-job-card-print [jobCard]="card"></app-job-card-print>
      </div>
    </div>
  `,
})
export class JobCardViewComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(ApiService);
  private readonly notification = inject(NotificationService);

  jobCard = signal<any | null>(null);
  loading = signal(true);
  loadFailed = signal(false);
  readonly machineDisplayName = machineDisplayName;
  readonly cuttingOperatorName = cuttingOperatorName;

  ngOnInit(): void {
    this.loadJobCard();
  }

  loadJobCard(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.loading.set(false);
      this.loadFailed.set(true);
      return;
    }

    this.loading.set(true);
    this.loadFailed.set(false);
    this.api.get<any>(`job-cards/${id}`).subscribe({
      next: (res) => {
        this.jobCard.set(res);
        this.loading.set(false);
        this.loadFailed.set(false);
      },
      error: () => {
        this.jobCard.set(null);
        this.loading.set(false);
        this.loadFailed.set(true);
        this.notification.error('Failed to load job card.');
      },
    });
  }

  printDocument(): void {
    window.print();
  }

  goBack(): void {
    const returnTo = this.route.snapshot.queryParamMap.get('returnTo');
    this.router.navigateByUrl(returnTo || '/production/cutting-qc/pending');
  }

  hasUploadedFiles(card: { attachments?: JobCardAttachment[]; drawing?: { filename?: string } | null }): boolean {
    return Boolean(card.drawing?.filename || card.attachments?.length);
  }

  attachmentTypeLabel(file: JobCardAttachment): string {
    return getAttachmentTypeLabel(file.attachment_type);
  }

  formatFileSize(bytes?: number): string {
    if (!bytes) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  fileUrl(filePath: string): string {
    return resolveFileUrl(filePath);
  }
}
