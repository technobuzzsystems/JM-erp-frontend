import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import { DialogService } from '../../core/services/dialog.service';

@Component({
  selector: 'app-items',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="space-y-6 font-sans">
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 class="text-xl font-bold">Item Master</h2>
          <p class="text-xs text-gray-500">Register shared items with unit and GST. Link a material so PO receive can update sheet inventory.</p>
        </div>
        <button *ngIf="canCreate()" (click)="openCreateModal()"
                class="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-bold text-xs text-white shadow-lg shadow-emerald-950/20 flex items-center gap-2 self-start sm:self-auto transition-all">
          <span>➕</span> Register Item
        </button>
      </div>

      <div class="p-6 rounded-2xl bg-white border border-gray-200 shadow-sm rounded-2xl shadow-sm space-y-4">
        <div class="flex flex-col md:flex-row gap-4">
          <div class="flex-1 max-w-md">
            <input type="text" [(ngModel)]="searchQuery" (ngModelChange)="loadItems()"
                   class="w-full px-4 py-3 rounded-xl bg-white/80 border border-gray-200 text-sm outline-none focus:border-emerald-500 transition-colors"
                   placeholder="🔍 Search by name, short code, category or code...">
          </div>
          <div class="w-full md:w-48">
            <select [(ngModel)]="categoryFilter" (ngModelChange)="loadItems()"
                    class="w-full px-4 py-3.5 rounded-xl bg-white/80 border border-gray-200 text-sm outline-none focus:border-emerald-500 text-gray-900">
              <option value="">All Categories</option>
              <option *ngFor="let cat of categories()" [value]="cat">{{ cat }}</option>
            </select>
          </div>
        </div>

        <div class="overflow-x-auto">
          <table class="w-full text-left text-xs border-collapse">
            <thead>
              <tr class="text-gray-500 border-b border-gray-200 dark:border-gray-200 ">
                <th class="py-3 px-3">Item Code</th>
                <th class="py-3 px-3">Short Code</th>
                <th class="py-3 px-3">Item Name</th>
                <th class="py-3 px-3">Material</th>
                <th class="py-3 px-3">Category</th>
                <th class="py-3 px-3">Unit</th>
                <th class="py-3 px-3">GST</th>
                <th class="py-3 px-3">Tax Detail</th>
                <th class="py-3 px-3 text-right" *ngIf="canManage()">Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let item of items()" class="border-b border-gray-200 dark:border-gray-200 hover:bg-gray-50/50 dark:hover:bg-gray-100/50 transition-all">
                <td class="py-4 px-3 font-mono font-semibold text-emerald-400">{{ item.item_code }}</td>
                <td class="py-4 px-3 font-mono font-bold text-gray-900">{{ item.short_code }}</td>
                <td class="py-4 px-3">
                  <div class="font-semibold text-gray-900">{{ item.item_name }}</div>
                  <div class="text-[10px] text-gray-500 truncate max-w-[200px]">{{ item.description || '—' }}</div>
                </td>
                <td class="py-4 px-3 text-gray-900">{{ item.material?.material_name || '—' }}</td>
                <td class="py-4 px-3 text-gray-900">{{ item.category || '—' }}</td>
                <td class="py-4 px-3">{{ item.unit?.unit_name }} ({{ item.unit?.short_name }})</td>
                <td class="py-4 px-3">
                  <span class="px-2 py-0.5 rounded-lg text-[9px] font-bold uppercase"
                        [ngClass]="item.gst_applicable ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-slate-500/10 text-gray-500 border border-slate-500/20'">
                    {{ item.gst_applicable ? 'YES' : 'NO' }}
                  </span>
                </td>
                <td class="py-4 px-3 font-mono text-gray-900">
                  <span *ngIf="item.gst_applicable">
                    {{ item.gst_percentage }}% —
                    <span *ngIf="item.gst_type === 'IGST'">IGST {{ item.igst_pct }}%</span>
                    <span *ngIf="item.gst_type !== 'IGST'">CGST {{ item.cgst_pct }}% + SGST {{ item.sgst_pct }}%</span>
                  </span>
                  <span *ngIf="!item.gst_applicable" class="text-gray-500">—</span>
                </td>
                <td class="py-4 px-3 text-right space-x-2" *ngIf="canManage()">
                  <button *ngIf="canEdit()" (click)="openEditModal(item)" class="px-3 py-1.5 bg-amber-500/10 hover:bg-amber-500 text-amber-500 hover:text-white rounded-lg font-semibold transition-all">Edit</button>
                  <button *ngIf="canDelete()" (click)="onDeleteItem(item.id)" class="px-3 py-1.5 bg-rose-500/10 hover:bg-rose-500 text-rose-500 hover:text-white rounded-lg font-semibold transition-all">Delete</button>
                </td>
              </tr>
              <tr *ngIf="!items().length">
                <td colspan="9" class="text-center py-6 text-gray-500">No items registered yet.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div *ngIf="showModal()" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
        <div class="w-full max-w-lg p-6 rounded-2xl bg-white border border-gray-200 shadow-sm rounded-2xl border border-gray-200 bg-white space-y-4 max-h-[90vh] overflow-y-auto">
          <h3 class="font-bold text-lg border-b border-gray-200 pb-3">
            {{ isEditMode() ? 'Modify Item' : 'Register New Item' }}
          </h3>

          <form (ngSubmit)="onSubmit()" class="space-y-4 text-xs">
            <div class="grid grid-cols-2 gap-4">
              <div>
                <label class="block text-gray-500 mb-1">Item Name</label>
                <input type="text" [(ngModel)]="itemName" name="itemName" required
                       placeholder="e.g. Stainless Steel"
                       class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none text-gray-900 focus:border-emerald-500">
              </div>
              <div>
                <label class="block text-gray-500 mb-1">Unique Short Code</label>
                <input type="text" [(ngModel)]="shortCode" name="shortCode" required
                       placeholder="e.g. SS"
                       class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none text-gray-900 font-mono uppercase focus:border-emerald-500">
                <p class="text-[10px] text-gray-500 mt-1">Short unique code (SS = Stainless Steel)</p>
              </div>
            </div>

            <div class="grid grid-cols-2 gap-4">
              <div>
                <label class="block text-gray-500 mb-1">Inventory Material</label>
                <select [(ngModel)]="materialId" name="materialId"
                        class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none text-gray-900 focus:border-emerald-500">
                  <option value="">Not linked</option>
                  <option *ngFor="let m of materialsList()" [value]="m.id">{{ m.material_name }}</option>
                </select>
                <p class="text-[10px] text-gray-500 mt-1">Used when receiving PO into Sheet Inventory</p>
              </div>
              <div>
                <label class="block text-gray-500 mb-1">Measurement Unit</label>
                <select [(ngModel)]="unitId" name="unitId" required
                        class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none text-gray-900 focus:border-emerald-500">
                  <option value="">Select Unit</option>
                  <option *ngFor="let u of unitsList()" [value]="u.id">{{ u.unit_name }} ({{ u.short_name }})</option>
                </select>
              </div>
            </div>
            <div>
              <label class="block text-gray-500 mb-1">Category</label>
              <input type="text" [(ngModel)]="category" name="category" placeholder="e.g. Raw Material"
                     class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none text-gray-900 focus:border-emerald-500">
            </div>
            <p class="text-[10px] text-gray-500 -mt-2">Vendor rates are managed in Vendor Item Prices.</p>

            <div>
              <label class="block text-gray-500 mb-1">Description</label>
              <textarea [(ngModel)]="description" name="description" rows="2"
                        class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none text-gray-900 focus:border-emerald-500"></textarea>
            </div>

            <div>
              <label class="block text-gray-500 mb-1">GST Applicable?</label>
              <select [(ngModel)]="gstApplicable" (ngModelChange)="onGstToggle()" name="gstApplicable"
                      class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none text-gray-900 focus:border-emerald-500">
                <option [ngValue]="false">No</option>
                <option [ngValue]="true">Yes</option>
              </select>
            </div>

            <div *ngIf="gstApplicable" class="p-4 rounded-xl border border-gray-200 bg-white/40 space-y-3">
              <h4 class="font-bold text-gray-900 text-[10px] uppercase tracking-wider">GST Configuration</h4>
              <div>
                <label class="block text-gray-500 mb-2">Tax Type (select one)</label>
                <div class="flex gap-4">
                  <label class="flex items-center gap-2 cursor-pointer">
                    <input type="radio" [(ngModel)]="gstType" name="gstType" value="CGST_SGST" (change)="onGstTypeChange()"
                           class="accent-emerald-500"> CGST + SGST
                  </label>
                  <label class="flex items-center gap-2 cursor-pointer">
                    <input type="radio" [(ngModel)]="gstType" name="gstType" value="IGST" (change)="onGstTypeChange()"
                           class="accent-emerald-500"> IGST
                  </label>
                </div>
              </div>
              <div>
                <label class="block text-gray-500 mb-1">GST Percentage (%)</label>
                <input type="number" step="0.01" [(ngModel)]="gstPercentage" (ngModelChange)="onGstPercentChange()" name="gstPercentage"
                       class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none text-gray-900 font-mono">
              </div>
              <div *ngIf="gstType === 'CGST_SGST'" class="text-[10px] text-gray-500 font-mono">
                CGST: {{ displayCgst }}% &nbsp; SGST: {{ displaySgst }}%
              </div>
              <div *ngIf="gstType === 'IGST'" class="text-[10px] text-gray-500 font-mono">
                IGST: {{ displayIgst }}%
              </div>
            </div>

            <div class="flex justify-end gap-3 pt-3 border-t border-slate-850">
              <button type="button" (click)="closeModal()" class="px-4 py-2 border border-gray-200 rounded-lg hover:bg-gray-50 font-semibold">Cancel</button>
              <button type="submit" class="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 rounded-lg font-bold text-white">Save</button>
            </div>
          </form>
        </div>
      </div>
    </div>
  `
})
export class ItemsComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly notification = inject(NotificationService);
  private readonly dialogs = inject(DialogService);

  canCreate(): boolean {
    return this.auth.hasPermission('items.create');
  }

  canEdit(): boolean {
    return this.auth.hasPermission('items.edit');
  }

  canDelete(): boolean {
    return this.auth.hasPermission('items.delete');
  }

  canManage(): boolean {
    return this.canEdit() || this.canDelete();
  }

  items = signal<any[]>([]);
  unitsList = signal<any[]>([]);
  materialsList = signal<any[]>([]);
  categories = signal<string[]>([]);
  searchQuery = '';
  categoryFilter = '';

  showModal = signal<boolean>(false);
  isEditMode = signal<boolean>(false);
  selectedItemId: number | null = null;

  itemName = '';
  shortCode = '';
  description = '';
  category = '';
  unitId = '';
  materialId = '';
  gstApplicable = false;
  gstType: 'CGST_SGST' | 'IGST' = 'CGST_SGST';
  gstPercentage = 18;
  displayCgst = 9;
  displaySgst = 9;
  displayIgst = 18;

  ngOnInit() {
    this.loadItems();
    this.loadUnits();
    this.loadMaterials();
  }

  loadUnits() {
    this.api.get<any>('units', { limit: 100 }).subscribe({
      next: (res) => this.unitsList.set(res.units || []),
      error: (err) => console.error('Failed to load units', err)
    });
  }

  loadMaterials() {
    this.api.get<any>('materials', { limit: 200 }).subscribe({
      next: (res) => this.materialsList.set(res.materials || []),
      error: (err) => console.error('Failed to load materials', err)
    });
  }

  loadItems() {
    const params: any = {};
    if (this.searchQuery) params.search = this.searchQuery;
    if (this.categoryFilter) params.category = this.categoryFilter;

    this.api.get<any>('items', params).subscribe({
      next: (res) => {
        this.items.set(res.items || []);
        const uniqueCats = Array.from(
          new Set((res.items || []).map((itm: any) => itm.category).filter((cat: any) => !!cat))
        ) as string[];
        this.categories.set(uniqueCats);
      },
      error: () => this.notification.error('Failed to load items.')
    });
  }

  openCreateModal() {
    this.isEditMode.set(false);
    this.selectedItemId = null;
    this.itemName = '';
    this.shortCode = '';
    this.description = '';
    this.category = '';
    this.unitId = '';
    this.materialId = '';
    this.gstApplicable = false;
    this.gstType = 'CGST_SGST';
    this.gstPercentage = 18;
    this.onGstPercentChange();
    this.showModal.set(true);
  }

  openEditModal(item: any) {
    this.isEditMode.set(true);
    this.selectedItemId = item.id;
    this.itemName = item.item_name;
    this.shortCode = item.short_code || '';
    this.description = item.description || '';
    this.category = item.category || '';
    this.unitId = item.unit_id;
    this.materialId = item.material_id || '';
    this.gstApplicable = item.gst_applicable;
    this.gstType = item.gst_type === 'IGST' ? 'IGST' : 'CGST_SGST';
    this.gstPercentage = parseFloat(item.gst_percentage) || 0;
    this.onGstPercentChange();
    this.showModal.set(true);
  }

  closeModal() {
    this.showModal.set(false);
  }

  onGstToggle() {
    if (!this.gstApplicable) {
      this.gstPercentage = 0;
      this.displayCgst = 0;
      this.displaySgst = 0;
      this.displayIgst = 0;
    } else {
      this.gstPercentage = 18;
      this.gstType = 'CGST_SGST';
      this.onGstPercentChange();
    }
  }

  onGstTypeChange() {
    this.onGstPercentChange();
  }

  onGstPercentChange() {
    const pct = parseFloat(String(this.gstPercentage)) || 0;
    if (this.gstType === 'IGST') {
      this.displayCgst = 0;
      this.displaySgst = 0;
      this.displayIgst = pct;
    } else {
      const half = Math.round((pct / 2) * 100) / 100;
      this.displayCgst = half;
      this.displaySgst = half;
      this.displayIgst = 0;
    }
  }

  onSubmit() {
    if (!this.itemName || !this.shortCode || !this.unitId) {
      this.notification.error('Item Name, Short Code, and Unit are required.');
      return;
    }

    const payload: any = {
      item_name: this.itemName,
      short_code: this.shortCode.trim().toUpperCase(),
      description: this.description || null,
      category: this.category || null,
      unit_id: this.unitId,
      material_id: this.materialId || null,
      gst_applicable: this.gstApplicable,
    };

    if (this.gstApplicable) {
      payload.gst_type = this.gstType;
      payload.gst_percentage = parseFloat(String(this.gstPercentage));
    }

    const req = this.isEditMode() && this.selectedItemId
      ? this.api.put(`items/${this.selectedItemId}`, payload)
      : this.api.post('items', payload);

    req.subscribe({
      next: () => {
        this.notification.success('Item saved successfully.');
        this.closeModal();
        this.loadItems();
      },
      error: (err) => this.notification.error(err.error?.error || 'Failed to save item.')
    });
  }

  onDeleteItem(id: number) {
    this.dialogs.confirm({
      title: 'Delete item?',
      message: 'Are you sure you want to delete this item?',
      confirmText: 'Delete',
      tone: 'danger',
      icon: 'delete',
    }).subscribe((ok) => {
      if (!ok) return;
      this.api.delete(`items/${id}`).subscribe({
        next: () => {
          this.notification.success('Item deleted successfully.');
          this.loadItems();
        },
        error: (err) => this.notification.error(err.error?.error || 'Failed to delete item.')
      });
    });
  }
}
