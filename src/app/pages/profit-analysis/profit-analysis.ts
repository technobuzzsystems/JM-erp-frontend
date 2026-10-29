import { Component, inject, signal, OnInit, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import { CustomerNamePipe } from '../../core/pipes/customer-name.pipe';

interface CostBreakdown {
  sheet_cost: number;
  cutting_cost: number;
  working_cost: number;
  punch_cost: number;
}

interface MoneyBag {
  material: number;
  cutting: number;
  punch: number;
  bending: number;
  work: number;
  total: number;
}

interface ProfitFormulas {
  revenue: string;
  cost: string;
  profit: string;
  margin: string;
}

interface ProfitSummary {
  total_revenue: number;
  total_cost: number;
  net_profit: number;
  profit_margin_pct: number;
  invoiced_jobs?: number;
  unbilled_jobs?: number;
  jobs_with_cost?: number;
  got?: { billed_revenue: number; material: number; work: number };
  invested?: MoneyBag;
  wip?: MoneyBag;
  material?: {
    invested: number;
    got: number;
    profit: number;
    customer_supplied: number;
    wip: number;
  };
  cost_breakdown: CostBreakdown;
  formulas?: ProfitFormulas;
}

interface JobAnalysis {
  job_number: string;
  company_name: string;
  status: string;
  job_date?: string;
  invoiced?: boolean;
  material_source?: 'own' | 'customer';
  revenue: number;
  got?: number;
  invested?: number;
  material_invested?: number;
  work_invested?: number;
  material_got?: number;
  cost: number;
  profit: number;
  actual_profit?: number | null;
  margin_percentage: number;
}

interface ProfitResponse {
  summary: ProfitSummary;
  jobs: JobAnalysis[];
  total: number;
  page: number;
  limit: number;
}

function padDatePart(value: number): string {
  return String(value).padStart(2, '0');
}

function toYmd(date: Date): string {
  return `${date.getFullYear()}-${padDatePart(date.getMonth() + 1)}-${padDatePart(date.getDate())}`;
}

function currentMonthRange(): { from: string; to: string } {
  const now = new Date();
  return {
    from: toYmd(new Date(now.getFullYear(), now.getMonth(), 1)),
    to: toYmd(new Date(now.getFullYear(), now.getMonth() + 1, 0)),
  };
}

@Component({
  selector: 'app-profit-analysis',
  standalone: true,
  imports: [CommonModule, FormsModule, CustomerNamePipe],
  template: `
    <div class="space-y-6">

      <div class="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
        <div>
          <h2 class="text-xl font-bold">Profitability & Margin Analysis</h2>
          <p class="text-xs text-gray-500 mt-1">
            Actual profit = money you billed − money you invested on those same invoiced jobs.
          </p>
        </div>
        <div class="relative">
          <span class="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-[16px]">calendar_month</span>
          <select [(ngModel)]="timePeriod" (ngModelChange)="onTimePeriodChange()"
                  class="pl-9 pr-8 py-2 bg-gray-50 border border-gray-200 rounded-xl outline-none appearance-none text-xs font-medium text-gray-700 cursor-pointer focus:border-emerald-500 transition-colors">
            <option value="month">This Month</option>
            <option value="quarter">This Quarter</option>
            <option value="year">This Year</option>
            <option value="all">All Time</option>
          </select>
        </div>
      </div>

      <div class="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-2">
        <p class="font-bold text-slate-800 uppercase tracking-wider text-[11px]">How to read actual profit</p>
        <ul class="space-y-1.5 leading-relaxed">
          <li><span class="font-semibold text-slate-800">You got:</span> Tax Invoice amount (ex-GST) billed to the customer.</li>
          <li><span class="font-semibold text-slate-800">You invested:</span> Own-sheet material (weight × material rate) + cutting + punch + bending on those billed jobs. Customer-supplied sheets are not your money.</li>
          <li><span class="font-semibold text-slate-800">Actual profit:</span> You got − you invested. Unbilled jobs are not counted as loss — that money is still in production.</li>
        </ul>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-3 gap-6 text-gray-900">
        <div class="p-6 rounded-2xl bg-white border border-gray-200 shadow-sm space-y-2">
          <p class="text-xs text-gray-500 font-semibold uppercase tracking-wider">You got (billed)</p>
          <h3 class="text-3xl font-extrabold text-emerald-600">₹{{ formatMoney(summary()?.total_revenue) }}</h3>
          <p class="text-[10px] text-gray-500">
            {{ summary()?.invoiced_jobs || 0 }} invoiced jobs in this period
          </p>
        </div>

        <div class="p-6 rounded-2xl bg-white border border-gray-200 shadow-sm space-y-2">
          <p class="text-xs text-gray-500 font-semibold uppercase tracking-wider">You invested (on billed jobs)</p>
          <h3 class="text-3xl font-extrabold text-rose-500">₹{{ formatMoney(summary()?.invested?.total ?? summary()?.total_cost) }}</h3>
          <p class="text-[10px] text-gray-500">
            Material ₹{{ formatMoney(summary()?.invested?.material) }}
            + work ₹{{ formatMoney(summary()?.invested?.work) }}
          </p>
        </div>

        <div class="p-6 rounded-2xl bg-white border border-gray-200 shadow-sm space-y-2">
          <p class="text-xs text-gray-500 font-semibold uppercase tracking-wider">Actual profit</p>
          <h3 class="text-3xl font-extrabold" [class.text-teal-600]="(summary()?.net_profit || 0) >= 0" [class.text-rose-600]="(summary()?.net_profit || 0) < 0">
            ₹{{ formatMoney(summary()?.net_profit) }}
            <span class="text-xs font-semibold text-gray-500">({{ (summary()?.profit_margin_pct || 0).toFixed(1) }}% margin)</span>
          </h3>
          <p class="text-[10px] text-gray-500">Billed revenue minus your investment on those jobs</p>
        </div>
      </div>

      @if ((summary()?.unbilled_jobs || 0) > 0) {
        <div class="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-sm text-amber-900 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <p class="font-bold text-xs uppercase tracking-wider text-amber-800">Still in production (not billed)</p>
            <p class="text-xs mt-1">
              {{ summary()?.unbilled_jobs }} jobs have cost sitting with you. This is not a loss until you invoice them.
            </p>
          </div>
          <div class="text-right shrink-0">
            <p class="text-lg font-extrabold">₹{{ formatMoney(summary()?.wip?.total) }}</p>
            <p class="text-[11px] text-amber-800">
              Material ₹{{ formatMoney(summary()?.wip?.material) }}
              · Work ₹{{ formatMoney(summary()?.wip?.work) }}
            </p>
          </div>
        </div>
      }

      <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div class="p-6 rounded-2xl bg-white border border-gray-200 shadow-sm space-y-5">
          <h3 class="font-bold text-sm text-gray-900 border-b border-gray-200 pb-3">Material: you invest vs you get</h3>
          <p class="text-[11px] text-gray-500 -mt-2">
            Own sheets only. Customer-supplied material is not your investment.
          </p>

          <div class="space-y-3 text-xs">
            <div class="flex justify-between font-semibold">
              <span class="text-gray-500">Material you invested</span>
              <span class="text-rose-600">₹{{ formatMoney(summary()?.material?.invested) }}</span>
            </div>
            <div class="flex justify-between font-semibold">
              <span class="text-gray-500">Material you got back (from invoices)</span>
              <span class="text-emerald-600">₹{{ formatMoney(summary()?.material?.got) }}</span>
            </div>
            <div class="flex justify-between font-bold border-t border-gray-100 pt-2">
              <span>Material profit</span>
              <span [class.text-teal-600]="(summary()?.material?.profit || 0) >= 0" [class.text-rose-600]="(summary()?.material?.profit || 0) < 0">
                ₹{{ formatMoney(summary()?.material?.profit) }}
              </span>
            </div>
            @if ((summary()?.material?.customer_supplied || 0) > 0) {
              <p class="text-[11px] text-gray-500 pt-1">
                Customer sheets (not your money): ₹{{ formatMoney(summary()?.material?.customer_supplied) }}
              </p>
            }
            @if ((summary()?.material?.wip || 0) > 0) {
              <p class="text-[11px] text-amber-700">
                Own-sheet material still in unbilled jobs: ₹{{ formatMoney(summary()?.material?.wip) }}
              </p>
            }
          </div>

          <h3 class="font-bold text-sm text-gray-900 border-b border-gray-200 pb-3 pt-2">Work invested on billed jobs</h3>
          <div class="space-y-4 text-xs text-gray-500">
            <div class="space-y-1.5">
              <div class="flex justify-between font-semibold">
                <span>Cutting length</span>
                <span class="text-gray-900">₹{{ formatMoney(summary()?.invested?.cutting) }}</span>
              </div>
              <div class="w-full bg-gray-100 h-2 rounded-full overflow-hidden">
                <div class="bg-cyan-500 h-full rounded-full" [style.width]="calcPct(summary()?.invested?.cutting) + '%'"></div>
              </div>
            </div>
            <div class="space-y-1.5">
              <div class="flex justify-between font-semibold">
                <span>Bending / machine &amp; gas</span>
                <span class="text-gray-900">₹{{ formatMoney(summary()?.invested?.bending) }}</span>
              </div>
              <div class="w-full bg-gray-100 h-2 rounded-full overflow-hidden">
                <div class="bg-indigo-500 h-full rounded-full" [style.width]="calcPct(summary()?.invested?.bending) + '%'"></div>
              </div>
            </div>
            <div class="space-y-1.5">
              <div class="flex justify-between font-semibold">
                <span>Punch / piercing</span>
                <span class="text-gray-900">₹{{ formatMoney(summary()?.invested?.punch) }}</span>
              </div>
              <div class="w-full bg-gray-100 h-2 rounded-full overflow-hidden">
                <div class="bg-purple-500 h-full rounded-full" [style.width]="calcPct(summary()?.invested?.punch) + '%'"></div>
              </div>
            </div>
            <div class="flex justify-between font-semibold pt-1 border-t border-gray-100">
              <span>Work you got back</span>
              <span class="text-emerald-600">₹{{ formatMoney(summary()?.got?.work) }}</span>
            </div>
          </div>
        </div>

        <div class="lg:col-span-2 p-6 rounded-2xl bg-white border border-gray-200 shadow-sm space-y-4">
          <h3 class="font-bold text-sm text-gray-900 border-b border-gray-200 pb-3">Job profitability ledger</h3>

          <div class="overflow-x-auto">
            <table class="w-full text-left text-xs border-collapse">
              <thead>
                <tr class="text-gray-500 border-b border-gray-200">
                  <th class="py-2.5">Job Card</th>
                  <th class="py-2.5">Customer</th>
                  <th class="py-2.5">Sheet</th>
                  <th class="py-2.5 text-right">You got (₹)</th>
                  <th class="py-2.5 text-right">You invested (₹)</th>
                  <th class="py-2.5 text-right">Actual profit</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let job of jobs()" class="border-b border-gray-100 hover:bg-gray-50">
                  <td class="py-3 font-semibold text-emerald-600">{{ job.job_number }}</td>
                  <td class="py-3 font-semibold text-gray-900">{{ job.company_name | customerName }}</td>
                  <td class="py-3">
                    <span class="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider"
                          [ngClass]="job.material_source === 'customer' ? 'bg-sky-50 text-sky-700' : 'bg-slate-100 text-slate-700'">
                      {{ job.material_source === 'customer' ? 'Customer' : 'Own' }}
                    </span>
                  </td>
                  <td class="py-3 text-right">₹{{ (job.got ?? job.revenue).toFixed(2) }}</td>
                  <td class="py-3 text-right text-rose-500">
                    ₹{{ (job.invested ?? job.cost).toFixed(2) }}
                    <div class="text-[10px] text-gray-400 font-medium">
                      Mat ₹{{ (job.material_invested || 0).toFixed(2) }}
                    </div>
                  </td>
                  <td class="py-3 text-right font-bold">
                    <ng-container *ngIf="job.invoiced; else pendingProfit">
                      <span [class.text-emerald-600]="(job.actual_profit ?? job.profit) >= 0" [class.text-rose-600]="(job.actual_profit ?? job.profit) < 0">
                        ₹{{ (job.actual_profit ?? job.profit).toFixed(2) }}
                      </span>
                      <span class="text-[10px] text-gray-500 font-medium">
                        ({{ job.margin_percentage.toFixed(1) }}%)
                      </span>
                    </ng-container>
                    <ng-template #pendingProfit>
                      <span class="text-[10px] text-amber-700 font-semibold">Pending invoice</span>
                    </ng-template>
                  </td>
                </tr>
                <tr *ngIf="!jobs().length && !loading()">
                  <td colspan="6" class="text-center py-6 text-gray-500">No jobs in this period.</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div *ngIf="jobsTotal() > 0" class="flex items-center justify-between pt-2 text-xs text-gray-500">
            <span>Showing {{ jobs().length }} of {{ jobsTotal() }} jobs</span>
            <div class="flex items-center gap-2">
              <button type="button"
                      [disabled]="jobsPage() <= 1 || loading()"
                      (click)="goToJobsPage(jobsPage() - 1)"
                      class="px-3 py-1.5 rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-gray-100">
                Previous
              </button>
              <span>Page {{ jobsPage() }} / {{ jobsTotalPages() }}</span>
              <button type="button"
                      [disabled]="jobsPage() >= jobsTotalPages() || loading()"
                      (click)="goToJobsPage(jobsPage() + 1)"
                      class="px-3 py-1.5 rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-gray-100">
                Next
              </button>
            </div>
          </div>
        </div>
      </div>

    </div>
  `
})
export class ProfitAnalysisComponent implements OnInit {
  private readonly api = inject(ApiService);

  data = signal<ProfitResponse | null>(null);
  jobs = signal<JobAnalysis[]>([]);
  jobsTotal = signal(0);
  jobsPage = signal(1);
  jobsLimit = signal(20);
  jobsTotalPages = signal(1);
  loading = signal(false);

  timePeriod = 'month';
  startDate = currentMonthRange().from;
  endDate = currentMonthRange().to;

  readonly summary = computed(() => this.data()?.summary ?? null);

  readonly breakdownTotal = computed(() => {
    const invested = this.summary()?.invested;
    if (invested) {
      return (invested.material || 0) + (invested.work || 0);
    }
    const breakdown = this.summary()?.cost_breakdown;
    if (!breakdown) return 0;
    return (breakdown.sheet_cost || 0)
      + (breakdown.cutting_cost || 0)
      + (breakdown.working_cost || 0)
      + (breakdown.punch_cost || 0);
  });

  ngOnInit() {
    this.loadProfitAnalysis();
  }

  onTimePeriodChange() {
    const today = new Date();

    if (this.timePeriod === 'all') {
      this.startDate = '';
      this.endDate = '';
    } else if (this.timePeriod === 'month') {
      const range = currentMonthRange();
      this.startDate = range.from;
      this.endDate = range.to;
    } else if (this.timePeriod === 'quarter') {
      const quarter = Math.floor(today.getMonth() / 3);
      this.startDate = toYmd(new Date(today.getFullYear(), quarter * 3, 1));
      this.endDate = toYmd(today);
    } else if (this.timePeriod === 'year') {
      this.startDate = toYmd(new Date(today.getFullYear(), 0, 1));
      this.endDate = toYmd(today);
    }

    this.jobsPage.set(1);
    this.loadProfitAnalysis();
  }

  loadProfitAnalysis() {
    this.loading.set(true);

    const params: Record<string, string | number> = {
      page: this.jobsPage(),
      limit: this.jobsLimit(),
    };

    if (this.startDate) params['start_date'] = this.startDate;
    if (this.endDate) params['end_date'] = this.endDate;

    this.api.get<ProfitResponse>('reports/profit-analysis', params).subscribe({
      next: res => {
        this.data.set(res);
        this.jobs.set(res.jobs ?? []);
        this.jobsTotal.set(res.total ?? 0);
        this.jobsPage.set(res.page ?? 1);
        this.jobsLimit.set(res.limit ?? 20);
        this.jobsTotalPages.set(Math.max(1, Math.ceil((res.total ?? 0) / (res.limit || 20))));
        this.loading.set(false);
      },
      error: err => {
        console.error(err);
        this.loading.set(false);
      }
    });
  }

  goToJobsPage(nextPage: number) {
    if (nextPage < 1 || nextPage > this.jobsTotalPages()) return;
    this.jobsPage.set(nextPage);
    this.loadProfitAnalysis();
  }

  formatMoney(value?: number): string {
    return (Number(value) || 0).toFixed(2);
  }

  calcPct(val?: number): number {
    const total = this.breakdownTotal() || this.summary()?.total_cost || 0;
    if (total === 0 || !val) return 0;
    return Math.min(100, (val / total) * 100);
  }
}
