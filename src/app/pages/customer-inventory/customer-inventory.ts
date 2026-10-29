import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import { CustomerNamePipe } from '../../core/pipes/customer-name.pipe';

interface MaterialItem {
  id: number;
  material_code: string;
  material_name: string;
}

type ThicknessUnit = 'mm' | 'cm' | 'inch';
type StockStatus = 'OK' | 'LOW STOCK' | 'OUT OF STOCK';

interface CustomerItem {
  id: number;
  customer_code?: string;
  name?: string;
  company_name: string;
}

interface SheetStockItem {
  id: number;
  customer_id: number;
  customer_name?: string | null;
  customer_code?: string | null;
  material_id: number;
  material_name: string;
  material_code: string;
  item_names?: string | null;
  thickness: number;
  thickness_unit: ThicknessUnit;
  thickness_mm: number;
  sheet_length: number;
  sheet_width: number;
  length_mm: number;
  width_mm: number;
  sheet_size: string;
  current_quantity: number;
  quantity_on_hand: number;
  minimum_stock: number;
  min_stock_level: number;
  remarks?: string | null;
  status: StockStatus;
  is_low_stock: boolean;
  created_at?: string | null;
  created_by?: number | null;
  created_by_name?: string | null;
  createdByUser?: { id: number; full_name: string; username?: string | null } | null;
  added_at?: string | null;
  added_by?: number | null;
  added_by_name?: string | null;
}

interface LedgerEntry {
  id: number;
  transaction_type: 'IN' | 'OUT' | 'ADJUST';
  action: string;
  quantity: number;
  quantity_display?: string;
  balance_after: number;
  reference_type: string | null;
  remarks?: string | null;
  notes: string | null;
  created_at: string;
  created_by?: number | null;
  createdByUser?: { id?: number; full_name: string; username?: string | null } | null;
}

