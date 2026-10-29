import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ApiService } from '../../../../core/services/api.service';
import { PrinterIcon, ArrowLeftIcon } from 'lucide-angular';
import { LucideAngularModule } from 'lucide-angular';

@Component({
  selector: 'app-cutting-qc-report',
  standalone: true,
  imports: [CommonModule, LucideAngularModule],
  templateUrl: './cutting-qc-report.component.html',
  styleUrl: './cutting-qc-report.component.scss'
})
export class CuttingQcReportComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private api = inject(ApiService);
  private location = inject(Location);

  readonly PrinterIcon = PrinterIcon;
  readonly ArrowLeftIcon = ArrowLeftIcon;

  qcId = signal<number | null>(null);
  inspection = signal<any | null>(null);
  loading = signal(true);

  ngOnInit() {
    this.route.paramMap.subscribe(params => {
      const id = params.get('qcId');
      if (id) {
        this.qcId.set(parseInt(id, 10));
        this.loadReport();
      }
    });
  }

  loadReport() {
    this.loading.set(true);
    this.api.get<any>(`qc-inspections/${this.qcId()}`).subscribe({
      next: (data) => {
        this.inspection.set(data);
        this.loading.set(false);
      },
      error: (err) => {
        console.error(err);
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
