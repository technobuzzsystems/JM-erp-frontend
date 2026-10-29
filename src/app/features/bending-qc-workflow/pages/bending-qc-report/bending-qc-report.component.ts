import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ApiService } from '../../../../core/services/api.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { ArrowLeftIcon, PrinterIcon, LucideAngularModule } from 'lucide-angular';

@Component({
  selector: 'app-bending-qc-report',
  standalone: true,
  imports: [CommonModule, LucideAngularModule],
  templateUrl: './bending-qc-report.component.html',
  styleUrl: './bending-qc-report.component.scss'
})
export class BendingQcReportComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private api = inject(ApiService);
  private location = inject(Location);
  private notification = inject(NotificationService);

  readonly ArrowLeftIcon = ArrowLeftIcon;
  readonly PrinterIcon = PrinterIcon;

  qcId = signal<number | null>(null);
  inspection = signal<any | null>(null);
  loading = signal(true);

  ngOnInit() {
    this.route.paramMap.subscribe(params => {
      const id = params.get('qcId');
      if (id) {
        this.qcId.set(parseInt(id, 10));
        this.loadInspection();
      }
    });
  }

  loadInspection() {
    this.loading.set(true);
    this.api.get<any>(`qc-inspections/${this.qcId()}`).subscribe({
      next: (res) => {
        this.inspection.set(res);
        this.loading.set(false);
      },
      error: (err) => {
        this.notification.error('Failed to load inspection report');
        this.loading.set(false);
      }
    });
  }

  printReport() {
    window.print();
  }

  goBack() {
    this.location.back();
  }
}