@Component({
  selector: 'app-customer-inventory',
  standalone: true,
  imports: [CommonModule, FormsModule, MatPaginatorModule, CustomerNamePipe],
  template: `
    <div class="space-y-6">
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 class="text-xl font-bold">Customer Inventory</h2>
          <p class="text-xs text-gray-500">Track customer-provided sheets by customer, material, thickness, and size. Stock reduces when a cutting operator starts a job with material provided by the customer.</p>
        </div>
        <button *ngIf="canManage()" (click)="openStockInModal()"
                class="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-bold text-xs text-white shadow-lg shadow-emerald-950/20 flex items-center gap-2 self-start sm:self-auto transition-all">
          <span>+</span> Add Stock (Stock IN)
        </button>
      </div>

      <div class="p-6 rounded-2xl bg-white border border-gray-200 shadow-sm space-y-4">
        <div class="grid grid-cols-1 md:grid-cols-5 gap-3">
          <input type="text"
                 [(ngModel)]="searchQuery"
                 (ngModelChange)="onFilterChange()"
                 class="w-full px-4 py-3 rounded-xl bg-white/80 border border-gray-200 text-sm outline-none focus:border-emerald-500"
                 placeholder="Search customer, material, thickness, size..." />

          <select [(ngModel)]="filterCustomerId" (ngModelChange)="onFilterChange()"
                  class="w-full px-4 py-3 rounded-xl bg-white border border-gray-200 text-sm outline-none focus:border-emerald-500">
            <option value="">All customers</option>
            <option *ngFor="let c of customers()" [value]="c.id">{{ (c.company_name || c.name) | customerName }}</option>
          </select>

          <select [(ngModel)]="filterMaterialId" (ngModelChange)="onFilterChange()"
                  class="w-full px-4 py-3 rounded-xl bg-white border border-gray-200 text-sm outline-none focus:border-emerald-500">
            <option value="">All materials</option>
            <option *ngFor="let m of materials()" [value]="m.id">{{ m.material_name }}</option>
          </select>

          <input type="number"
                 [(ngModel)]="filterThickness"
                 (ngModelChange)="onFilterChange()"
                 step="0.1"
                 min="0"
                 class="w-full px-4 py-3 rounded-xl bg-white border border-gray-200 text-sm outline-none focus:border-emerald-500"
                 placeholder="Filter thickness" />

          <label class="flex items-center gap-2 px-4 py-3 rounded-xl border border-gray-200 text-sm cursor-pointer">
            <input type="checkbox" [(ngModel)]="lowStockOnly" (ngModelChange)="onFilterChange()" />
            Low stock only
          </label>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
          <div>
            <label class="block text-[10px] text-gray-500 mb-1 font-semibold uppercase">From Date</label>
            <input type="date" [(ngModel)]="filterDateFrom" (ngModelChange)="onFilterChange()"
                   class="w-full px-4 py-2.5 rounded-xl bg-white border border-gray-200 text-sm outline-none focus:border-emerald-500 font-mono" />
          </div>
          <div>
            <label class="block text-[10px] text-gray-500 mb-1 font-semibold uppercase">To Date</label>
            <input type="date" [(ngModel)]="filterDateTo" (ngModelChange)="onFilterChange()"
                   class="w-full px-4 py-2.5 rounded-xl bg-white border border-gray-200 text-sm outline-none focus:border-emerald-500 font-mono" />
          </div>
        </div>

        <div class="overflow-x-auto">
          <table class="w-full text-left text-xs border-collapse">
            <thead>
              <tr class="text-gray-500 border-b border-gray-200">
                <th class="py-3 px-3">Customer</th>
                <th class="py-3 px-3">Material</th>
                <th class="py-3 px-3">Item Name</th>
                <th class="py-3 px-3">Thickness</th>
                <th class="py-3 px-3">Unit</th>
                <th class="py-3 px-3">Sheet Size</th>
                <th class="py-3 px-3">Current Qty</th>
                <th class="py-3 px-3">Min Stock</th>
                <th class="py-3 px-3">Status</th>
                <th class="py-3 px-3">Added On</th>
                <th class="py-3 px-3">Added By</th>
                <th class="py-3 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let s of stocks()" class="border-b border-gray-200 hover:bg-gray-50/50 transition-all">
                <td class="py-4 px-3">
                  <div class="font-semibold text-gray-900">{{ (s.customer_name || '—') | customerName }}</div>
                  <div class="text-[10px] text-gray-400 font-mono">{{ s.customer_code }}</div>
                </td>
                <td class="py-4 px-3">
                  <div class="font-semibold text-gray-900">{{ s.material_name }}</div>
                  <div class="text-[10px] text-gray-400 font-mono">{{ s.material_code }}</div>
                </td>
                <td class="py-4 px-3 text-gray-700">
                  <div class="text-xs truncate max-w-[150px]" [title]="s.item_names || 'N/A'">{{ s.item_names || 'N/A' }}</div>
                </td>
                <td class="py-4 px-3 font-mono">{{ formatThickness(s.thickness) }}</td>
                <td class="py-4 px-3 font-mono uppercase">{{ s.thickness_unit }}</td>
                <td class="py-4 px-3 font-mono">{{ s.sheet_size }}</td>
                <td class="py-4 px-3 font-bold text-gray-900">{{ s.current_quantity }}</td>
                <td class="py-4 px-3 text-gray-600">{{ s.minimum_stock }}</td>
                <td class="py-4 px-3">
                  <span class="px-2 py-1 rounded-full font-semibold"
                        [class.bg-emerald-100]="s.status === 'OK'"
                        [class.text-emerald-700]="s.status === 'OK'"
                        [class.bg-amber-100]="s.status === 'LOW STOCK'"
                        [class.text-amber-700]="s.status === 'LOW STOCK'"
                        [class.bg-rose-100]="s.status === 'OUT OF STOCK'"
                        [class.text-rose-700]="s.status === 'OUT OF STOCK'">
                    {{ s.status }}
                  </span>
                </td>
                <td class="py-4 px-3 text-gray-700 whitespace-nowrap">
                  <div class="font-medium">{{ (s.added_at || s.created_at) | date:'dd MMM yyyy' }}</div>
                  <div class="text-[10px] text-gray-400 font-mono">{{ (s.added_at || s.created_at) | date:'h:mm a' }}</div>
                </td>
                <td class="py-4 px-3 text-gray-700">
                  {{ addedByName(s) }}
                </td>
                <td class="py-4 px-3 text-right space-x-2 whitespace-nowrap">
                  <button *ngIf="canManage()" (click)="openQuickAddModal(s)"
                          class="px-3 py-1.5 bg-emerald-500/10 hover:bg-emerald-500 text-emerald-600 hover:text-white rounded-lg font-semibold transition-all">
                    + Add
                  </button>
                  <button *ngIf="canManage()" (click)="openAdjustModal(s)"
                          class="px-3 py-1.5 bg-amber-500/10 hover:bg-amber-500 text-amber-600 hover:text-white rounded-lg font-semibold transition-all">
                    Adjust
                  </button>
                  <button (click)="openLedgerModal(s)"
                          class="px-3 py-1.5 bg-sky-500/10 hover:bg-sky-500 text-sky-600 hover:text-white rounded-lg font-semibold transition-all">
                    History
                  </button>
                </td>
              </tr>
              <tr *ngIf="!loading() && !stocks().length">
                <td colspan="12" class="text-center py-8 text-gray-500">
                  No customer stock found. Add stock using Stock IN.
                </td>
              </tr>
              <tr *ngIf="loading()">
                <td colspan="12" class="text-center py-8 text-gray-500">Loading inventory...</td>
              </tr>
            </tbody>
          </table>
        </div>

        <mat-paginator
          *ngIf="total() > 0"
          class="bg-gray-50/50 border-t border-gray-200 -mx-6 -mb-6 mt-2"
          [length]="total()"
          [pageIndex]="pageIndex()"
          [pageSize]="pageSize()"
          [pageSizeOptions]="pageSizeOptions"
          (page)="onPageChange($event)"
          showFirstLastButtons
        />
      </div>

      <!-- Stock IN Modal -->
      <div *ngIf="showStockInModal()" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
        <div class="w-full max-w-lg p-6 rounded-2xl bg-white border border-gray-200 shadow-sm space-y-4 max-h-[90vh] overflow-y-auto">
          <h3 class="font-bold text-lg border-b border-gray-200 pb-3">Add Stock (Stock IN)</h3>
          <form (ngSubmit)="submitStockIn()" class="space-y-4 text-xs">
            <div>
              <label class="block text-gray-500 mb-1">Customer <span class="text-rose-500">*</span></label>
              <select [(ngModel)]="stockInCustomerId" name="stockInCustomerId" required
                      class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none focus:border-emerald-500">
                <option [ngValue]="null">Select customer</option>
                <option *ngFor="let c of customers()" [ngValue]="c.id">{{ (c.company_name || c.name) | customerName }}</option>
              </select>
            </div>
            <div>
              <label class="block text-gray-500 mb-1">Material <span class="text-rose-500">*</span></label>
              <select [(ngModel)]="stockInMaterialId" name="stockInMaterialId" required
                      class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none focus:border-emerald-500">
                <option [ngValue]="null">Select material</option>
                <option *ngFor="let m of materials()" [ngValue]="m.id">{{ m.material_name }}</option>
              </select>
            </div>

            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="block text-gray-500 mb-1">Thickness <span class="text-rose-500">*</span></label>
                <input type="number" [(ngModel)]="stockInThickness" name="stockInThickness" required min="0.01" step="0.01"
                       class="w-full p-2.5 rounded-lg border border-gray-200 outline-none focus:border-emerald-500" />
              </div>
              <div>
                <label class="block text-gray-500 mb-1">Thickness Unit <span class="text-rose-500">*</span></label>
                <select [(ngModel)]="stockInThicknessUnit" name="stockInThicknessUnit" required
                        class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none focus:border-emerald-500">
                  <option *ngFor="let unit of thicknessUnits" [ngValue]="unit">{{ unit }}</option>
                </select>
              </div>
            </div>

            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="block text-gray-500 mb-1">Sheet Length <span class="text-rose-500">*</span></label>
                <input type="number" [(ngModel)]="stockInLength" name="stockInLength" required min="1" step="1"
                       class="w-full p-2.5 rounded-lg border border-gray-200 outline-none focus:border-emerald-500" />
              </div>
              <div>
                <label class="block text-gray-500 mb-1">Sheet Width <span class="text-rose-500">*</span></label>
                <input type="number" [(ngModel)]="stockInWidth" name="stockInWidth" required min="1" step="1"
                       class="w-full p-2.5 rounded-lg border border-gray-200 outline-none focus:border-emerald-500" />
              </div>
            </div>

            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="block text-gray-500 mb-1">Quantity to Add <span class="text-rose-500">*</span></label>
                <input type="number" [(ngModel)]="stockInQuantity" name="stockInQuantity" required min="1" step="1"
                       class="w-full p-2.5 rounded-lg border border-gray-200 outline-none focus:border-emerald-500" />
                <p class="text-[10px] text-gray-400 mt-1">Added on top of existing stock for the same sheet</p>
              </div>
              <div>
                <label class="block text-gray-500 mb-1">Minimum Stock <span class="text-rose-500">*</span></label>
                <input type="number" [(ngModel)]="stockInMinLevel" name="stockInMinLevel" required min="0" step="1"
                       class="w-full p-2.5 rounded-lg border border-gray-200 outline-none focus:border-emerald-500" />
              </div>
            </div>

            <div>
              <label class="block text-gray-500 mb-1">Remarks</label>
              <input type="text" [(ngModel)]="stockInRemarks" name="stockInRemarks" placeholder="Purchase ref, vendor..."
                     class="w-full p-2.5 rounded-lg border border-gray-200 outline-none focus:border-emerald-500" />
            </div>

            <div class="flex justify-end gap-3 pt-3 border-t border-gray-200">
              <button type="button" (click)="closeStockInModal()" class="px-4 py-2 border border-gray-200 rounded-lg hover:bg-gray-50 font-semibold">Cancel</button>
              <button type="submit" class="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 rounded-lg font-bold text-white">Save</button>
            </div>
          </form>
        </div>
      </div>

      <!-- Quick Add Modal (existing row) -->
      <div *ngIf="showQuickAddModal()" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
        <div class="w-full max-w-md p-6 rounded-2xl bg-white border border-gray-200 shadow-sm space-y-4">
          <h3 class="font-bold text-lg border-b border-gray-200 pb-3">Add Stock</h3>
          <p *ngIf="selectedStock()" class="text-xs text-gray-500">
            {{ (selectedStock()?.customer_name || '') | customerName }} · {{ selectedStock()?.material_name }} · {{ formatThickness(selectedStock()?.thickness) }} {{ selectedStock()?.thickness_unit }} · {{ selectedStock()?.sheet_size }}
            <span class="block mt-1">Current qty: <strong>{{ selectedStock()?.current_quantity ?? selectedStock()?.quantity_on_hand }}</strong></span>
          </p>
          <form (ngSubmit)="submitQuickAdd()" class="space-y-4 text-xs">
            <div>
              <label class="block text-gray-500 mb-1">Quantity to Add <span class="text-rose-500">*</span></label>
              <input type="number" [(ngModel)]="quickAddQuantity" name="quickAddQuantity" required min="1" step="1"
                     class="w-full p-2.5 rounded-lg border border-gray-200 outline-none focus:border-emerald-500"
                     placeholder="e.g. 10" />
              <p *ngIf="selectedStock() && quickAddQuantity" class="text-[10px] text-emerald-600 mt-1">
                New total will be {{ (selectedStock()?.current_quantity ?? selectedStock()?.quantity_on_hand ?? 0) + (quickAddQuantity || 0) }}
              </p>
            </div>
            <div>
              <label class="block text-gray-500 mb-1">Remarks</label>
              <input type="text" [(ngModel)]="quickAddRemarks" name="quickAddRemarks" placeholder="Purchase, vendor..."
                     class="w-full p-2.5 rounded-lg border border-gray-200 outline-none focus:border-emerald-500" />
            </div>
            <div class="flex justify-end gap-3 pt-3 border-t border-gray-200">
              <button type="button" (click)="closeQuickAddModal()" class="px-4 py-2 border border-gray-200 rounded-lg hover:bg-gray-50 font-semibold">Cancel</button>
              <button type="submit" class="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 rounded-lg font-bold text-white">Add Stock</button>
            </div>
          </form>
        </div>
      </div>

      <!-- Adjust Modal -->
      <div *ngIf="showAdjustModal()" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
        <div class="w-full max-w-md p-6 rounded-2xl bg-white border border-gray-200 shadow-sm space-y-4">
          <h3 class="font-bold text-lg border-b border-gray-200 pb-3">Adjust Stock</h3>
          <p *ngIf="selectedStock()" class="text-xs text-gray-500">
            {{ (selectedStock()?.customer_name || '') | customerName }} · {{ selectedStock()?.material_name }} · {{ formatThickness(selectedStock()?.thickness) }} {{ selectedStock()?.thickness_unit }} · {{ selectedStock()?.sheet_size }}
          </p>
          <form (ngSubmit)="submitAdjust()" class="space-y-4 text-xs">
            <div>
              <label class="block text-gray-500 mb-1">Current Quantity <span class="text-rose-500">*</span></label>
              <input type="number" [(ngModel)]="adjustQuantity" name="adjustQuantity" required min="0" step="1"
                     class="w-full p-2.5 rounded-lg border border-gray-200 outline-none focus:border-emerald-500" />
            </div>
            <div>
              <label class="block text-gray-500 mb-1">Minimum Stock</label>
              <input type="number" [(ngModel)]="adjustMinLevel" name="adjustMinLevel" min="0" step="1"
                     class="w-full p-2.5 rounded-lg border border-gray-200 outline-none focus:border-emerald-500" />
            </div>
            <div>
              <label class="block text-gray-500 mb-1">
                Reason for adjustment <span class="text-rose-500">*</span>
              </label>
              <textarea [(ngModel)]="adjustRemarks" name="adjustRemarks" required rows="3"
                        placeholder="Explain why stock is being adjusted (damage, recount, wastage, etc.)"
                        class="w-full p-2.5 rounded-lg border border-gray-200 outline-none focus:border-amber-500 resize-none"></textarea>
              <p class="text-[10px] text-gray-400 mt-1">Required. This reason will appear in Stock History.</p>
            </div>
            <div class="flex justify-end gap-3 pt-3 border-t border-gray-200">
              <button type="button" (click)="closeAdjustModal()" class="px-4 py-2 border border-gray-200 rounded-lg hover:bg-gray-50 font-semibold">Cancel</button>
              <button type="submit" class="px-5 py-2 bg-amber-500 hover:bg-amber-400 rounded-lg font-bold text-white">Save</button>
            </div>
          </form>
        </div>
      </div>

      <!-- Ledger Modal -->
      <div *ngIf="showLedgerModal()" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
        <div class="w-full max-w-2xl p-6 rounded-2xl bg-white border border-gray-200 shadow-sm space-y-4 max-h-[90vh] overflow-y-auto">
          <div class="flex items-center justify-between border-b border-gray-200 pb-3">
            <div>
              <h3 class="font-bold text-lg">Stock History</h3>
              <p *ngIf="selectedStock()" class="text-xs text-gray-500">
                {{ (selectedStock()?.customer_name || '') | customerName }} · {{ selectedStock()?.material_name }} · {{ formatThickness(selectedStock()?.thickness) }} {{ selectedStock()?.thickness_unit }} · {{ selectedStock()?.sheet_size }}
              </p>
            </div>
            <button type="button" (click)="closeLedgerModal()" class="text-gray-400 hover:text-gray-700 text-xl">×</button>
          </div>

          <div *ngIf="ledgerLoading()" class="text-center py-6 text-gray-500 text-xs">Loading history...</div>

          <table *ngIf="!ledgerLoading()" class="w-full text-left text-xs border-collapse">
            <thead>
              <tr class="text-gray-500 border-b border-gray-200">
                <th class="py-2 px-2">Date</th>
                <th class="py-2 px-2">User</th>
                <th class="py-2 px-2">Action</th>
                <th class="py-2 px-2">Quantity</th>
                <th class="py-2 px-2">Remarks</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let row of ledger()" class="border-b border-gray-100">
                <td class="py-2 px-2 text-gray-600 whitespace-nowrap">
                  <div>{{ row.created_at | date:'dd MMM yyyy' }}</div>
                  <div class="text-[10px] text-gray-400 font-mono">{{ row.created_at | date:'h:mm a' }}</div>
                </td>
                <td class="py-2 px-2 text-gray-700">{{ row.createdByUser?.full_name || row.createdByUser?.username || '—' }}</td>
                <td class="py-2 px-2">
                  <span class="font-semibold"
                        [class.text-emerald-600]="row.transaction_type === 'IN'"
                        [class.text-rose-600]="row.transaction_type === 'OUT'"
                        [class.text-amber-600]="row.transaction_type === 'ADJUST'">
                    {{ row.action || row.transaction_type }}
                  </span>
                </td>
                <td class="py-2 px-2 font-mono"
                    [class.text-emerald-600]="row.quantity > 0"
                    [class.text-rose-600]="row.quantity < 0">
                  {{ row.quantity_display || ((row.quantity > 0 ? '+' : '') + row.quantity) }}
                </td>
                <td class="py-2 px-2 text-gray-600">{{ row.remarks || row.notes || '—' }}</td>
              </tr>
              <tr *ngIf="!ledger().length">
                <td colspan="5" class="text-center py-6 text-gray-500">No transactions yet.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `,
})
export class CustomerInventoryComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly notification = inject(NotificationService);

  readonly pageSizeOptions = [10, 25, 50];
  readonly thicknessUnits: ThicknessUnit[] = ['mm', 'cm', 'inch'];

  materials = signal<MaterialItem[]>([]);
  customers = signal<CustomerItem[]>([]);
  stocks = signal<SheetStockItem[]>([]);
  ledger = signal<LedgerEntry[]>([]);
  selectedStock = signal<SheetStockItem | null>(null);

  loading = signal(false);
  ledgerLoading = signal(false);
  total = signal(0);
  pageIndex = signal(0);
  pageSize = signal(25);

  searchQuery = '';
  filterCustomerId = '';
  filterMaterialId = '';
  filterThickness: number | null = null;
  lowStockOnly = false;
  filterDateFrom = '';
  filterDateTo = '';

  showStockInModal = signal(false);
  showQuickAddModal = signal(false);
  showAdjustModal = signal(false);
  showLedgerModal = signal(false);

  stockInCustomerId: number | null = null;
  stockInMaterialId: number | null = null;
  stockInThickness: number | null = 1.5;
  stockInThicknessUnit: ThicknessUnit = 'mm';
  stockInLength: number | null = 2000;
  stockInWidth: number | null = 1000;
  stockInQuantity: number | null = null;
  stockInMinLevel = 5;
  stockInRemarks = '';

  quickAddQuantity: number | null = null;
  quickAddRemarks = '';

  adjustQuantity: number | null = null;
  adjustMinLevel = 0;
  adjustRemarks = '';

  canManage(): boolean {
    return this.auth.hasPermission('customer_inventory.manage');
  }

  formatThickness(value: number | null | undefined): string {
    if (value == null || Number.isNaN(Number(value))) return '—';
    const num = Number(value);
    return Number.isInteger(num) ? String(num) : String(Number(num.toFixed(4)));
  }

  addedByName(stock: SheetStockItem): string {
    return stock.added_by_name
      || stock.created_by_name
      || stock.createdByUser?.full_name
      || stock.createdByUser?.username
      || '—';
  }

  ngOnInit(): void {
    this.loadCustomers();
    this.loadMaterials();
    this.loadStocks();
  }

  onFilterChange(): void {
    this.pageIndex.set(0);
    this.loadStocks();
  }

  onPageChange(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
    this.loadStocks();
  }

  loadCustomers(): void {
    this.api.get<{ customers: CustomerItem[] }>('customers', { page: 1, limit: 50000 }).subscribe({
      next: (res) => this.customers.set(res.customers ?? []),
      error: () => this.notification.error('Failed to load customers.'),
    });
  }

  loadMaterials(): void {
    this.api.get<{ materials: MaterialItem[] }>('materials', { limit: 200 }).subscribe({
      next: (res) => this.materials.set(res.materials ?? []),
      error: () => this.notification.error('Failed to load materials.'),
    });
  }

  loadStocks(): void {
    this.loading.set(true);
    const params: Record<string, string | number | boolean> = {
      page: this.pageIndex() + 1,
      limit: this.pageSize(),
    };
    if (this.searchQuery.trim()) params['search'] = this.searchQuery.trim();
    if (this.filterCustomerId) params['customer_id'] = this.filterCustomerId;
    if (this.filterMaterialId) params['material_id'] = this.filterMaterialId;
    if (this.filterThickness != null && this.filterThickness > 0) params['thickness'] = this.filterThickness;
    if (this.lowStockOnly) params['low_stock_only'] = true;
    if (this.filterDateFrom) params['date_from'] = this.filterDateFrom;
    if (this.filterDateTo) params['date_to'] = this.filterDateTo;

    this.api.get<{ stocks: SheetStockItem[]; total: number; page: number; limit: number }>('customer-inventory', params).subscribe({
      next: (res) => {
        this.stocks.set(res.stocks ?? []);
        this.total.set(res.total ?? 0);
        this.pageIndex.set(Math.max(0, (res.page ?? 1) - 1));
        this.pageSize.set(res.limit ?? 25);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.notification.error('Failed to load customer inventory.');
      },
    });
  }

  openStockInModal(): void {
    this.stockInCustomerId = this.customers()[0]?.id ?? null;
    this.stockInMaterialId = this.materials()[0]?.id ?? null;
    this.stockInThickness = 1.5;
    this.stockInThicknessUnit = 'mm';
    this.stockInLength = 2000;
    this.stockInWidth = 1000;
    this.stockInQuantity = null;
    this.stockInMinLevel = 5;
    this.stockInRemarks = '';
    this.showStockInModal.set(true);
  }

  closeStockInModal(): void {
    this.showStockInModal.set(false);
  }

  submitStockIn(): void {
    if (!this.stockInCustomerId) {
      this.notification.error('Customer is required.');
      return;
    }
    if (!this.stockInMaterialId) {
      this.notification.error('Material is required.');
      return;
    }
    if (this.stockInThickness == null || this.stockInThickness <= 0) {
      this.notification.error('Thickness must be greater than zero.');
      return;
    }
    if (!this.stockInThicknessUnit) {
      this.notification.error('Thickness unit is required.');
      return;
    }
    if (this.stockInLength == null || this.stockInLength <= 0) {
      this.notification.error('Sheet length must be greater than zero.');
      return;
    }
    if (this.stockInWidth == null || this.stockInWidth <= 0) {
      this.notification.error('Sheet width must be greater than zero.');
      return;
    }
    if (this.stockInQuantity == null || this.stockInQuantity < 0) {
      this.notification.error('Current quantity cannot be negative.');
      return;
    }
    if (this.stockInQuantity === 0) {
      this.notification.error('Current quantity must be greater than zero.');
      return;
    }
    if (this.stockInMinLevel == null || this.stockInMinLevel < 0) {
      this.notification.error('Minimum stock cannot be negative.');
      return;
    }

    this.api.post<{ stock: SheetStockItem }>('customer-inventory/stock-in', {
      customer_id: this.stockInCustomerId,
      material_id: this.stockInMaterialId,
      thickness: this.stockInThickness,
      thickness_unit: this.stockInThicknessUnit,
      sheet_length: this.stockInLength,
      sheet_width: this.stockInWidth,
      current_quantity: this.stockInQuantity,
      minimum_stock: this.stockInMinLevel ?? 0,
      remarks: this.stockInRemarks?.trim() || undefined,
    }).subscribe({
      next: () => {
        this.notification.success('Stock added successfully.');
        this.closeStockInModal();
        this.loadStocks();
      },
      error: (err) => this.notification.error(err.error?.error || 'Failed to add stock.'),
    });
  }

  openQuickAddModal(stock: SheetStockItem): void {
    this.selectedStock.set(stock);
    this.quickAddQuantity = null;
    this.quickAddRemarks = '';
    this.showQuickAddModal.set(true);
  }

  closeQuickAddModal(): void {
    this.showQuickAddModal.set(false);
  }

  submitQuickAdd(): void {
    const stock = this.selectedStock();
    if (!stock) return;

    if (this.quickAddQuantity == null || this.quickAddQuantity <= 0) {
      this.notification.error('Enter how many sheets to add.');
      return;
    }

    this.api.post<{ stock: SheetStockItem }>('customer-inventory/stock-in', {
      customer_id: stock.customer_id,
      material_id: stock.material_id,
      thickness: stock.thickness,
      thickness_unit: stock.thickness_unit || 'mm',
      sheet_length: stock.sheet_length ?? stock.length_mm,
      sheet_width: stock.sheet_width ?? stock.width_mm,
      current_quantity: this.quickAddQuantity,
      minimum_stock: stock.minimum_stock ?? stock.min_stock_level,
      remarks: this.quickAddRemarks?.trim() || undefined,
    }).subscribe({
      next: () => {
        this.notification.success(`Added ${this.quickAddQuantity} sheets. New total: ${(stock.current_quantity ?? stock.quantity_on_hand) + (this.quickAddQuantity || 0)}`);
        this.closeQuickAddModal();
        this.loadStocks();
      },
      error: (err) => this.notification.error(err.error?.error || 'Failed to add stock.'),
    });
  }

  openAdjustModal(stock: SheetStockItem): void {
    this.selectedStock.set(stock);
    this.adjustQuantity = stock.current_quantity ?? stock.quantity_on_hand;
    this.adjustMinLevel = stock.minimum_stock ?? stock.min_stock_level;
    this.adjustRemarks = '';
    this.showAdjustModal.set(true);
  }

  closeAdjustModal(): void {
    this.showAdjustModal.set(false);
  }

  submitAdjust(): void {
    const stock = this.selectedStock();
    if (!stock || this.adjustQuantity == null) return;

    if (this.adjustQuantity < 0) {
      this.notification.error('Current quantity cannot be negative.');
      return;
    }
    if (this.adjustMinLevel != null && this.adjustMinLevel < 0) {
      this.notification.error('Minimum stock cannot be negative.');
      return;
    }

    const reason = this.adjustRemarks?.trim() || '';
    const originalQty = stock.current_quantity ?? stock.quantity_on_hand;
    const quantityChanged = Number(this.adjustQuantity) !== Number(originalQty);

    if (quantityChanged && !reason) {
      this.notification.error('Please enter a reason for adjusting the stock quantity.');
      return;
    }

    this.api.put<{ stock: SheetStockItem }>(`customer-inventory/${stock.id}/adjust`, {
      current_quantity: this.adjustQuantity,
      minimum_stock: this.adjustMinLevel,
      remarks: reason || undefined,
    }).subscribe({
      next: () => {
        this.notification.success('Stock updated.');
        this.closeAdjustModal();
        this.loadStocks();
      },
      error: (err) => this.notification.error(err.error?.error || 'Failed to adjust stock.'),
    });
  }

  openLedgerModal(stock: SheetStockItem): void {
    this.selectedStock.set(stock);
    this.ledger.set([]);
    this.showLedgerModal.set(true);
    this.ledgerLoading.set(true);

    this.api.get<{ ledger: LedgerEntry[] }>(`customer-inventory/${stock.id}/ledger`, { limit: 50 }).subscribe({
      next: (res) => {
        this.ledger.set(res.ledger ?? []);
        this.ledgerLoading.set(false);
      },
      error: () => {
        this.ledgerLoading.set(false);
        this.notification.error('Failed to load stock history.');
      },
    });
  }

  closeLedgerModal(): void {
    this.showLedgerModal.set(false);
  }
}
