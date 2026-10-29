import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { ApiService } from '../../core/services/api.service';
import { NotificationService } from '../../core/services/notification.service';
import { DialogService } from '../../core/services/dialog.service';
import { RouterLink } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { FormsModule } from '@angular/forms';
import { MatDialogModule, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';

@Component({
  selector: 'app-variance-rework-dialog',
  standalone: true,
  imports: [CommonModule, FormsModule, MatDialogModule, MatButtonModule],
  template: `
    <h2 mat-dialog-title class="!text-base !font-bold">Variance / Rework Required</h2>
    <mat-dialog-content class="!text-sm !flex !flex-col !gap-3">
      <p>Job Card #{{ data.job.job_id }} is blocked at {{ data.job.stage }}: {{ data.job.reason }}</p>
      <p class="text-xs text-gray-500">
        @if (isBendingStrokeMismatch) {
          Scrap / Fresh Sheet keeps the previous good strokes and sends remaining strokes back to Bending QC.
          Short Close accepts the variance and continues to the next process.
        } @else {
          Scrap / Fresh Sheet sends the job back to cutting (Pending) for recut and Cutting QC again.
          After Cutting QC pass, bending jobs return to bending. Short Close accepts the variance and continues to the next process.
        }
      </p>
      
      <div class="flex flex-col gap-1">
        <label class="text-xs font-semibold text-gray-700">Rework Quantity (remaining {{ isBendingStrokeMismatch ? 'strokes' : 'pieces' }}):</label>
        <input type="number" min="1" [(ngModel)]="reworkQty" class="border rounded p-2 text-sm w-full" />
      </div>

      <div class="flex flex-col gap-1">
        <label class="text-xs font-semibold text-gray-700">Admin Action:</label>
        <select [(ngModel)]="materialSource" class="border rounded p-2 text-sm w-full">
          @if (isBendingStrokeMismatch) {
            <option value="Scrap">Use Scrap Material — remaining stroke QC</option>
            <option value="Fresh Sheet">Use Fresh Sheet — remaining stroke QC</option>
          } @else {
            <option value="Scrap">Use Scrap Material — recut + Cutting QC</option>
            <option value="Fresh Sheet">Use Fresh Sheet — recut + Cutting QC</option>
          }
          <option value="Short Close">Short Close (Accept Variance)</option>
        </select>
      </div>
    </mat-dialog-content>
    <mat-dialog-actions align="end" class="!gap-2">
      <button mat-button (click)="close()">Cancel</button>
      <button mat-flat-button color="primary" (click)="submit()">Submit & Activate</button>
    </mat-dialog-actions>
  `,
})
export class VarianceReworkDialogComponent implements OnInit {
  data = inject(MAT_DIALOG_DATA);
  dialogRef = inject(MatDialogRef);
  materialSource = 'Scrap';
  reworkQty = 0;

  get isBendingStrokeMismatch(): boolean {
    const stage = this.data?.job?.stage;
    const reason = String(this.data?.job?.reason || '');
    return stage === 'Bending QC' && !reason.startsWith('Bending QC rejected');
  }

  ngOnInit() {
    const remaining = Number(this.data?.job?.remaining_qty);
    const jobQty = Number(this.data?.job?.job_qty);
    this.reworkQty = remaining > 0 ? remaining : (jobQty > 0 ? jobQty : 1);
  }

  submit() {
    this.dialogRef.close({ material_source: this.materialSource, rework_qty: this.reworkQty });
  }
  close() {
    this.dialogRef.close(null);
  }
}

@Component({
  selector: 'app-qc-blocked-jobs',
  standalone: true,
  imports: [CommonModule, RouterLink, DatePipe],
  templateUrl: './qc-blocked-jobs.html',
})
export class QcBlockedJobsComponent implements OnInit {
  private api = inject(ApiService);
  private notification = inject(NotificationService);
  private dialog = inject(MatDialog);
  private dialogs = inject(DialogService);

  loading = signal(false);
  blockedJobs = signal<any[]>([]);
  unblockingJobId = signal<number | null>(null);

  ngOnInit() {
    this.fetchBlockedJobs();
  }

  fetchBlockedJobs() {
    this.loading.set(true);
    this.api.get<any>('dashboard/admin', { all: '1' }).subscribe({
      next: (res) => {
        this.blockedJobs.set(res.blockedJobs || []);
        this.loading.set(false);
      },
      error: () => {
        this.notification.error('Failed to load blocked jobs');
        this.loading.set(false);
      }
    });
  }

  activateBlockedJob(job: any) {
    if (!job?.id || this.unblockingJobId()) return;

    // The API maps qc_block_stage to 'stage' and cutting_qc_actual_qty to 'reported_qty'
    // It doesn't return job_qty directly here, but we can assume if it's 'Cutting QC' and has a mismatch reason
    if (job.stage === 'Cutting QC' || job.stage === 'Bending QC') {
      this.dialog.open(VarianceReworkDialogComponent, {
        width: '450px',
        disableClose: true,
        data: { job }
      }).afterClosed().subscribe((result) => {
        if (result) {
          this.unblockingJobId.set(job.id);
          this.api.post(`job-cards/${job.id}/unblock-qc`, result).subscribe({
            next: () => {
              this.notification.success(`Job activated successfully.`);
              this.unblockingJobId.set(null);
              this.fetchBlockedJobs();
            },
            error: (err: any) => {
              this.unblockingJobId.set(null);
              this.notification.error(err?.error?.error || 'Failed to activate job card.');
            },
          });
        }
      });
      return;
    }

    this.dialogs.confirm({
      title: 'Activate Job',
      message: `Are you sure you want to activate Job Card #${job.job_number}? This will unblock it and move it to the appropriate stage.`,
      confirmText: 'Activate',
      cancelText: 'Cancel',
      tone: 'primary',
      icon: 'play_circle',
    }).subscribe((confirmed) => {
      if (confirmed) {
        this.unblockingJobId.set(job.id);
        this.api.post(`job-cards/${job.id}/unblock-qc`, {}).subscribe({
          next: () => {
            this.notification.success(`Job activated. It can now proceed to the next stage.`);
            this.unblockingJobId.set(null);
            this.fetchBlockedJobs();
          },
          error: (err: any) => {
            this.unblockingJobId.set(null);
            this.notification.error(err?.error?.error || 'Failed to activate job card.');
          },
        });
      }
    });
  }
}
