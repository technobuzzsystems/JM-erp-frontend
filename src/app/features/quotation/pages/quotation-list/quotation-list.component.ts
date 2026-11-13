import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../../core/services/auth.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { DialogService } from '../../../../core/services/dialog.service';
import { Quotation, QuotationService } from '../../quotation.service';
import { CustomerNamePipe } from '../../../../core/pipes/customer-name.pipe';

@Component({
  selector: 'app-quotation-list',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, CustomerNamePipe],
  template: `
    <div class="space-y-6">
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 class="text-xl font-bold">Quotations</h2>
          <p class="text-xs text-gray-500">Prepare a customer quotation, then print and share it.</p>
        </div>
        <div class="flex flex-wrap gap-2 self-start">
          <a routerLink="/inquiries" [queryParams]="{ new: '1' }"
             class="px-5 py-3 rounded-xl border border-gray-200 font-bold text-xs text-gray-800">
            New enquiry
          </a>
          <a *ngIf="canCreate()" routerLink="/quotations/new"
             class="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-bold text-xs text-white">
            New Quotation
          </a>
        </div>
      </div>

      <div class="p-6 rounded-2xl bg-white border border-gray-200 shadow-sm space-y-4">
        <div class="flex flex-col sm:flex-row sm:items-center gap-3">
          <input type="text" [(ngModel)]="searchQuery" (ngModelChange)="load()"
                 class="w-full sm:max-w-md px-4 py-3 rounded-xl bg-white border border-gray-200 text-sm outline-none focus:border-emerald-500"
                 placeholder="Search quotation number or customer">
          <select [(ngModel)]="statusFilter" (ngModelChange)="load()"
                  class="px-4 py-3 rounded-xl bg-white border border-gray-200 text-sm outline-none focus:border-emerald-500">
            <option value="">All statuses</option>
            <option *ngFor="let status of statuses" [value]="status">{{ status }}</option>
          </select>
          <button type="button" (click)="printTogether()" [disabled]="selectedIds().length < 2"
                  class="px-4 py-3 rounded-xl bg-slate-900 text-white text-xs font-bold disabled:opacity-40">
            Print selected together
          </button>
        </div>
        <p class="text-[11px] text-gray-500">Tick two or more quotations of the same customer to print them on one sheet.</p>

        <div class="overflow-x-auto">
          <table class="w-full text-left text-xs border-collapse">
            <thead>
              <tr class="text-gray-500 border-b border-gray-200">
                <th class="py-3 px-3 w-8"></th>
                <th class="py-3 px-3">Number</th>
                <th class="py-3 px-3">Date</th>
                <th class="py-3 px-3">Customer</th>
                <th class="py-3 px-3">Status</th>
                <th class="py-3 px-3 text-right">Total without GST</th>
                <th class="py-3 px-3 text-right">Grand total</th>
                <th class="py-3 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let quote of quotations()" class="border-b border-gray-100 hover:bg-gray-50">
                <td class="py-3 px-3">
                  <input type="checkbox" [checked]="isSelected(quote.id)" (change)="toggle(quote.id)" class="accent-emerald-600">
                </td>
                <td class="py-3 px-3 font-semibold text-gray-900">{{ quote.quotation_number }}</td>
                <td class="py-3 px-3">{{ quote.quotation_date }}</td>
                <td class="py-3 px-3">{{ quote.customer_name | customerName }}</td>
                <td class="py-3 px-3">
                  <span class="px-2 py-1 rounded-full bg-slate-100 text-slate-700 font-semibold">{{ quote.status }}</span>
                </td>
                <td class="py-3 px-3 text-right font-semibold">₹{{ withoutGst(quote) | number:'1.2-2' }}</td>
                <td class="py-3 px-3 text-right font-semibold">₹{{ quote.grand_total | number:'1.2-2' }}</td>
                <td class="py-3 px-3 text-right space-x-2 whitespace-nowrap">
                  <a [routerLink]="['/quotations', quote.id, 'edit']" class="text-emerald-700 font-semibold">Open</a>
                  <a [routerLink]="['/quotations', quote.id, 'print']" class="text-slate-700 font-semibold">Print</a>
                  <button *ngIf="canDelete() && quote.status === 'Draft'" type="button" (click)="onDelete(quote)"
                          class="text-rose-600 font-semibold">Delete</button>
                </td>
              </tr>
              <tr *ngIf="!quotations().length">
                <td colspan="8" class="text-center py-8 text-gray-500">No quotations yet.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `,
})
export class QuotationListComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly quotationsApi = inject(QuotationService);
  private readonly auth = inject(AuthService);
  private readonly notification = inject(NotificationService);
  private readonly dialog = inject(DialogService);
  quotations = signal<Quotation[]>([]);
  selectedIds = signal<number[]>([]);
  statuses = ['Draft', 'Sent', 'Approved', 'Rejected'];
  searchQuery = '';
  statusFilter = '';

  ngOnInit() {
    this.load();
  }

  isSelected(id: number) {
    return this.selectedIds().includes(id);
  }

  toggle(id: number) {
    const current = this.selectedIds();
    this.selectedIds.set(current.includes(id) ? current.filter((value) => value !== id) : [...current, id]);
  }

  printTogether() {
    const chosen = this.quotations().filter((quote) => this.selectedIds().includes(quote.id));
    if (chosen.length < 2) {
      this.notification.error('Select at least two quotations.');
      return;
    }
    const keys = new Set(chosen.map((quote) => this.customerKey(quote)));
    if (keys.size > 1) {
      this.notification.error('Select quotations of one customer only.');
      return;
    }
    this.router.navigate(['/quotations/print/combined'], {
      queryParams: { ids: chosen.map((quote) => quote.id).join(',') },
    });
  }

  withoutGst(quote: Quotation) {
    return (Number(quote.taxable_amount) || 0) + (Number(quote.extra_amount) || 0) - (Number(quote.discount_amount) || 0);
  }

  canCreate() {
    return this.auth.hasPermission('quotation.create');
  }

  canDelete() {
    return this.auth.hasPermission('quotation.delete');
  }

  load() {
    const params: { search?: string; status?: string } = {};
    if (this.searchQuery.trim()) params.search = this.searchQuery.trim();
    if (this.statusFilter) params.status = this.statusFilter;
    this.quotationsApi.list(params).subscribe({
      next: (res) => {
        const rows = res.quotations || [];
        this.quotations.set(rows);
        const ids = new Set(rows.map((quote) => quote.id));
        this.selectedIds.set(this.selectedIds().filter((id) => ids.has(id)));
      },
      error: () => this.notification.error('Failed to load quotations.'),
    });
  }

  onDelete(quote: Quotation) {
    this.dialog.confirm({
      title: 'Delete quotation',
      message: `Delete draft ${quote.quotation_number}?`,
      confirmText: 'Delete',
      tone: 'danger',
    }).subscribe((ok) => {
      if (!ok) return;
      this.quotationsApi.remove(quote.id).subscribe({
        next: () => {
          this.notification.success('Quotation deleted.');
          this.load();
        },
        error: (err) => this.notification.error(err?.error?.error || 'Failed to delete quotation.'),
      });
    });
  }

  private customerKey(quote: Quotation) {
    if (quote.customer_id) return `id:${quote.customer_id}`;
    return `name:${String(quote.customer_name || '').trim().toLowerCase()}`;
  }
}
