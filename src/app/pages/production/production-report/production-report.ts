import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ApiService } from '../../../core/services/api.service';
import { ActivatedRoute, Router } from '@angular/router';

@Component({
  selector: 'app-production-report',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="space-y-6">
      
      <!-- Actions Header -->
      <div class="flex items-center justify-between no-print border-b border-gray-200 dark:border-gray-200 pb-4">
        <div>
          <button (click)="goBack()" class="text-xs text-gray-500 hover:text-white flex items-center gap-1 mb-2">
            ← Back to job card
          </button>
          <h2 class="text-xl font-bold flex items-center gap-3">
            <span>CNC Nesting Production Report</span>
          </h2>
        </div>
        <button (click)="printReport()" 
                class="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 font-bold text-xs text-white rounded-xl shadow-md transition-all flex items-center gap-2">
          <span>🖨️</span> Print Report
        </button>
      </div>

      <!-- REPORT SHEET WRAPPER -->
      <div class="print-container bg-white text-black p-8 border border-slate-300 font-sans mx-auto max-w-[800px] shadow-sm rounded-lg" id="productionReportFrame">
        
        <!-- Header with Title & QR Code -->
        <div class="flex justify-between items-start border-b-2 border-black pb-4 mb-4">
          <div>
            <h1 class="text-2xl font-bold tracking-wide">Production Report</h1>
            <div class="text-xs mt-3 space-y-1">
              <div><span class="font-bold">BuildTime:</span> {{ report()?.build_time | date:'medium' }}</div>
              <div><span class="font-bold">TradeName:</span> {{ report()?.trade_name || 'HINDUSTAN LASER' }}</div>
              <div><span class="font-bold">JobNum:</span> {{ report()?.job_num }}</div>
              <div><span class="font-bold">ClientName:</span> {{ report()?.client_name }}</div>
              <div><span class="font-bold">PlateNum:</span> {{ report()?.plate_num }}</div>
            </div>
          </div>
          <!-- QR Code linking to digital system verification -->
          <div class="text-right flex flex-col items-end">
            <img [src]="qrCodeUrl()" 
                 alt="Report QR Code" 
                 class="w-24 h-24 border border-black p-1 bg-white ">
            <span class="text-[8px] uppercase tracking-wider mt-1 text-gray-500">Scan to Verify</span>
          </div>
        </div>

        <!-- Sheet Dimensions Table -->
        <table class="w-full text-left text-xs mb-6 border-collapse">
          <thead>
            <tr class="bg-slate-100 font-bold border-y border-black">
              <th class="py-2 px-2 border-r border-black">MaterialName</th>
              <th class="py-2 px-2 border-r border-black">Thickness</th>
              <th class="py-2 px-2 border-r border-black">SheetSize</th>
              <th class="py-2 px-2 border-r border-black">CuttingSize</th>
              <th class="py-2 px-2">NumOfSheet</th>
            </tr>
          </thead>
          <tbody>
            <tr class="border-b border-black">
              <td class="py-2 px-2 border-r border-black font-semibold">{{ report()?.material_name }}</td>
              <td class="py-2 px-2 border-r border-black">{{ report()?.thickness }}</td>
              <td class="py-2 px-2 border-r border-black font-semibold">{{ report()?.sheet_size }}</td>
              <td class="py-2 px-2 border-r border-black">{{ report()?.cutting_size }}</td>
              <td class="py-2 px-2 font-bold">{{ report()?.num_of_sheets }}</td>
            </tr>
          </tbody>
        </table>

        <!-- NESTING SCHEMATIC GRAPHIC PANEL (Matching second image layout) -->
        <div class="border border-black p-4 mb-6 relative bg-slate-50 flex flex-col items-center">
          <span class="absolute top-2 right-4 font-bold text-sm text-slate-800 font-mono">3kW, 6kW M/C</span>
          <h4 class="text-[9px] uppercase tracking-wider text-gray-500 font-bold mb-3">Sheet Nesting Visualizer</h4>
          
          <!-- Responsive Nesting SVG Diagram -->
          <svg viewBox="0 0 600 400" class="w-full max-w-[500px] border border-black bg-white shadow-sm">
            <!-- Draw Plate Sheet -->
            <rect x="10" y="10" width="580" height="380" fill="#f8fafc" stroke="#64748b" stroke-width="2" stroke-dasharray="4" />
            
            <!-- Draw Nested Parts dynamically from report coordinate map -->
            <g *ngFor="let part of nestedParts()">
              <circle *ngIf="part.type === 'circle'" 
                      [attr.cx]="part.cx" 
                      [attr.cy]="part.cy" 
                      [attr.r]="part.r" 
                      fill="#bae6fd" 
                      stroke="#0284c7" 
                      stroke-width="2" />
              <text *ngIf="part.type === 'circle'" 
                    [attr.x]="part.cx" 
                    [attr.y]="part.cy + 4" 
                    font-size="9" 
                    font-weight="bold" 
                    fill="#0369a1" 
                    text-anchor="middle">
                {{ part.label }}
              </text>
            </g>

            <!-- Draw helper gridlines or dimensions -->
            <text x="300" y="380" font-size="8" fill="#94a3b8" text-anchor="middle">Plate Sheet: 2000mm x 1000mm</text>
          </svg>
        </div>

        <!-- Cutting Metrics Table -->
        <table class="w-full text-left text-xs mb-6 border-collapse">
          <thead>
            <tr class="bg-slate-100 font-bold border-y border-black">
              <th class="py-2 px-2 border-r border-black">Utilization</th>
              <th class="py-2 px-2 border-r border-black">ScrapRate</th>
              <th class="py-2 px-2 border-r border-black">WasteWeight</th>
              <th class="py-2 px-2 border-r border-black">CutLength</th>
              <th class="py-2 px-2 border-r border-black">CuttingTime</th>
              <th class="py-2 px-2 border-r border-black">PunchNum</th>
              <th class="py-2 px-2 border-r border-black">PunchTime</th>
              <th class="py-2 px-2">TotalTime</th>
            </tr>
          </thead>
          <tbody>
            <tr class="border-b border-black">
              <td class="py-2.5 px-2 border-r border-black font-bold text-emerald-600">{{ report()?.utilization_rate }}%</td>
              <td class="py-2.5 px-2 border-r border-black">{{ report()?.scrap_rate }}%</td>
              <td class="py-2.5 px-2 border-r border-black font-semibold">{{ report()?.waste_weight_kg }} kg</td>
              <td class="py-2.5 px-2 border-r border-black font-mono">{{ report()?.cut_length_m }}m</td>
              <td class="py-2.5 px-2 border-r border-black">00:00:10</td>
              <td class="py-2.5 px-2 border-r border-black font-bold">{{ report()?.punch_num }}</td>
              <td class="py-2.5 px-2 border-r border-black">00:00:02</td>
              <td class="py-2.5 px-2 font-bold">00:00:16</td>
            </tr>
          </tbody>
        </table>

        <!-- Pricing Breakdowns Table -->
        <table class="w-full text-left text-xs border-collapse">
          <thead>
            <tr class="bg-slate-100 font-bold border-y border-black">
              <th class="py-2 px-2 border-r border-black">PriceInfo</th>
              <th class="py-2 px-2 border-r border-black">Price (₹)</th>
              <th class="py-2 px-2 border-r border-black">Count</th>
              <th class="py-2 px-2 text-right">TotalPrice (₹)</th>
            </tr>
          </thead>
          <tbody>
            <tr class="border-b border-black">
              <td class="py-2 px-2 border-r border-black font-bold text-slate-700">Sheet Price (/m2)</td>
              <td class="py-2 px-2 border-r border-black">925.000</td>
              <td class="py-2 px-2 border-r border-black">2.000</td>
              <td class="py-2 px-2 text-right font-semibold">1850.000</td>
            </tr>
            <tr class="border-b border-black">
              <td class="py-2 px-2 border-r border-black font-bold text-slate-700">Cutting Price (/m)</td>
              <td class="py-2 px-2 border-r border-black">50.000</td>
              <td class="py-2 px-2 border-r border-black">{{ report()?.cut_length_m }}</td>
              <td class="py-2 px-2 text-right font-semibold">25.400</td>
            </tr>
            <tr class="border-b border-black">
              <td class="py-2 px-2 border-r border-black font-bold text-slate-700">Working Price (/h)</td>
              <td class="py-2 px-2 border-r border-black">887.500</td>
              <td class="py-2 px-2 border-r border-black">0.004</td>
              <td class="py-2 px-2 text-right font-semibold">3.550</td>
            </tr>
            <tr class="border-b border-black">
              <td class="py-2 px-2 border-r border-black font-bold text-slate-700">Punch Price (/ind)</td>
              <td class="py-2 px-2 border-r border-black">1.000</td>
              <td class="py-2 px-2 border-r border-black">{{ report()?.punch_num }}.000</td>
              <td class="py-2 px-2 text-right font-semibold">4.000</td>
            </tr>
            <tr class="bg-slate-50 font-bold border-y border-black">
              <td colspan="3" class="py-2 px-2 border-r border-black text-right uppercase">Total Price (₹)</td>
              <td class="py-2 px-2 text-right text-emerald-600 font-extrabold text-sm">₹{{ report()?.total_price }}</td>
            </tr>
          </tbody>
        </table>

      </div>

    </div>
  `
})
export class ProductionReportComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(ApiService);

  report = signal<any | null>(null);
  qrCodeUrl = signal<string>('');
  nestedParts = signal<any[]>([]);

  ngOnInit() {
    this.loadReport();
  }

  loadReport() {
    const jobCardId = this.route.snapshot.paramMap.get('jobCardId');
    if (!jobCardId) return;

    this.api.get<any>(`production-reports/job-card/${jobCardId}`).subscribe({
      next: res => {
        this.report.set(res);
        this.qrCodeUrl.set(`https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=http://localhost:4200/%23/job-cards/${res.job_card_id}`);
        
        // Parse the nesting shapes coordinate map
        if (res.nesting_layout_data) {
          try {
            const parsed = JSON.parse(res.nesting_layout_data);
            this.nestedParts.set(parsed);
          } catch {
            this.nestedParts.set([]);
          }
        }
      },
      error: err => console.error(err)
    });
  }

  printReport() {
    window.print();
  }

  goBack() {
    const r = this.report();
    if (r) {
      this.router.navigate(['/job-cards', r.job_card_id]);
    } else {
      this.router.navigate(['/job-cards']);
    }
  }
}
