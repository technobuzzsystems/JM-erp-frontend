import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { JobCardService } from '../../../../features/job-card/services/job-card.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { ApiService } from '../../../../core/services/api.service';
import { finalize } from 'rxjs/operators';
import { ArrowLeftIcon } from 'lucide-angular';
import { LucideAngularModule } from 'lucide-angular';
import { BENDING_QC_REJECT_REASONS } from '../../constants/bending-qc-workflow.config';

interface DimensionRow {
  dimension: string;
  tolerance: string;
  instrument: string;
  samples: string[];
}

interface VisualChecks {
  dentScratch: 'YES' | 'NO' | 'N/A';
  fod: 'YES' | 'NO' | 'N/A';
  rust: 'YES' | 'NO' | 'N/A';
  burr: 'YES' | 'NO' | 'N/A';
  markingVerified: 'YES' | 'NO' | 'N/A';
  uncleanUnderfill: 'YES' | 'NO' | 'N/A';
  protectionProvided: 'YES' | 'NO' | 'N/A';
  [key: string]: string;
}

@Component({
  selector: 'app-bending-qc-inspection',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, LucideAngularModule],
  templateUrl: './bending-qc-inspection.component.html',
  styleUrl: './bending-qc-inspection.component.scss'
})
export class BendingQcInspectionComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private location = inject(Location);
  private jobCardService = inject(JobCardService);
  private api = inject(ApiService);
  private notification = inject(NotificationService);

  readonly ArrowLeftIcon = ArrowLeftIcon;

  jobCardId = signal<number | null>(null);
  inspectionId = signal<number | null>(null);
  jobCard = signal<any | null>(null);
  loading = signal(true);
  saving = signal(false);

  dimensionalRows = signal<DimensionRow[]>([]);
  visualChecks = signal<VisualChecks>({
    dentScratch: 'N/A',
    fod: 'N/A',
    rust: 'N/A',
    burr: 'N/A',
    markingVerified: 'N/A',
    uncleanUnderfill: 'N/A',
    protectionProvided: 'N/A',
  });

  acceptedQty = signal<number>(0);
  rejectedQty = signal<number>(0);
  reworkQty = signal<number>(0);
  
  actualPartsBent = signal<number | null>(null);
  actualBendsPerPart = signal<number | null>(null);
  bendingQcDeviationReason = signal<string>('');

  remarks = signal<string>('');
  rejectReason = signal<string>('');
  rejectReasonNote = signal<string>('');

  rejectReasons = BENDING_QC_REJECT_REASONS;

  showRejectDialog = signal(false);
  showSkipDialog = signal(false);

  ngOnInit() {
    this.route.paramMap.subscribe(params => {
      const id = params.get('id');
      if (id) {
        this.jobCardId.set(parseInt(id, 10));
        this.loadJobCardAndInspection();
      }
    });
  }

  loadJobCardAndInspection() {
    this.loading.set(true);
    
    // Fetch Job Card Details
    this.jobCardService.getById(this.jobCardId()!).subscribe({
      next: (job) => {
        this.jobCard.set(job);
        
        // Fetch existing inspection or create new draft
        this.api.get<any[]>(`job-cards/${job.id}/qc-inspections`).subscribe({
          next: (inspections) => {
            const draft = inspections.find(i => i.status === 'Draft' && i.inspection_type === 'Bending');
            if (draft) {
              this.populateDraft(draft);
              this.loading.set(false);
            } else {
              // Create new draft
              this.api.post<any>(`job-cards/${job.id}/qc-inspections`, { type: 'Bending' }).subscribe({
                next: (newDraft) => {
                  this.populateDraft(newDraft);
                  this.loading.set(false);
                },
                error: (err) => {
                  this.notification.error('Failed to create draft inspection');
                  this.loading.set(false);
                }
              });
            }
          },
          error: (err) => {
            this.notification.error('Failed to load inspections');
            this.loading.set(false);
          }
        });
      },
      error: (err) => {
        this.notification.error('Failed to load Job Card');
        this.loading.set(false);
      }
    });
  }

  populateDraft(draft: any) {
    this.inspectionId.set(draft.id);
    if (draft.dimensional_inspection) {
      this.dimensionalRows.set(draft.dimensional_inspection);
    } else {
      this.addDimensionRow(); // add empty row initially
    }
    
    if (draft.visual_inspection) {
      this.visualChecks.set(draft.visual_inspection);
    }
    
    this.acceptedQty.set(draft.accepted_qty || 0);
    this.rejectedQty.set(draft.rejected_qty || 0);
    this.reworkQty.set(draft.rework_qty || 0);
    
    // Default actuals to expected if not set
    if (this.jobCard()) {
      this.actualPartsBent.set(this.jobCard().job_qty || 0);
      this.actualBendsPerPart.set(this.jobCard().bending_strokes || 0);
    }
    
    this.remarks.set(draft.remarks || '');
  }

  addDimensionRow() {
    this.dimensionalRows.update(rows => {
      const lastRow = rows.length > 0 ? rows[rows.length - 1] : null;
      return [
        ...rows,
        { 
          dimension: '', 
          tolerance: lastRow ? lastRow.tolerance : '', 
          instrument: lastRow ? lastRow.instrument : '', 
          samples: ['', '', '', '', '', '', '', ''] 
        }
      ];
    });
  }

  removeDimensionRow(index: number) {
    this.dimensionalRows.update(rows => rows.filter((_, i) => i !== index));
  }

  saveDraft(showNotification = true) {
    if (!this.inspectionId()) return;
    this.saving.set(true);
    
    const payload = {
      dimensional_inspection: this.dimensionalRows(),
      visual_inspection: this.visualChecks(),
      accepted_qty: this.acceptedQty(),
      rejected_qty: this.rejectedQty(),
      remarks: this.remarks(),
    };

    this.api.put(`qc-inspections/${this.inspectionId()}`, payload)
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: () => {
          if (showNotification) this.notification.success('Draft saved successfully');
        },
        error: (err) => {
          if (showNotification) this.notification.error('Failed to save draft');
        }
      });
  }

  submitAction(action: 'pass' | 'rework' | 'reject' | 'skip' | 'save') {
    if ((action === 'pass' || action === 'skip') && this.jobCard()?.is_qc_blocked) {
      this.notification.error(
        'Job is blocked due to QC mismatch. Admin must activate the job before it can proceed.'
      );
      return;
    }

    if (action === 'reject') {
      this.showRejectDialog.set(true);
      return;
    }

    if (action === 'skip') {
      this.showSkipDialog.set(true);
      return;
    }

    if (action === 'pass') {
      const job = this.jobCard();
      const expectedParts = job?.job_qty || 0;
      const expectedBends = job?.bending_strokes || 0;
      const actualParts = this.actualPartsBent() || 0;
      const actualBends = this.actualBendsPerPart() || 0;

      if (actualParts !== expectedParts || actualBends !== expectedBends) {
        if (!this.bendingQcDeviationReason().trim()) {
          this.notification.error('A deviation reason is mandatory when actual bent quantities do not match the expected quantities.');
          return;
        }
        if (!this.remarks().trim()) {
          this.notification.error('Remarks are mandatory when actual bent quantities do not match the expected quantities.');
          return;
        }
      }
    }
    
    this.saveAndSubmit(action);
  }
  
  confirmReject() {
    if (!this.rejectReason()) {
      this.notification.error('Please select a reject reason');
      return;
    }
    if (this.rejectReason() === 'Other' && !this.rejectReasonNote().trim()) {
      this.notification.error('Please provide details for the reject reason');
      return;
    }
    
    this.saveAndSubmit('reject');
  }

  confirmSkip(): void {
    this.saveAndSubmit('skip');
    this.showSkipDialog.set(false);
  }

  saveAndSubmit(action: 'pass' | 'rework' | 'reject' | 'skip' | 'save') {
    if (!this.inspectionId()) return;
    this.saving.set(true);

    const payload: any = {
      action,
      dimensional_inspection: this.dimensionalRows(),
      visual_inspection: this.visualChecks(),
      accepted_qty: this.acceptedQty(),
      rejected_qty: this.rejectedQty(),
      remarks: this.remarks(),
      actual_parts_bent: this.actualPartsBent(),
      actual_bends_per_part: this.actualBendsPerPart(),
      bending_qc_deviation_reason: this.bendingQcDeviationReason(),
    };
    
    if (action === 'reject' || action === 'rework') {
       payload.reject_reason = this.rejectReason();
       payload.reject_reason_note = this.rejectReasonNote();
    }

    if (action === 'skip') {
      payload.remarks = 'Bending inspection report skipped';
    }

    this.api.post(`qc-inspections/${this.inspectionId()}/submit`, payload)
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: () => {
          const message = action === 'skip'
            ? 'Bending inspection skipped. Job moved to next stage.'
            : action === 'save'
              ? 'Inspection report saved successfully'
              : `QC Inspection ${action === 'pass' ? 'Passed' : (action === 'rework' ? 'Sent to Rework' : 'Rejected')} successfully`;
          this.notification.success(message);
          this.location.back();
        },
        error: (err: any) => {
          this.notification.error(err?.error?.error || 'Failed to submit QC Inspection');
        }
      });
  }

  setVisualCheck(key: keyof VisualChecks, value: 'YES' | 'NO' | 'N/A') {
    this.visualChecks.update(checks => ({
      ...checks,
      [key]: value
    }));
  }
}
