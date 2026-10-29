import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import { DialogService } from '../../core/services/dialog.service';

@Component({
  selector: 'app-vendor-item-prices',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="space-y-6 font-sans">
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 class="text-xl font-bold">Vendor Item Prices</h2>
          <p class="text-xs text-gray-500">
            Set each vendor's rate for shared items (e.g. Vendor A MS @ ₹50, Vendor B MS @ ₹40).
          </p>
        </div>
        <button *ngIf="canCreate()" (click)="openCreateModal()"
                class="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-bold text-xs text-white shadow-lg shadow-emerald-950/20 flex items-center gap-2 self-start sm:self-auto transition-all">
          <span>➕</span> Add Price
        </button>
      </div>

      <div class="p-6 rounded-2xl bg-white border border-gray-200 shadow-sm space-y-4">
        <div class="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div class="md:col-span-2">
            <input type="text" [(ngModel)]="searchQuery" (ngModelChange)="loadPrices()"
                   class="w-full px-4 py-3 rounded-xl bg-white/80 border border-gray-200 text-sm outline-none focus:border-emerald-500"
                   placeholder="Search vendor or item...">
          </div>
          <div>
            <select [(ngModel)]="vendorFilter" (ngModelChange)="loadPrices()"
                    class="w-full px-4 py-3.5 rounded-xl bg-white/80 border border-gray-200 text-sm outline-none focus:border-emerald-500 text-gray-900">
              <option value="">All Vendors</option>
              <option *ngFor="let v of vendorsList()" [value]="v.id">{{ v.vendor_name }}</option>
            </select>
          </div>
          <div>
            <select [(ngModel)]="itemFilter" (ngModelChange)="onItemFilterChange()"
                    class="w-full px-4 py-3.5 rounded-xl bg-white/80 border border-gray-200 text-sm outline-none focus:border-emerald-500 text-gray-900">
              <option value="">All Items</option>
              <option *ngFor="let i of itemsList()" [value]="i.id">{{ i.short_code }} — {{ i.item_name }}</option>
            </select>
          </div>
        </div>

        <div *ngIf="comparePrices().length" class="p-4 rounded-xl border border-emerald-200 bg-emerald-50/60 space-y-2">
          <h4 class="text-xs font-bold text-emerald-800 uppercase tracking-wider">Price compare</h4>
          <p class="text-[11px] text-emerald-700">{{ compareItemLabel() }}</p>
          <div class="flex flex-wrap gap-2">
            <span *ngFor="let row of comparePrices()"
                  class="px-3 py-1.5 rounded-lg bg-white border border-emerald-200 text-xs font-semibold text-gray-800">
              {{ row.vendor_name }} — ₹{{ row.price | number:'1.2-2' }}
            </span>
          </div>
        </div>

        <div class="overflow-x-auto">
          <table class="w-full text-left text-xs border-collapse">
            <thead>
              <tr class="text-gray-500 border-b border-gray-200">
                <th class="py-3 px-3">Vendor</th>
                <th class="py-3 px-3">Item</th>
                <th class="py-3 px-3">Unit</th>
                <th class="py-3 px-3">Price (₹)</th>
                <th class="py-3 px-3">Status</th>
                <th class="py-3 px-3">Remarks</th>
                <th class="py-3 px-3 text-right" *ngIf="canManage()">Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let row of prices()" class="border-b border-gray-200 hover:bg-gray-50/50 transition-all">
                <td class="py-4 px-3">
                  <div class="font-semibold text-gray-900">{{ row.vendor?.vendor_name }}</div>
                  <div class="text-[10px] text-gray-500 font-mono">{{ row.vendor?.vendor_code }}</div>
                </td>
                <td class="py-4 px-3">
                  <div class="font-semibold text-gray-900">{{ row.item?.item_name }}</div>
                  <div class="text-[10px] text-gray-500 font-mono">{{ row.item?.short_code || row.item?.item_code }}</div>
                </td>
                <td class="py-4 px-3 text-gray-700">
                  {{ row.item?.unit?.short_name || row.item?.unit?.unit_name || '—' }}
                </td>
                <td class="py-4 px-3 font-mono font-bold text-emerald-600">₹{{ row.price | number:'1.2-2' }}</td>
                <td class="py-4 px-3">
                  <span class="px-2 py-0.5 rounded-lg text-[9px] font-bold uppercase"
                        [ngClass]="row.status === 'Active'
                          ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20'
                          : 'bg-slate-500/10 text-gray-500 border border-slate-500/20'">
                    {{ row.status }}
                  </span>
                </td>
                <td class="py-4 px-3 text-gray-500 max-w-[180px] truncate">{{ row.remarks || '—' }}</td>
                <td class="py-4 px-3 text-right space-x-2" *ngIf="canManage()">
                  <button *ngIf="canEdit()" (click)="openEditModal(row)"
                          class="px-3 py-1.5 bg-amber-500/10 hover:bg-amber-500 text-amber-500 hover:text-white rounded-lg font-semibold transition-all">
                    Edit
                  </button>
                  <button *ngIf="canDelete()" (click)="onDelete(row.id)"
                          class="px-3 py-1.5 bg-rose-500/10 hover:bg-rose-500 text-rose-500 hover:text-white rounded-lg font-semibold transition-all">
                    Delete
                  </button>
                </td>
              </tr>
              <tr *ngIf="!prices().length">
                <td [attr.colspan]="canManage() ? 7 : 6" class="text-center py-6 text-gray-500">
                  No vendor item prices yet. Add rates so purchase orders can load vendor catalogs.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div *ngIf="showModal()" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
        <div class="w-full max-w-md p-6 rounded-2xl bg-white border border-gray-200 shadow-sm space-y-4">
          <h3 class="font-bold text-lg border-b border-gray-200 pb-3">
            {{ isEditMode() ? 'Edit Vendor Price' : 'Add Vendor Price' }}
          </h3>

          <form (ngSubmit)="onSubmit()" class="space-y-4 text-xs">
            <div>
              <label class="block text-gray-500 mb-1">Vendor</label>
              <select [(ngModel)]="vendorId" name="vendorId" required
                      class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none text-gray-900 focus:border-emerald-500">
                <option value="">Select Vendor</option>
                <option *ngFor="let v of vendorsList()" [value]="v.id">{{ v.vendor_name }} ({{ v.vendor_code }})</option>
              </select>
            </div>
            <div>
              <label class="block text-gray-500 mb-1">Item</label>
              <select [(ngModel)]="itemId" name="itemId" required
                      class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none text-gray-900 focus:border-emerald-500">
                <option value="">Select Item</option>
                <option *ngFor="let i of itemsList()" [value]="i.id">{{ i.short_code }} — {{ i.item_name }}</option>
              </select>
            </div>
            <div>
              <label class="block text-gray-500 mb-1">Price (₹)</label>
              <input type="number" step="0.01" min="0" [(ngModel)]="price" name="price" required
                     class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none text-gray-900 font-mono focus:border-emerald-500">
            </div>
            <div>
              <label class="block text-gray-500 mb-1">Status</label>
              <select [(ngModel)]="status" name="status"
                      class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none text-gray-900 focus:border-emerald-500">
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
            <div>
              <label class="block text-gray-500 mb-1">Remarks</label>
              <textarea [(ngModel)]="remarks" name="remarks" rows="2"
                        class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none text-gray-900 focus:border-emerald-500"></textarea>
            </div>
            <div class="flex justify-end gap-3 pt-3 border-t border-gray-200">
              <button type="button" (click)="closeModal()"
                      class="px-4 py-2 border border-gray-200 rounded-lg hover:bg-gray-50 font-semibold">Cancel</button>
              <button type="submit"
                      class="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 rounded-lg font-bold text-white">Save</button>
            </div>
          </form>
        </div>
      </div>
    </div>
  `
})
export class VendorItemPricesComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly notification = inject(NotificationService);
  private readonly dialogs = inject(DialogService);

  canCreate(): boolean {
    return this.auth.hasPermission('vendor_item_prices.create');
  }

  canEdit(): boolean {
    return this.auth.hasPermission('vendor_item_prices.edit');
  }

  canDelete(): boolean {
    return this.auth.hasPermission('vendor_item_prices.delete');
  }

  canManage(): boolean {
    return this.canEdit() || this.canDelete();
  }

  prices = signal<any[]>([]);
  vendorsList = signal<any[]>([]);
  itemsList = signal<any[]>([]);
  comparePrices = signal<any[]>([]);
  compareItemLabel = signal('');

  searchQuery = '';
  vendorFilter = '';
  itemFilter = '';

  showModal = signal(false);
  isEditMode = signal(false);
  selectedId: number | null = null;

  vendorId = '';
  itemId = '';
  price: number | null = null;
  status: 'Active' | 'Inactive' = 'Active';
  remarks = '';

  ngOnInit() {
    this.loadVendors();
    this.loadItems();
    this.loadPrices();
  }

  loadVendors() {
    this.api.get<any>('vendors', { limit: 200, status: 'Active' }).subscribe({
      next: (res) => this.vendorsList.set(res.vendors || []),
      error: () => this.notification.error('Failed to load vendors.'),
    });
  }

  loadItems() {
    this.api.get<any>('items', { limit: 500 }).subscribe({
      next: (res) => this.itemsList.set(res.items || []),
      error: () => this.notification.error('Failed to load items.'),
    });
  }

  loadPrices() {
    const params: any = { limit: 200 };
    if (this.searchQuery) params.search = this.searchQuery;
    if (this.vendorFilter) params.vendor_id = this.vendorFilter;
    if (this.itemFilter) params.item_id = this.itemFilter;

    this.api.get<any>('vendor-item-prices', params).subscribe({
      next: (res) => this.prices.set(res.prices || []),
      error: () => this.notification.error('Failed to load vendor item prices.'),
    });
  }

  onItemFilterChange() {
    this.loadPrices();
    this.loadCompare();
  }

  loadCompare() {
    if (!this.itemFilter) {
      this.comparePrices.set([]);
      this.compareItemLabel.set('');
      return;
    }

    this.api.get<any>(`vendor-item-prices/by-item/${this.itemFilter}`).subscribe({
      next: (res) => {
        this.compareItemLabel.set(
          res.item ? `${res.item.item_name} (${res.item.short_code || res.item.item_code})` : ''
        );
        this.comparePrices.set(res.prices || []);
      },
      error: () => {
        this.comparePrices.set([]);
        this.compareItemLabel.set('');
      },
    });
  }

  openCreateModal() {
    this.isEditMode.set(false);
    this.selectedId = null;
    this.vendorId = this.vendorFilter || '';
    this.itemId = this.itemFilter || '';
    this.price = null;
    this.status = 'Active';
    this.remarks = '';
    this.showModal.set(true);
  }

  openEditModal(row: any) {
    this.isEditMode.set(true);
    this.selectedId = row.id;
    this.vendorId = String(row.vendor_id);
    this.itemId = String(row.item_id);
    this.price = parseFloat(row.price);
    this.status = row.status === 'Inactive' ? 'Inactive' : 'Active';
    this.remarks = row.remarks || '';
    this.showModal.set(true);
  }

  closeModal() {
    this.showModal.set(false);
  }

  onSubmit() {
    if (!this.vendorId || !this.itemId || this.price === null || this.price === undefined) {
      this.notification.error('Vendor, Item, and Price are required.');
      return;
    }
    if (Number(this.price) < 0) {
      this.notification.error('Price cannot be negative.');
      return;
    }

    const payload = {
      vendor_id: this.vendorId,
      item_id: this.itemId,
      price: Number(this.price),
      status: this.status,
      remarks: this.remarks || null,
    };

    const req = this.isEditMode() && this.selectedId
      ? this.api.put(`vendor-item-prices/${this.selectedId}`, payload)
      : this.api.post('vendor-item-prices', payload);

    req.subscribe({
      next: () => {
        this.notification.success('Vendor item price saved.');
        this.closeModal();
        this.loadPrices();
        this.loadCompare();
      },
      error: (err) => this.notification.error(err.error?.error || 'Failed to save price.'),
    });
  }

  onDelete(id: number) {
    this.dialogs.confirm({
      title: 'Delete price?',
      message: 'Delete this vendor item price? This cannot be undone.',
      confirmText: 'Delete',
      tone: 'danger',
      icon: 'delete',
    }).subscribe((ok) => {
      if (!ok) return;
      this.api.delete(`vendor-item-prices/${id}`).subscribe({
        next: () => {
          this.notification.success('Price deleted.');
          this.loadPrices();
          this.loadCompare();
        },
        error: (err) => this.notification.error(err.error?.error || 'Failed to delete price.'),
      });
    });
  }
}
