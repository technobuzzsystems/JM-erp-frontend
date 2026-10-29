import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { ChallanPrintComponent } from '../../components/challan-print/challan-print.component';
import { JobCardService } from '../../../job-card/services/job-card.service';

@Component({
  selector: 'app-challan-print-page',
  standalone: true,
  imports: [CommonModule, ChallanPrintComponent],
  template: `
    <!-- Top Bar (Hidden during print) -->
    <div class="no-print bg-slate-800 text-white p-4 flex items-center justify-between shadow-md">
      <div class="flex items-center gap-4">
        <button (click)="goBack()" class="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg flex items-center gap-2 transition-colors border border-slate-600">
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 16 16">
            <path fill-rule="evenodd" d="M15 8a.5.5 0 0 0-.5-.5H2.707l3.147-3.146a.5.5 0 1 0-.708-.708l-4 4a.5.5 0 0 0 0 .708l4 4a.5.5 0 0 0 .708-.708L2.707 8.5H14.5A.5.5 0 0 0 15 8z"/>
          </svg>
          Back
        </button>
        <h1 class="text-lg font-semibold">Print Delivery Challan</h1>
      </div>
      <button (click)="printPage()" class="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 rounded-lg font-medium shadow-sm transition-colors flex items-center gap-2">
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 16 16">
          <path d="M2.5 8a.5.5 0 1 0 0-1 .5.5 0 0 0 0 1z"/>
          <path d="M5 1a2 2 0 0 0-2 2v2H2a2 2 0 0 0-2 2v3a2 2 0 0 0 2 2h1v1a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2v-1h1a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-1V3a2 2 0 0 0-2-2H5zM4 3a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2H4V3zm1 5a2 2 0 0 0-2 2v1H2a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1h-1v-1a2 2 0 0 0-2-2H5zm7 2v3a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1z"/>
        </svg>
        Print
      </button>
    </div>

    <!-- Document Viewer Area -->
    <div class="viewer-bg py-8 min-h-screen">
      @if (loading()) {
        <div class="flex justify-center items-center h-64">
          <div class="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-600"></div>
        </div>
      } @else if (job()) {
        <!-- Render the original Challan component identically -->
        <app-challan-print [job]="job()" [challanInvoiceNumber]="invoiceNumber() || undefined" class="shadow-2xl"></app-challan-print>
      } @else {
        <div class="text-center text-red-500 mt-10">Failed to load Job Card.</div>
      }
    </div>
  `,
  styles: [`
    .viewer-bg {
      background-color: #f1f5f9; /* Tailwind slate-100 */
    }
    @media print {
      .no-print {
        display: none !important;
      }
      .viewer-bg {
        background-color: transparent;
        padding: 0;
        min-height: auto;
      }
      /* Remove shadow on print */
      ::ng-deep .shadow-2xl {
        box-shadow: none !important;
      }
    }
  `]
})
export class ChallanPrintPageComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private location = inject(Location);
  private jobCardService = inject(JobCardService);

  job = signal<any | null>(null);
  loading = signal(true);
  invoiceNumber = signal<string | null>(null);

  ngOnInit(): void {
    const jobId = this.route.snapshot.paramMap.get('id');
    this.invoiceNumber.set(this.route.snapshot.queryParamMap.get('invoice'));

    if (jobId) {
      this.jobCardService.getById(Number(jobId)).subscribe({
        next: (res: any) => {
          this.job.set(res.data || res);
          this.loading.set(false);
        },
        error: () => {
          this.loading.set(false);
        }
      });
    } else {
      this.loading.set(false);
    }
  }

  goBack(): void {
    this.location.back();
  }

  printPage(): void {
    window.print();
  }
}
