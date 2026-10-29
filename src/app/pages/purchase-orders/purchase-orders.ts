import { Component, inject, signal, OnInit, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import { DialogService } from '../../core/services/dialog.service';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

interface POLineItem {
  item_id: number;
  item_name?: string;
  item_code?: string;
  short_code?: string;
  unit_id: number;
  unit_short?: string;
  quantity: number;
  thickness: number;
  thickness_unit: string;
  length_mm: number;
  width_mm: number;
  last_purchase_price: number;
  current_purchase_price: number;
  item_has_gst: boolean;
  gst_applicable: boolean;
  gst_type?: string;
  gst_percentage: number;
  cgst_pct: number;
  sgst_pct: number;
  igst_pct: number;
  amount: number;
  cgst_amount: number;
  sgst_amount: number;
  igst_amount: number;
  total_gst: number;
  grand_total: number;
}

@Component({
  selector: 'app-purchase-orders',
  standalone: true,
  imports: [CommonModule, FormsModule, MatPaginatorModule],
  template: `
    <div class="space-y-6 font-sans">
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 class="text-xl font-bold">Purchase Orders</h2>
          <p class="text-xs text-gray-500">Create POs from vendor price lists. Use Receive when goods arrive to update Sheet Inventory.</p>
        </div>
        <button *ngIf="canCreate()" (click)="openCreateModal()"
                class="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-bold text-xs text-white shadow-lg shadow-emerald-950/20 flex items-center gap-2 self-start sm:self-auto transition-all">
          <span>➕</span> Create Purchase Order
        </button>
      </div>

      <div class="p-6 rounded-2xl bg-white border border-gray-200 shadow-sm rounded-2xl shadow-sm space-y-4">
        <div class="grid grid-cols-1 md:grid-cols-5 gap-4">
          <div class="md:col-span-2">
            <label class="block text-[10px] text-gray-500 mb-1 font-semibold uppercase">Search</label>
            <input type="text" [(ngModel)]="searchQuery" (ngModelChange)="onFiltersChange()"
                   class="w-full px-4 py-3 rounded-xl bg-white/80 border border-gray-200 text-xs outline-none focus:border-emerald-500 text-gray-900"
                   placeholder="🔍 PO number or vendor name...">
          </div>
          <div>
            <label class="block text-[10px] text-gray-500 mb-1 font-semibold uppercase">Vendor</label>
            <select [(ngModel)]="vendorFilter" (ngModelChange)="onFiltersChange()"
                    class="w-full px-4 py-2.5 rounded-xl bg-white/80 border border-gray-200 text-xs outline-none focus:border-emerald-500 text-gray-900">
              <option value="">All Vendors</option>
              <option *ngFor="let v of vendorsList()" [value]="v.id">{{ v.vendor_name }}</option>
            </select>
          </div>
          <div>
            <label class="block text-[10px] text-gray-500 mb-1 font-semibold uppercase">From Date</label>
            <input type="date" [(ngModel)]="fromDate" (ngModelChange)="onFiltersChange()"
                   class="w-full px-4 py-2.5 rounded-xl bg-white/80 border border-gray-200 text-xs outline-none focus:border-emerald-500 text-gray-900 font-mono text-center">
          </div>
          <div>
            <label class="block text-[10px] text-gray-500 mb-1 font-semibold uppercase">To Date</label>
            <input type="date" [(ngModel)]="toDate" (ngModelChange)="onFiltersChange()"
                   class="w-full px-4 py-2.5 rounded-xl bg-white/80 border border-gray-200 text-xs outline-none focus:border-emerald-500 text-gray-900 font-mono text-center">
          </div>
        </div>

        <div class="overflow-x-auto">
          <table class="w-full text-left text-xs border-collapse">
            <thead>
              <tr class="text-gray-500 border-b border-gray-200 dark:border-gray-200 ">
                <th class="py-3 px-3">PO Number</th>
                <th class="py-3 px-3">Vendor</th>
                <th class="py-3 px-3">PO Date</th>
                <th class="py-3 px-3">Status</th>
                <th class="py-3 px-3">Subtotal</th>
                <th class="py-3 px-3">Tax (GST)</th>
                <th class="py-3 px-3 font-semibold text-emerald-400">Grand Total</th>
                <th class="py-3 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let po of purchaseOrders()" class="border-b border-gray-200 dark:border-gray-200 hover:bg-gray-50/50 dark:hover:bg-gray-100/50">
                <td class="py-4 px-3 font-mono font-bold text-gray-900">{{ po.po_number }}</td>
                <td class="py-4 px-3">
                  <div class="font-semibold text-gray-900">{{ po.vendor?.vendor_name }}</div>
                  <div class="text-[10px] text-gray-500 font-mono">{{ po.vendor?.vendor_code }}</div>
                </td>
                <td class="py-4 px-3 font-mono text-gray-900">{{ po.po_date }}</td>
                <td class="py-4 px-3">
                  <span class="px-2 py-0.5 rounded-lg text-[9px] font-bold uppercase"
                        [ngClass]="{
                          'bg-slate-500/10 text-gray-600 border border-slate-500/20': (po.status || 'Ordered') === 'Ordered',
                          'bg-amber-500/10 text-amber-600 border border-amber-500/20': po.status === 'Partial',
                          'bg-emerald-500/10 text-emerald-600 border border-emerald-500/20': po.status === 'Received'
                        }">
                    {{ po.status || 'Ordered' }}
                  </span>
                </td>
                <td class="py-4 px-3 text-gray-900">₹{{ po.subtotal | number:'1.2-2' }}</td>
                <td class="py-4 px-3 text-gray-500">₹{{ po.total_gst | number:'1.2-2' }}</td>
                <td class="py-4 px-3 font-bold text-emerald-400">₹{{ po.grand_total | number:'1.2-2' }}</td>
                <td class="py-4 px-3 text-right space-x-1.5 whitespace-nowrap">
                  <button (click)="viewPODetails(po.id)" class="px-2.5 py-1.5 bg-emerald-500/10 hover:bg-emerald-500 text-emerald-500 hover:text-white rounded-lg font-semibold">Invoice</button>
                  <button *ngIf="canView()" (click)="openLogsModal(po)"
                          class="px-2.5 py-1.5 bg-indigo-500/10 hover:bg-indigo-500 text-indigo-600 hover:text-white rounded-lg font-semibold">Logs</button>
                  <button *ngIf="canReceive() && po.status !== 'Received'" (click)="openReceiveModal(po)"
                          class="px-2.5 py-1.5 bg-sky-500/10 hover:bg-sky-500 text-sky-600 hover:text-white rounded-lg font-semibold">Receive</button>
                  <button *ngIf="canEdit() && po.status !== 'Received' && po.status !== 'Partial'" (click)="openEditModal(po)" class="px-2.5 py-1.5 bg-amber-500/10 hover:bg-amber-500 text-amber-500 hover:text-white rounded-lg font-semibold">Edit</button>
                  <button *ngIf="canDelete() && po.status !== 'Received' && po.status !== 'Partial'" (click)="onDeletePO(po.id)" class="px-2.5 py-1.5 bg-rose-500/10 hover:bg-rose-500 text-rose-500 hover:text-white rounded-lg font-semibold">Delete</button>
                </td>
              </tr>
              <tr *ngIf="!purchaseOrders().length">
                <td colspan="8" class="text-center py-6 text-gray-500">No purchase orders found.</td>
              </tr>
            </tbody>
          </table>
        </div>
        <mat-paginator
          *ngIf="total() > 0"
          class="bg-gray-50/50 border-t border-gray-200"
          [length]="total()"
          [pageIndex]="pageIndex()"
          [pageSize]="pageSize()"
          [pageSizeOptions]="pageSizeOptions"
          (page)="onPageChange($event)"
          showFirstLastButtons
        />
      </div>

      <!-- Order Invoice Modal (Compact ERP Style) -->
      <div *ngIf="selectedPODetails()" class="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-900/60 backdrop-blur-sm">
        
        <!-- Main Modal Container -->
        <div id="printable-po" class="relative w-full max-w-[1100px] max-h-[82vh] bg-white rounded-xl shadow-2xl flex flex-col overflow-hidden border border-slate-200">
          
          <!-- 1. Header (Compact) -->
          <div class="bg-white border-b border-slate-200 px-5 py-3 flex justify-between items-center shrink-0">
            <div>
              <div class="flex items-center gap-3 mb-1">
                <h1 class="text-[16px] font-bold text-slate-900 uppercase tracking-tight">Hindustan Laser</h1>
                <span class="text-slate-300">|</span>
                <h2 class="text-[14px] font-semibold text-slate-700">Purchase Order · PO-{{ selectedPODetails().po_number }}</h2>
                <span class="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-widest ml-2"
                      [ngClass]="{
                        'bg-slate-100 text-slate-600': (selectedPODetails().status || 'Ordered') === 'Ordered',
                        'bg-amber-50 text-amber-600': selectedPODetails().status === 'Partial',
                        'bg-emerald-50 text-emerald-600': selectedPODetails().status === 'Received'
                      }">
                  {{ selectedPODetails().status || 'Ordered' }}
                </span>
              </div>
              <div class="text-[12px] text-slate-500">
                Sr. No. 24, Pasalkar Ind. Estate, Nanded, Pune &ndash; 411068 &middot; GSTIN: 27AAAAA0000A1Z5 &middot; {{ selectedPODetails().po_date | date:'dd MMM yyyy' }}
              </div>
            </div>
            <div class="flex items-center gap-2 no-print">
              <button type="button" onclick="window.print()" class="px-3 py-1.5 bg-white border border-slate-200 rounded text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors flex items-center gap-1.5">
                <span class="material-symbols-outlined text-[14px]">print</span> Print
              </button>
              <button type="button" (click)="downloadPDF()" class="px-3 py-1.5 bg-white border border-slate-200 rounded text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors flex items-center gap-1.5">
                <span class="material-symbols-outlined text-[14px]">download</span> PDF
              </button>
              <button (click)="selectedPODetails.set(null)" class="ml-1 text-slate-400 hover:text-slate-700 transition-colors p-1 rounded hover:bg-slate-100">
                <span class="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
          </div>

          <!-- Scrollable Content Area -->
          <div class="flex-1 overflow-y-auto custom-scrollbar p-5 bg-white text-slate-800 text-[13px]">
            
            <!-- 2. Buyer / Supplier (Compact 2-Column) -->
            <div class="grid grid-cols-2 gap-8 mb-4 border-b border-slate-100 pb-4">
              <!-- Buyer -->
              <div>
                <div class="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">Buyer</div>
                <div class="font-semibold text-slate-900">HINDUSTAN LASER</div>
                <div class="text-slate-600 mt-0.5">Sr. No. 24, Pasalkar Ind. Estate, Near Nanded City Technical Office,</div>
                <div class="text-slate-600">Nanded, Pune &ndash; 411068</div>
                <div class="text-slate-600">Design: 9588428696 &middot; hindustanlaser7&#64;gmail.com</div>
                <div class="text-slate-600">GSTIN: <span class="font-medium text-slate-800">27AAAAA0000A1Z5</span></div>
              </div>
              <!-- Supplier -->
              <div>
                <div class="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">Supplier</div>
                <div class="font-semibold text-slate-900">{{ selectedPODetails().vendor?.vendor_name }} <span class="text-slate-400 font-normal">&middot; {{ selectedPODetails().vendor?.vendor_code }}</span></div>
                <div class="text-slate-600 mt-0.5" *ngIf="selectedPODetails().vendor?.address">
                  {{ selectedPODetails().vendor?.address }}
                  <span *ngIf="selectedPODetails().vendor?.city || selectedPODetails().vendor?.state">
                    <br>{{ selectedPODetails().vendor?.city }}<span *ngIf="selectedPODetails().vendor?.city && selectedPODetails().vendor?.state">, </span>{{ selectedPODetails().vendor?.state }}
                  </span>
                </div>
                <div class="text-slate-600 mt-0.5" *ngIf="selectedPODetails().vendor?.gst_number">GSTIN: <span class="font-medium text-slate-800">{{ selectedPODetails().vendor?.gst_number }}</span></div>
                <div class="text-slate-600 mt-0.5" *ngIf="selectedPODetails().vendor?.contact_person">Attn: {{ selectedPODetails().vendor?.contact_person }}</div>
                <div class="text-slate-600">
                  <span *ngIf="selectedPODetails().vendor?.mobile">{{ selectedPODetails().vendor?.mobile }}</span>
                  <span *ngIf="selectedPODetails().vendor?.mobile && selectedPODetails().vendor?.email"> &middot; </span>
                  <a *ngIf="selectedPODetails().vendor?.email" href="mailto:{{ selectedPODetails().vendor?.email }}" class="text-blue-600 hover:underline">{{ selectedPODetails().vendor?.email }}</a>
                </div>
              </div>
            </div>

            <!-- 3. Order Info Strip (Compact) -->
            <div class="flex flex-wrap gap-x-6 gap-y-2 mb-4 bg-slate-50 p-2.5 rounded border border-slate-100 text-[12px]">
              <div><span class="text-slate-500 mr-1">Delivery:</span> <span class="font-medium">{{ selectedPODetails().expected_delivery_date || 'N/A' }}</span></div>
              <div><span class="text-slate-500 mr-1">Payment:</span> <span class="font-medium">{{ selectedPODetails().payment_terms || 'As Agreed' }}</span></div>
              <div><span class="text-slate-500 mr-1">Items:</span> <span class="font-medium">{{ selectedPODetails().items?.length || 0 }}</span></div>
              <div><span class="text-slate-500 mr-1">Qty:</span> <span class="font-medium">{{ totalOrderedQty(selectedPODetails()) }}</span></div>
            </div>

            <!-- 4 & 5. Items Table -->
            <div class="mb-4 rounded border border-slate-200 overflow-hidden">
              <table class="w-full text-left text-[12px] border-collapse">
                <thead>
                  <tr class="bg-slate-50 text-slate-600 uppercase tracking-wider font-semibold border-b border-slate-200">
                    <th class="py-2 px-3 w-10 text-center">#</th>
                    <th class="py-2 px-3">Item</th>
                    <th class="py-2 px-3">Specification</th>
                    <th class="py-2 px-3 text-right">Qty</th>
                    <th class="py-2 px-3 text-center w-14">Unit</th>
                    <th class="py-2 px-3 text-right">Rate</th>
                    <th class="py-2 px-3 text-right w-16">GST</th>
                    <th class="py-2 px-3 text-right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  <tr *ngFor="let item of selectedPODetails().items; let i = index" class="border-b border-slate-100 last:border-0 hover:bg-slate-50/50">
                    <td class="py-2.5 px-3 text-center text-slate-500">{{ i + 1 }}</td>
                    <td class="py-2.5 px-3 align-top">
                      <div class="font-medium text-slate-900">{{ item.item_name }}</div>
                      <div class="text-[11px] text-slate-500" *ngIf="item.item?.item_code || item.item?.short_code">{{ item.item?.short_code || item.item?.item_code }}</div>
                    </td>
                    <td class="py-2.5 px-3 align-top text-slate-700">
                      <div *ngIf="item.thickness || item.length_mm || item.width_mm">
                        <span *ngIf="item.thickness">{{ item.thickness }}{{ item.thickness_unit || 'mm' }}</span>
                        <span *ngIf="item.thickness && (item.length_mm || item.width_mm)"> · </span>
                        <span *ngIf="item.length_mm || item.width_mm">{{ item.length_mm || '—' }} × {{ item.width_mm || '—' }} mm</span>
                      </div>
                      <span *ngIf="!item.thickness && !item.length_mm && !item.width_mm" class="text-slate-300">—</span>
                    </td>
                    <td class="py-2.5 px-3 text-right font-medium align-top">{{ item.quantity }}</td>
                    <td class="py-2.5 px-3 text-center text-slate-500 align-top uppercase text-[11px]">{{ item.unit?.short_name || 'PCS' }}</td>
                    <td class="py-2.5 px-3 text-right align-top text-slate-700">₹{{ item.current_purchase_price | number:'1.2-2' }}</td>
                    <td class="py-2.5 px-3 text-right text-slate-500 align-top">{{ item.gst_applicable ? item.gst_percentage + '%' : '0%' }}</td>
                    <td class="py-2.5 px-3 text-right font-semibold text-slate-900 align-top">₹{{ item.grand_total | number:'1.2-2' }}</td>
                  </tr>
                  <tr *ngIf="!(selectedPODetails().items || []).length">
                    <td colspan="8" class="text-center py-4 text-slate-400">No items found.</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <!-- 6. Totals & 7. Terms -->
            <div class="flex justify-between items-start">
              
              <!-- Terms (Only if exist) -->
              <div class="flex-1 pr-8">
                <div *ngIf="selectedPODetails().remarks || selectedPODetails().delivery_terms" class="mb-4">
                  <div class="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">Notes / Terms</div>
                  <div class="text-[12px] text-slate-600 space-y-1">
                    <p *ngIf="selectedPODetails().remarks">{{ selectedPODetails().remarks }}</p>
                    <p *ngIf="selectedPODetails().delivery_terms">{{ selectedPODetails().delivery_terms }}</p>
                  </div>
                </div>
              </div>

              <!-- Totals (Compact) -->
              <div class="w-[280px] shrink-0 border border-slate-200 rounded overflow-hidden">
                <div class="p-3 space-y-1.5 bg-white text-[13px]">
                  <div class="flex justify-between text-slate-600">
                    <span>Subtotal</span>
                    <span>₹{{ selectedPODetails().subtotal | number:'1.2-2' }}</span>
                  </div>
                  <div class="flex justify-between text-slate-600" *ngIf="selectedPODetails().discount > 0">
                    <span>Discount</span>
                    <span>-₹{{ selectedPODetails().discount | number:'1.2-2' }}</span>
                  </div>
                  <div class="flex justify-between text-slate-600">
                    <span>GST</span>
                    <span>₹{{ selectedPODetails().total_gst || 0 | number:'1.2-2' }}</span>
                  </div>
                </div>
                <div class="bg-slate-50 border-t border-slate-200 p-3 flex justify-between items-center">
                  <span class="font-bold text-[13px] text-slate-900">GRAND TOTAL</span>
                  <span class="font-bold text-[15px] text-slate-900">₹{{ selectedPODetails().grand_total | number:'1.2-2' }}</span>
                </div>
              </div>
            </div>
          </div>

          <!-- 9. Footer (Compact) -->
          <div class="bg-slate-50 border-t border-slate-200 px-5 py-2.5 flex justify-between items-center shrink-0 text-[11px] text-slate-500">
            <div>
              <span class="font-medium text-slate-700">Prepared by:</span> {{ selectedPODetails().created_by || 'Admin' }}
            </div>
            <div class="flex gap-4">
              <span class="print:block hidden">Authorized by: ____________________</span>
              <span class="no-print">Generated: {{ selectedPODetails().created_at || selectedPODetails().po_date | date:'dd MMM yyyy, h:mm a' }}</span>
            </div>
          </div>

        </div>
      </div>


      <!-- Receive Modal -->
      <div *ngIf="showReceiveModal()" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
        <div class="w-full max-w-5xl p-6 rounded-2xl bg-white border border-gray-200 shadow-sm space-y-4 max-h-[90vh] overflow-y-auto">
          <div class="flex items-center justify-between border-b border-gray-200 pb-3">
            <div>
              <h3 class="font-bold text-lg text-gray-900">Receive Goods</h3>
              <p class="text-xs text-gray-500 mt-1">
                {{ receivePo()?.po_number }} — enter sheets received to update Sheet Inventory
              </p>
            </div>
            <button type="button" (click)="closeReceiveModal()" class="text-gray-500 hover:text-gray-800 text-lg">✕</button>
          </div>

          <div class="space-y-4">
            <div *ngFor="let line of receiveLines(); let i = index"
                 class="p-4 rounded-xl border border-gray-200 bg-gray-50/40 space-y-3">
              <div class="flex items-start justify-between gap-3">
                <div>
                  <div class="font-semibold text-gray-900 text-sm">{{ line.item_name }}</div>
                  <div class="text-[10px] text-gray-500 font-mono">
                    Ordered {{ line.ordered }} · Accepted {{ line.already_accepted }} · Remaining {{ line.remaining }}
                  </div>
                </div>
                <label class="flex items-center gap-2 text-xs font-semibold text-gray-700">
                  <input type="checkbox" [(ngModel)]="line.selected" [name]="'recv_sel_' + i" class="accent-sky-600">
                  Receive this line
                </label>
              </div>

              <div *ngIf="line.selected" class="grid grid-cols-2 md:grid-cols-6 gap-3 text-xs">
                <div class="md:col-span-2">
                  <label class="block text-gray-500 mb-1">Material</label>
                  <div class="w-full p-2 rounded-lg bg-white border border-gray-200 text-gray-900 font-semibold min-h-[38px] flex items-center">
                    {{ line.material_name || line.item_name }}
                  </div>
                </div>
                <div>
                  <label class="block text-gray-500 mb-1">Thickness</label>
                  <input type="number" step="0.01" min="0.01" [(ngModel)]="line.thickness" [name]="'recv_th_' + i"
                         class="w-full p-2 rounded-lg bg-white border border-gray-200 font-mono text-gray-900">
                </div>
                <div>
                  <label class="block text-gray-500 mb-1">Unit</label>
                  <select [(ngModel)]="line.thickness_unit" [name]="'recv_tu_' + i"
                          class="w-full p-2 rounded-lg bg-white border border-gray-200 text-gray-900">
                    <option value="mm">mm</option>
                    <option value="cm">cm</option>
                    <option value="inch">inch</option>
                  </select>
                </div>
                <div>
                  <label class="block text-gray-500 mb-1">Length (mm)</label>
                  <input type="number" min="1" step="1" [(ngModel)]="line.length_mm" [name]="'recv_len_' + i"
                         class="w-full p-2 rounded-lg bg-white border border-gray-200 font-mono text-gray-900">
                </div>
                <div>
                  <label class="block text-gray-500 mb-1">Width (mm)</label>
                  <input type="number" min="1" step="1" [(ngModel)]="line.width_mm" [name]="'recv_wid_' + i"
                         class="w-full p-2 rounded-lg bg-white border border-gray-200 font-mono text-gray-900">
                </div>
                <div class="md:col-span-2">
                  <label class="block text-gray-500 mb-1">Sheets Received (Total)</label>
                  <input type="number" min="1" step="1" [(ngModel)]="line.quantity" [name]="'recv_qty_' + i"
                         class="w-full p-2 rounded-lg bg-white border border-gray-200 font-mono text-gray-900 font-bold">
                </div>
                <div class="md:col-span-2">
                  <label class="block text-gray-500 mb-1">Accepted (Usable)</label>
                  <input type="number" min="0" step="1" [(ngModel)]="line.quantity_accepted" [name]="'recv_acc_' + i"
                         class="w-full p-2 rounded-lg bg-emerald-50 border border-emerald-200 font-mono text-gray-900">
                </div>
                <div class="md:col-span-2">
                  <label class="block text-gray-500 mb-1">Undelivered</label>
                  <input type="number" min="0" step="1" [(ngModel)]="line.quantity_rejected" [name]="'recv_rej_' + i"
                         class="w-full p-2 rounded-lg bg-rose-50 border border-rose-200 font-mono text-gray-900">
                </div>
                <div class="md:col-span-3" *ngIf="line.quantity_rejected > 0">
                  <label class="block text-rose-600 mb-1 font-semibold">Undelivered Reason</label>
                  <select [(ngModel)]="line.rejection_reason" [name]="'recv_rej_r_' + i" class="w-full p-2 rounded-lg bg-white border border-rose-300 font-mono text-gray-900">
                    <option value="">Select Reason</option>
                    <option value="Damaged in Transit">Damaged in Transit</option>
                    <option value="Failed Dimensions">Failed Dimensions</option>
                    <option value="Wrong Material">Wrong Material</option>
                    <option value="Poor Surface Finish">Poor Surface Finish</option>
                    <option value="Other">Other</option>
                  </select>
                  <div *ngIf="line.rejection_reason === 'Other'" class="mt-2">
                    <label class="block text-rose-600 mb-1 font-semibold">Custom Undelivered Reason</label>
                    <input type="text" [(ngModel)]="line.custom_rejection_reason" [name]="'recv_rej_c_' + i"
                           class="w-full p-2 rounded-lg bg-white border border-rose-300 font-mono text-gray-900"
                           placeholder="Enter custom undelivered reason...">
                  </div>
                </div>
                <div class="md:col-span-3">
                  <label class="block text-gray-500 mb-1">Returned (Sent back)</label>
                  <input type="number" min="0" step="1" [(ngModel)]="line.quantity_returned" [name]="'recv_ret_' + i"
                         class="w-full p-2 rounded-lg bg-amber-50 border border-amber-200 font-mono text-gray-900">
                </div>
                <div class="md:col-span-3" *ngIf="line.quantity_returned > 0">
                  <label class="block text-amber-600 mb-1 font-semibold">Return Reason</label>
                  <select [(ngModel)]="line.return_reason" [name]="'recv_ret_r_' + i" class="w-full p-2 rounded-lg bg-white border border-amber-300 font-mono text-gray-900">
                    <option value="">Select Reason</option>
                    <option value="Damaged in Transit">Damaged in Transit</option>
                    <option value="Failed Dimensions">Failed Dimensions</option>
                    <option value="Wrong Material">Wrong Material</option>
                    <option value="Poor Surface Finish">Poor Surface Finish</option>
                    <option value="Other">Other</option>
                  </select>
                  <div *ngIf="line.return_reason === 'Other'" class="mt-2">
                    <label class="block text-amber-600 mb-1 font-semibold">Custom Return Reason</label>
                    <input type="text" [(ngModel)]="line.custom_return_reason" [name]="'recv_ret_c_' + i"
                           class="w-full p-2 rounded-lg bg-white border border-amber-300 font-mono text-gray-900"
                           placeholder="Enter custom return reason...">
                  </div>
                </div>
                <div class="md:col-span-6 flex items-end">
                  <label class="flex items-center gap-2 text-xs font-semibold text-gray-700 pb-2">
                    <input type="checkbox" [(ngModel)]="line.is_final" [name]="'recv_final_' + i" class="accent-sky-600">
                    Final delivery for this line (closes line even if accepted is less than ordered)
                  </label>
                </div>
                <div class="md:col-span-6" *ngIf="needsReceiveReason(line)">
                  <label class="block text-amber-600 mb-1 font-semibold">{{ getReceiveReasonLabel(line).label }}</label>
                  <input type="text" [(ngModel)]="line.discrepancy_reason" [name]="'recv_reason_' + i"
                         [placeholder]="getReceiveReasonLabel(line).placeholder"
                         class="w-full p-2 rounded-lg bg-white border border-amber-300 font-mono text-gray-900">
                </div>
              </div>
            </div>
          </div>

          <div class="flex justify-end gap-3 pt-3 border-t border-gray-200">
            <button type="button" (click)="closeReceiveModal()"
                    class="px-4 py-2 border border-gray-200 rounded-lg hover:bg-gray-50 font-semibold text-xs">Cancel</button>
            <button type="button" (click)="submitReceive()"
                    class="px-5 py-2 bg-sky-600 hover:bg-sky-500 rounded-lg font-bold text-white text-xs">
              Confirm Receive & Update Stock
            </button>
          </div>
        </div>
      </div>

      <!-- Logs Modal -->
      <div *ngIf="showLogsModal()" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
        <div class="w-full max-w-5xl p-6 rounded-2xl bg-white border border-gray-200 shadow-sm space-y-4 max-h-[90vh] overflow-y-auto">
          <div class="flex items-center justify-between border-b border-gray-200 pb-3">
            <div>
              <h3 class="font-bold text-lg text-gray-900">PO Receive Logs</h3>
              <p class="text-xs text-gray-500 mt-1">
                {{ logsData()?.po_number }} — ordered vs received by thickness &amp; size
              </p>
            </div>
            <button type="button" (click)="closeLogsModal()" class="text-gray-500 hover:text-gray-800 text-lg">✕</button>
          </div>

          <div *ngFor="let line of logsData()?.lines || []" class="p-4 rounded-xl border border-gray-200 bg-gray-50/40 space-y-3">
            <div class="font-semibold text-gray-900 text-sm">{{ line.item_name }}</div>
            <div class="text-[10px] text-gray-500 font-mono">
              {{ line.ordered?.thickness }}{{ line.ordered?.thickness_unit || 'mm' }}
              · {{ line.ordered?.length_mm }}×{{ line.ordered?.width_mm }} mm
            </div>

            <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div class="p-3 rounded-xl bg-white border border-gray-200">
                <div class="text-[10px] text-gray-500 uppercase font-semibold mb-1">Ordered Qty</div>
                <div class="font-mono font-bold text-gray-900 text-sm">{{ line.ordered?.quantity }}</div>
              </div>
              <div class="p-3 rounded-xl bg-white border border-gray-200">
                <div class="text-[10px] text-gray-500 uppercase font-semibold mb-1">Accepted Qty</div>
                <div class="font-mono font-bold text-sky-700 text-sm">{{ line.received?.accepted || 0 }}</div>
              </div>
              <div class="p-3 rounded-xl bg-white border border-gray-200">
                <div class="text-[10px] text-gray-500 uppercase font-semibold mb-1">Difference</div>
                <div class="font-mono font-bold text-sm"
                     [class.text-gray-700]="line.variance_type === 'NONE'"
                     [class.text-amber-600]="line.variance_type === 'LESS'"
                     [class.text-rose-600]="line.variance_type === 'MORE'">
                  {{ line.variance_qty > 0 ? '+' : '' }}{{ line.variance_qty || 0 }}
                  <span class="text-[9px] ml-1 uppercase">{{ line.variance_type === 'NONE' ? 'Match' : line.variance_type }}</span>
                </div>
              </div>
              <div class="p-3 rounded-xl border"
                   [class.bg-white]="line.variance_type === 'NONE'"
                   [class.border-gray-200]="line.variance_type === 'NONE'"
                   [class.bg-amber-50]="line.variance_type !== 'NONE'"
                   [class.border-amber-200]="line.variance_type !== 'NONE'">
                <div class="text-[10px] uppercase font-semibold mb-1"
                     [class.text-gray-500]="line.variance_type === 'NONE'"
                     [class.text-amber-700]="line.variance_type !== 'NONE'">
                  Reason
                </div>
                <div class="text-xs font-semibold"
                     [class.text-gray-500]="!line.discrepancy_reasons?.length"
                     [class.text-amber-800]="line.discrepancy_reasons?.length">
                  {{ line.discrepancy_reasons?.length ? line.discrepancy_reasons.join(' · ') : (line.variance_type === 'NONE' ? 'Same as ordered' : '—') }}
                </div>
              </div>
            </div>

            <div class="overflow-x-auto" *ngIf="line.receipts?.length">
              <table class="w-full text-left text-[11px]">
                <thead>
                  <tr class="text-gray-500 border-b border-gray-200">
                    <th class="py-2 px-2">When</th>
                    <th class="py-2 px-2 text-right">Acc/Und/Ret</th>
                    <th class="py-2 px-2">Size & Thk</th>
                    <th class="py-2 px-2">Reason</th>
                    <th class="py-2 px-2">By</th>
                  </tr>
                </thead>
                <tbody>
                  <tr *ngFor="let receipt of line.receipts" class="border-b border-gray-100">
                    <td class="py-2 px-2 font-mono text-gray-700 whitespace-nowrap">{{ receipt.created_at | date:'dd/MM HH:mm' }}</td>
                    <td class="py-2 px-2 text-right font-mono">
                      <div class="text-emerald-600 font-bold" *ngIf="receipt.quantity_accepted > 0">{{ receipt.quantity_accepted }} Acc</div>
                      <div class="text-rose-600" *ngIf="receipt.quantity_rejected > 0">{{ receipt.quantity_rejected }} Und</div>
                      <div class="text-amber-600" *ngIf="receipt.quantity_returned > 0">{{ receipt.quantity_returned }} Ret</div>
                    </td>
                    <td class="py-2 px-2 font-mono text-gray-600 whitespace-nowrap">
                      {{ receipt.length_mm }}x{{ receipt.width_mm }} <br> {{ receipt.thickness }}{{ receipt.thickness_unit }}
                    </td>
                    <td class="py-2 px-2 text-gray-700 max-w-[240px]">
                      <div *ngIf="receipt.discrepancy_reason" class="text-amber-700 font-semibold mb-1">Size: {{ receipt.discrepancy_reason }}</div>
                      <div *ngIf="receipt.rejection_reason" class="text-rose-700 mb-1">Und: {{ receipt.rejection_reason }}</div>
                      <div *ngIf="receipt.return_reason" class="text-amber-700">Ret: {{ receipt.return_reason }}</div>
                      <span *ngIf="!receipt.discrepancy_reason && !receipt.rejection_reason && !receipt.return_reason" class="text-gray-400">—</span>
                    </td>
                    <td class="py-2 px-2 text-gray-500">{{ receipt.createdByUser?.full_name || '—' }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p *ngIf="!line.receipts?.length" class="text-xs text-gray-500">No goods received yet for this line.</p>
          </div>

          <div *ngIf="!(logsData()?.lines || []).length" class="text-center py-6 text-gray-500 text-sm">
            No line items found.
          </div>

          <div class="flex justify-end pt-2 border-t border-gray-200">
            <button type="button" (click)="closeLogsModal()"
                    class="px-4 py-2 border border-gray-200 rounded-lg hover:bg-gray-50 font-semibold text-xs">Close</button>
          </div>
        </div>
      </div>

      <!-- Create / Edit Modal -->
      <div *ngIf="showModal()" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
        <div class="w-full max-w-5xl p-6 rounded-2xl bg-white border border-gray-200 shadow-sm space-y-6 max-h-[90vh]"
             [class.overflow-y-auto]="openLineDropdownIndex() === null && !isDropdownOpen()"
             [class.overflow-visible]="openLineDropdownIndex() !== null || isDropdownOpen()">
          <div class="flex items-center justify-between border-b border-gray-200 pb-3">
            <h3 class="font-bold text-lg text-gray-900">
              {{ isEditMode() ? 'Modify PO: ' + poNumber : 'Create Purchase Order' }}
            </h3>
            <button (click)="closeModal()" class="text-gray-500 hover:text-white text-lg">✕</button>
          </div>

          <form (ngSubmit)="onSubmit()" class="space-y-6 text-xs">
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label class="block text-gray-500 mb-1.5 font-semibold">Select Vendor</label>
                <select [(ngModel)]="vendorId" name="vendorId" required (change)="onVendorChange()"
                        class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none text-gray-900 focus:border-emerald-500">
                  <option value="">Choose Supplier</option>
                  <option *ngFor="let v of vendorsList()" [value]="v.id">{{ v.vendor_name }} ({{ v.vendor_code }})</option>
                </select>
              </div>
              <div>
                <label class="block text-gray-500 mb-1.5 font-semibold">PO Date</label>
                <input type="date" [(ngModel)]="poDate" name="poDate" required
                       class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none text-gray-900 font-mono text-center">
              </div>
              <div>
                <label class="block text-gray-500 mb-1.5 font-semibold">Remarks</label>
                <input type="text" [(ngModel)]="remarks" name="remarks" placeholder="Optional notes"
                       class="w-full p-2.5 rounded-lg bg-white border border-gray-200 outline-none text-gray-900">
              </div>
            </div>

            <div class="space-y-3">
              <div class="border-b border-slate-900 pb-2 flex items-center justify-between">
                <div>
                  <h4 class="font-bold text-gray-900">Vendor Items</h4>
                  <p class="text-[10px] text-gray-500 mt-1">Items from this vendor's price list appear below with default rates. Remove lines you don't need for this PO.</p>
                </div>
                <button *ngIf="vendorId" type="button" (click)="showAddRow.set(true)"
                        class="px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/45 text-emerald-450 font-bold text-xs flex items-center gap-1.5 transition-all border border-emerald-500/20">
                  <span>➕</span> Add Item
                </button>
              </div>

              <!-- Temporary New Item Row (Placed above the scrollable list container to avoid clipping) -->
              <div *ngIf="showAddRow()"
                   class="p-4 rounded-xl border border-dashed border-emerald-300 bg-emerald-50/50 space-y-3 relative">
                <button type="button" (click)="showAddRow.set(false); resetNewItem()"
                        class="absolute top-2 right-2 text-gray-500 hover:text-gray-700 text-base font-bold" title="Cancel">✕</button>

                <div class="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                  <div class="sm:col-span-3 relative item-dropdown-container">
                    <label class="block text-gray-500 text-[10px] mb-1 font-semibold">Select Item</label>
                    <div class="relative">
                      <button type="button" (click)="toggleAddDropdown(); $event.stopPropagation()"
                              class="w-full p-2 rounded-lg bg-white border border-gray-200 text-left text-xs text-gray-900 flex justify-between items-center outline-none focus:border-emerald-500 min-h-[38px]">
                        <span *ngIf="newItem().item_id">
                          <div class="font-semibold text-gray-900">{{ newItem().item_name }}</div>
                          <div class="text-[9px] font-mono text-gray-500">{{ newItem().short_code || newItem().item_code }}</div>
                        </span>
                        <span *ngIf="!newItem().item_id" class="text-gray-500">Search & Select Item...</span>
                        <span class="text-gray-500 text-[10px]">▼</span>
                      </button>

                      <div *ngIf="isDropdownOpen()"
                           class="absolute z-[60] left-0 right-0 top-full mt-1 p-2 rounded-xl bg-white border border-gray-200 shadow-xl space-y-2 max-h-56 overflow-y-auto"
                           (click)="$event.stopPropagation()">
                        <input type="text"
                               [ngModel]="dropdownSearchQuery()"
                               (ngModelChange)="dropdownSearchQuery.set($event)"
                               name="dropdownSearch"
                               placeholder="🔍 Search item by name/code..."
                               class="w-full px-2.5 py-1.5 rounded-lg bg-white border border-gray-200 text-[11px] outline-none text-gray-900 focus:border-emerald-500"
                               (click)="$event.stopPropagation()">

                        <div class="space-y-0.5">
                          <button type="button" *ngFor="let item of filteredCatalogItems()"
                                  (click)="selectDropdownItem(item); $event.stopPropagation()"
                                  class="w-full p-2 text-left hover:bg-emerald-50 rounded-lg text-[11px] text-gray-900 transition-all flex flex-col border border-transparent hover:border-emerald-100">
                            <span class="font-semibold">{{ item.item_name }}</span>
                            <span class="text-[9px] font-mono text-gray-500">{{ item.short_code || item.item_code }}</span>
                          </button>
                          <div *ngIf="!filteredCatalogItems().length" class="text-center py-2 text-gray-500 text-[10px]">
                            No items found
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div class="sm:col-span-1">
                    <label class="block text-gray-500 text-[10px] mb-1">Unit</label>
                    <input type="text" [value]="newItem().unit_short || 'N/A'" readonly
                           class="w-full p-2 rounded-lg bg-white border border-gray-200 text-gray-500 text-center text-xs">
                  </div>

                  <div class="sm:col-span-1">
                    <label class="block text-gray-500 text-[10px] mb-1">Quantity</label>
                    <input type="number" step="1" [(ngModel)]="newItem().quantity" name="new_qty"
                           (ngModelChange)="calculateNewItemTotals()" required
                           class="w-full p-2 rounded-lg bg-white border border-gray-200 text-gray-900 font-mono text-center text-xs">
                  </div>

                  <div class="sm:col-span-1.5">
                    <label class="block text-gray-500 text-[10px] mb-1">Price (₹)</label>
                    <input type="number" step="0.01" [(ngModel)]="newItem().current_purchase_price" name="new_price"
                           (ngModelChange)="calculateNewItemTotals()" required
                           class="w-full p-2 rounded-lg bg-white border border-gray-200 text-gray-900 font-mono text-right text-xs">
                  </div>

                  <div class="sm:col-span-1.5">
                    <label class="block text-gray-500 text-[10px] mb-1">Last Bought</label>
                    <div class="p-2 text-right font-mono text-gray-500 text-xs">₹{{ newItem().last_purchase_price | number:'1.2-2' }}</div>
                  </div>

                  <div class="sm:col-span-1.5">
                    <label class="block text-gray-500 text-[10px] mb-1">GST</label>
                    <div *ngIf="newItem().item_has_gst" class="space-y-1">
                      <label class="flex items-center gap-1.5 cursor-pointer">
                        <input type="checkbox" [(ngModel)]="newItem().gst_applicable" name="new_gst"
                               (ngModelChange)="calculateNewItemTotals()" class="accent-emerald-500">
                        <span class="text-emerald-450 font-semibold text-[10px]">GST</span>
                      </label>
                      <div *ngIf="newItem().gst_applicable" class="text-[9px] text-gray-500 font-mono">
                        {{ newItem().gst_percentage }}%
                      </div>
                    </div>
                    <span *ngIf="!newItem().item_has_gst" class="text-slate-600 text-[10px]">No GST</span>
                  </div>

                  <div class="sm:col-span-1.5 text-right">
                    <label class="block text-emerald-405 text-[10px] mb-1 font-bold">Line Total</label>
                    <div class="font-mono text-xs font-bold text-emerald-450">₹{{ newItem().grand_total | number:'1.2-2' }}</div>
                  </div>

                  <div class="sm:col-span-1 text-right">
                    <button type="button" (click)="addNewItemToLines()"
                            class="w-full py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-lg shadow-md transition-all">
                      Add
                    </button>
                  </div>
                </div>

                <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label class="block text-gray-500 text-[10px] mb-1 font-semibold">Thickness</label>
                    <input type="number" step="0.01" min="0.01" [(ngModel)]="newItem().thickness" name="new_thickness"
                           class="w-full p-2 rounded-lg bg-white border border-gray-200 text-gray-900 font-mono text-xs">
                  </div>
                  <div>
                    <label class="block text-gray-500 text-[10px] mb-1 font-semibold">Unit</label>
                    <select [(ngModel)]="newItem().thickness_unit" name="new_thickness_unit"
                            class="w-full p-2 rounded-lg bg-white border border-gray-200 text-gray-900 text-xs">
                      <option value="mm">mm</option>
                      <option value="cm">cm</option>
                      <option value="inch">inch</option>
                    </select>
                  </div>
                  <div>
                    <label class="block text-gray-500 text-[10px] mb-1 font-semibold">Length (mm)</label>
                    <input type="number" min="1" step="1" [(ngModel)]="newItem().length_mm" name="new_length"
                           class="w-full p-2 rounded-lg bg-white border border-gray-200 text-gray-900 font-mono text-xs">
                  </div>
                  <div>
                    <label class="block text-gray-500 text-[10px] mb-1 font-semibold">Width (mm)</label>
                    <input type="number" min="1" step="1" [(ngModel)]="newItem().width_mm" name="new_width"
                           class="w-full p-2 rounded-lg bg-white border border-gray-200 text-gray-900 font-mono text-xs">
                  </div>
                </div>
              </div>

              <div class="space-y-3 pr-1">
                <div *ngFor="let item of lineItems(); let i = index"
                     class="p-4 rounded-xl border border-gray-200 bg-white space-y-3 relative overflow-visible">
                  <button type="button" (click)="removeLineItem(i); $event.stopPropagation()"
                          class="absolute top-2 right-2 z-30 w-7 h-7 flex items-center justify-center rounded-md bg-rose-50 text-rose-600 hover:bg-rose-600 hover:text-white text-sm font-bold shadow-sm border border-rose-200"
                          title="Remove from this PO">✕</button>

                  <div class="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                    <div class="sm:col-span-3 relative item-dropdown-container z-20">
                      <label class="block text-gray-500 text-[10px] mb-1 font-semibold">Item</label>
                      <div class="relative">
                        <button type="button" (click)="toggleLineDropdown(i); $event.stopPropagation()"
                                class="w-full p-2 rounded-lg bg-white border border-gray-200 text-left text-xs text-gray-900 flex justify-between items-center outline-none focus:border-emerald-500 min-h-[38px]">
                          <span>
                            <div class="font-semibold text-gray-900">{{ item.item_name }}</div>
                            <div class="text-[9px] font-mono text-gray-500">{{ item.short_code || item.item_code }}</div>
                          </span>
                          <span class="text-gray-500 text-[10px]">▼</span>
                        </button>

                        <div *ngIf="openLineDropdownIndex() === i"
                             class="absolute z-[60] left-0 right-0 top-full mt-1 p-2 rounded-xl bg-white border border-gray-200 shadow-xl space-y-2 max-h-56 overflow-y-auto"
                             (click)="$event.stopPropagation()">
                          <input type="text"
                                 [ngModel]="lineDropdownSearchQuery()"
                                 (ngModelChange)="lineDropdownSearchQuery.set($event)"
                                 [name]="'lineDropdownSearch_' + i"
                                 placeholder="🔍 Search item by name/code..."
                                 class="w-full px-2.5 py-1.5 rounded-lg bg-white border border-gray-200 text-[11px] outline-none text-gray-900 focus:border-emerald-500"
                                 (click)="$event.stopPropagation()">

                          <div class="space-y-0.5">
                            <button type="button" *ngFor="let option of filteredLineCatalogItems(i)"
                                    (click)="selectLineItem(i, option); $event.stopPropagation()"
                                    class="w-full p-2 text-left hover:bg-emerald-50 rounded-lg text-[11px] text-gray-900 transition-all flex flex-col border border-transparent hover:border-emerald-100">
                              <span class="font-semibold">{{ option.item_name }}</span>
                              <span class="text-[9px] font-mono text-gray-500">{{ option.short_code || option.item_code }}</span>
                            </button>
                            <div *ngIf="!filteredLineCatalogItems(i).length" class="text-center py-2 text-gray-500 text-[10px]">
                              No items found
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div class="sm:col-span-1">
                      <label class="block text-gray-500 text-[10px] mb-1">Unit</label>
                      <input type="text" [value]="item.unit_short || 'N/A'" readonly
                             class="w-full p-2 rounded-lg bg-white border border-gray-200 text-gray-500 text-center text-xs">
                    </div>

                    <div class="sm:col-span-1.5">
                      <label class="block text-gray-500 text-[10px] mb-1">Quantity</label>
                      <input type="number" step="1" [(ngModel)]="item.quantity" [name]="'qty_' + i"
                             (ngModelChange)="calculateLineTotals(i)" required
                             class="w-full p-2 rounded-lg bg-white border border-gray-200 text-gray-900 font-mono text-center text-xs">
                    </div>

                    <div class="sm:col-span-2">
                      <label class="block text-gray-500 text-[10px] mb-1">Current Price (₹)</label>
                      <input type="number" step="0.01" [(ngModel)]="item.current_purchase_price" [name]="'price_' + i"
                             (ngModelChange)="calculateLineTotals(i)" required
                             class="w-full p-2 rounded-lg bg-white border border-gray-200 text-gray-900 font-mono text-right text-xs">
                    </div>

                    <div class="sm:col-span-1.5">
                      <label class="block text-gray-500 text-[10px] mb-1">Last Bought</label>
                      <div class="p-2 text-right font-mono text-gray-500 text-xs">₹{{ item.last_purchase_price | number:'1.2-2' }}</div>
                    </div>

                    <div class="sm:col-span-2">
                      <label class="block text-gray-500 text-[10px] mb-1">GST</label>
                      <div *ngIf="item.item_has_gst" class="space-y-1">
                        <label class="flex items-center gap-2 cursor-pointer">
                          <input type="checkbox" [(ngModel)]="item.gst_applicable" [name]="'gst_' + i"
                                 (ngModelChange)="calculateLineTotals(i)" class="accent-emerald-500">
                          <span class="text-emerald-400 font-semibold">Apply GST</span>
                        </label>
                        <div *ngIf="item.gst_applicable" class="text-[9px] text-gray-500 font-mono">
                          {{ item.gst_percentage }}%
                          <span *ngIf="item.gst_type === 'IGST'"> IGST {{ item.igst_pct }}%</span>
                          <span *ngIf="item.gst_type !== 'IGST'"> CGST {{ item.cgst_pct }}% + SGST {{ item.sgst_pct }}%</span>
                        </div>
                      </div>
                      <span *ngIf="!item.item_has_gst" class="text-slate-600 text-[10px]">No GST</span>
                    </div>

                    <div class="sm:col-span-1 text-right">
                      <label class="block text-emerald-400 text-[10px] mb-1 font-bold">Line Total</label>
                      <div class="font-mono text-xs font-bold text-emerald-400">₹{{ item.grand_total | number:'1.2-2' }}</div>
                    </div>
                  </div>

                  <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 pr-8">
                    <div>
                      <label class="block text-gray-500 text-[10px] mb-1 font-semibold">Thickness</label>
                      <input type="number" step="0.01" min="0.01" [(ngModel)]="item.thickness" [name]="'th_' + i"
                             class="w-full p-2 rounded-lg bg-white border border-gray-200 text-gray-900 font-mono text-xs">
                    </div>
                    <div>
                      <label class="block text-gray-500 text-[10px] mb-1 font-semibold">Unit</label>
                      <select [(ngModel)]="item.thickness_unit" [name]="'tu_' + i"
                              class="w-full p-2 rounded-lg bg-white border border-gray-200 text-gray-900 text-xs">
                        <option value="mm">mm</option>
                        <option value="cm">cm</option>
                        <option value="inch">inch</option>
                      </select>
                    </div>
                    <div>
                      <label class="block text-gray-500 text-[10px] mb-1 font-semibold">Length (mm)</label>
                      <input type="number" min="1" step="1" [(ngModel)]="item.length_mm" [name]="'len_' + i"
                             class="w-full p-2 rounded-lg bg-white border border-gray-200 text-gray-900 font-mono text-xs">
                    </div>
                    <div>
                      <label class="block text-gray-500 text-[10px] mb-1 font-semibold">Width (mm)</label>
                      <input type="number" min="1" step="1" [(ngModel)]="item.width_mm" [name]="'wid_' + i"
                             class="w-full p-2 rounded-lg bg-white border border-gray-200 text-gray-900 font-mono text-xs">
                    </div>
                  </div>
                </div>
              </div>

              <p *ngIf="vendorId && !lineItems().length && !showAddRow()" class="text-gray-500 text-center py-4">No items added to this PO.</p>
              <p *ngIf="!vendorId" class="text-gray-500 text-center py-4">Select a vendor to load items.</p>
            </div>

            <div class="flex justify-end pt-4 border-t border-slate-900">
              <div class="w-64 space-y-2 text-right text-xs">
                <div class="flex justify-between text-gray-500">
                  <span>Subtotal:</span>
                  <span class="font-mono text-gray-900">₹{{ totalSubtotal | number:'1.2-2' }}</span>
                </div>
                <div class="flex justify-between text-gray-500">
                  <span>Total GST:</span>
                  <span class="font-mono text-gray-900">₹{{ totalGstAmount | number:'1.2-2' }}</span>
                </div>
                <div class="flex justify-between text-emerald-400 font-bold border-t border-gray-200 pt-2 text-sm">
                  <span>Grand Total:</span>
                  <span class="font-mono">₹{{ totalGrandTotal | number:'1.2-2' }}</span>
                </div>
              </div>
            </div>

            <div class="flex justify-end gap-3 pt-3 border-t border-slate-850">
              <button type="button" (click)="closeModal()" class="px-4 py-2 border border-gray-200 rounded-lg hover:bg-gray-50 font-semibold">Cancel</button>
              <button type="submit" class="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 rounded-lg font-bold text-white">Save Purchase Order</button>
            </div>
          </form>
        </div>
      </div>
    </div>
  `
})
export class PurchaseOrdersComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly notification = inject(NotificationService);
  private readonly dialogs = inject(DialogService);

  canCreate(): boolean {
    return this.auth.hasPermission('purchase_orders.create');
  }

  canEdit(): boolean {
    return this.auth.hasPermission('purchase_orders.edit');
  }

  canDelete(): boolean {
    return this.auth.hasPermission('purchase_orders.delete');
  }

  get canApprove() {
    return this.auth.hasPermission('po.approve');
  }

  async downloadPDF() {
    const data = document.getElementById('printable-po');
    if (!data) return;

    // Temporarily remove max-height and overflow limits so html2canvas captures the full un-scrolled element
    const originalMaxHeight = data.style.maxHeight;
    const originalOverflow = data.style.overflow;
    
    data.style.maxHeight = 'none';
    data.style.overflow = 'visible';

    // Wait for the styles to apply
    await new Promise(resolve => setTimeout(resolve, 100));

    try {
      const canvas = await html2canvas(data, { scale: 2, useCORS: true });
      const imgWidth = 210; // A4 width in mm
      const pageHeight = 297; // A4 height in mm
      const imgHeight = canvas.height * imgWidth / canvas.width;
      let heightLeft = imgHeight;
      
      const doc = new jsPDF('p', 'mm');
      let position = 0;
      
      const imgData = canvas.toDataURL('image/png');
      doc.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;
      
      while (heightLeft > 0) {
        position = heightLeft - imgHeight;
        doc.addPage();
        doc.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
        heightLeft -= pageHeight;
      }
      
      doc.save(`PO-${this.selectedPODetails()?.po_number || 'Document'}.pdf`);
    } catch (err) {
      console.error('Error generating PDF:', err);
      this.notification.error('Failed to generate PDF');
    } finally {
      data.style.maxHeight = originalMaxHeight;
      data.style.overflow = originalOverflow;
    }
  }

  canView(): boolean {
    return this.auth.hasPermission('purchase_orders.view');
  }

  canReceive(): boolean {
    return this.auth.hasPermission('purchase_orders.edit')
      || this.auth.hasPermission('purchase_orders.create')
      || this.auth.hasPermission('sheet_inventory.manage');
  }

  purchaseOrders = signal<any[]>([]);
  vendorsList = signal<any[]>([]);
  materialsList = signal<any[]>([]);
  total = signal(0);
  pageIndex = signal(0);
  pageSize = signal(25);
  readonly pageSizeOptions = [5, 10, 25, 50];
  showReceiveModal = signal(false);
  receivePo = signal<any | null>(null);
  receiveLines = signal<any[]>([]);
  showLogsModal = signal(false);
  logsData = signal<any | null>(null);

  searchQuery = '';
  vendorFilter = '';
  fromDate = '';
  toDate = '';

  selectedPODetails = signal<any | null>(null);
  showModal = signal<boolean>(false);
  isEditMode = signal<boolean>(false);
  selectedPOId: number | null = null;
  poNumber = '';

  vendorId = '';
  poDate = '';
  remarks = '';
  lineItems = signal<POLineItem[]>([]);

  vendorCatalogItems = signal<any[]>([]);
  showAddRow = signal<boolean>(false);
  dropdownSearchQuery = signal<string>('');
  isDropdownOpen = signal<boolean>(false);
  openLineDropdownIndex = signal<number | null>(null);
  lineDropdownSearchQuery = signal<string>('');

  newItem = signal<POLineItem>({
    item_id: 0,
    item_name: '',
    item_code: '',
    short_code: '',
    unit_id: 0,
    unit_short: '',
    quantity: 1,
    thickness: 1.5,
    thickness_unit: 'mm',
    length_mm: 2500,
    width_mm: 1250,
    last_purchase_price: 0,
    current_purchase_price: 0,
    item_has_gst: false,
    gst_applicable: false,
    gst_percentage: 0,
    cgst_pct: 0,
    sgst_pct: 0,
    igst_pct: 0,
    amount: 0,
    cgst_amount: 0,
    sgst_amount: 0,
    igst_amount: 0,
    total_gst: 0,
    grand_total: 0
  });

  totalSubtotal = 0;
  totalGstAmount = 0;
  totalGrandTotal = 0;

  ngOnInit() {
    this.loadPOs();
    this.loadVendors();
    this.loadMaterials();
  }

  loadPOs() {
    const params: any = {
      page: this.pageIndex() + 1,
      limit: this.pageSize(),
    };
    if (this.searchQuery) params.search = this.searchQuery;
    if (this.vendorFilter) params.vendor_id = this.vendorFilter;
    if (this.fromDate) params.from_date = this.fromDate;
    if (this.toDate) params.to_date = this.toDate;

    this.api.get<any>('purchase-orders', params).subscribe({
      next: (res) => {
        this.purchaseOrders.set(res.purchaseOrders || []);
        this.total.set(res.total ?? 0);
        this.pageIndex.set(Math.max(0, (res.page ?? 1) - 1));
        this.pageSize.set(res.limit ?? this.pageSize());
      },
      error: () => this.notification.error('Failed to load purchase orders.')
    });
  }

  onFiltersChange() {
    this.pageIndex.set(0);
    this.loadPOs();
  }

  onPageChange(event: PageEvent) {
    this.pageIndex.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
    this.loadPOs();
  }

  loadVendors() {
    this.api.get<any>('vendors', { limit: 200 }).subscribe({
      next: (res) => this.vendorsList.set(res.vendors || []),
      error: (err) => console.error('Failed to load vendors', err)
    });
  }

  loadMaterials() {
    this.api.get<any>('materials', { limit: 200 }).subscribe({
      next: (res) => this.materialsList.set(res.materials || []),
      error: (err) => console.error('Failed to load materials', err)
    });
  }

  viewPODetails(id: number) {
    this.api.get<any>(`purchase-orders/${id}`).subscribe({
      next: (res) => this.selectedPODetails.set(res),
      error: () => this.notification.error('Failed to load PO details.')
    });
  }

  totalOrderedQty(po: any): number {
    if (!po?.items?.length) return 0;
    return po.items.reduce((sum: number, item: any) => sum + (parseFloat(item.quantity) || 0), 0);
  }

  resolveMaterial(item: any): { id: number | null; name: string } {
    const itemName = String(item.item_name || item.item?.item_name || '').trim();
    const linkedId = item.item?.material_id ?? item.item?.material?.id ?? null;
    const linkedName = item.item?.material?.material_name || '';
    const materials = this.materialsList();

    if (linkedId != null && linkedId !== '') {
      const linked = materials.find((m) => Number(m.id) === Number(linkedId));
      return {
        id: Number(linkedId),
        name: linked?.material_name || linkedName || itemName,
      };
    }

    const nameKey = itemName.toLowerCase();
    const shortCode = String(item.item?.short_code || '').trim().toLowerCase();

    const exactName = materials.find(
      (m) => String(m.material_name || '').trim().toLowerCase() === nameKey
    );
    if (exactName) return { id: Number(exactName.id), name: exactName.material_name };

    const exactShort = materials.find(
      (m) => String(m.material_name || '').trim().toLowerCase() === shortCode
    );
    if (exactShort) return { id: Number(exactShort.id), name: exactShort.material_name };

    const prefix = materials.find((m) => {
      const matName = String(m.material_name || '').trim().toLowerCase();
      return matName && (nameKey === matName || nameKey.startsWith(`${matName} `) || nameKey.startsWith(matName));
    });
    if (prefix) return { id: Number(prefix.id), name: prefix.material_name };

    const contains = materials.find((m) => {
      const matName = String(m.material_name || '').trim().toLowerCase();
      return matName.length >= 2 && nameKey.includes(matName);
    });
    if (contains) return { id: Number(contains.id), name: contains.material_name };

    return { id: null, name: itemName };
  }

  openReceiveModal(po: any) {
    const openWithMaterials = () => {
      this.api.get<any>(`purchase-orders/${po.id}`).subscribe({
        next: (fullPo) => {
          const lines = (fullPo.items || [])
            .map((item: any) => {
              const ordered = parseFloat(item.quantity) || 0;
              const already = parseFloat(item.quantity_received) || 0;
              const already_accepted = parseFloat(item.quantity_accepted) || 0;
              const remaining = Math.max(0, Math.round((ordered - already_accepted) * 1000) / 1000);
              const material = this.resolveMaterial(item);
              const thickness = item.thickness != null ? Number(item.thickness) : 1.5;
              const thicknessUnit = item.thickness_unit || 'mm';
              const lengthMm = item.length_mm != null ? Number(item.length_mm) : 2500;
              const widthMm = item.width_mm != null ? Number(item.width_mm) : 1250;
              return {
                purchase_order_item_id: item.id,
                item_name: item.item_name,
                ordered,
                already_received: already,
                already_accepted: already_accepted,
                remaining,
                selected: remaining > 0 && !item.receive_closed,
                material_id: material.id,
                material_name: material.name,
                ordered_thickness: thickness,
                ordered_thickness_unit: thicknessUnit,
                ordered_length_mm: lengthMm,
                ordered_width_mm: widthMm,
                thickness,
                thickness_unit: thicknessUnit,
                length_mm: lengthMm,
                width_mm: widthMm,
                quantity: remaining,
                quantity_accepted: remaining,
                quantity_rejected: 0,
                quantity_returned: 0,
                rejection_reason: '',
                return_reason: '',
                is_final: false,
                discrepancy_reason: '',
                receive_closed: !!item.receive_closed,
              };
            })
            .filter((line: any) => !line.receive_closed && line.remaining > 0);

          if (!lines.length) {
            this.notification.error('Nothing left to receive on this PO.');
            return;
          }

          this.receivePo.set(fullPo);
          this.receiveLines.set(lines);
          this.selectedPODetails.set(null);
          this.showReceiveModal.set(true);
        },
        error: () => this.notification.error('Failed to load PO for receive.'),
      });
    };

    if (this.materialsList().length) {
      openWithMaterials();
      return;
    }

    this.api.get<any>('materials', { limit: 200 }).subscribe({
      next: (res) => {
        this.materialsList.set(res.materials || []);
        openWithMaterials();
      },
      error: () => {
        this.notification.error('Failed to load materials.');
        openWithMaterials();
      },
    });
  }

  closeReceiveModal() {
    this.showReceiveModal.set(false);
    this.receivePo.set(null);
    this.receiveLines.set([]);
  }

  openLogsModal(po: any) {
    this.api.get<any>(`purchase-orders/${po.id}/logs`).subscribe({
      next: (res) => {
        this.logsData.set(res);
        this.showLogsModal.set(true);
      },
      error: () => this.notification.error('Failed to load PO logs.'),
    });
  }

  closeLogsModal() {
    this.showLogsModal.set(false);
    this.logsData.set(null);
  }

  needsReceiveReason(line: any): boolean {
    const acceptedQty = Number(line.quantity_accepted) || 0;
    const remaining = Number(line.remaining) || 0;
    const newTotalAccepted = (Number(line.already_accepted) || 0) + acceptedQty;
    const ordered = Number(line.ordered) || 0;
    const isFinal = !!line.is_final || acceptedQty >= remaining || newTotalAccepted >= ordered;
    const isMore = acceptedQty > remaining + 0.0001;
    const isLessFinal = isFinal && newTotalAccepted + 0.0001 < ordered;
    const sizeChanged =
      Number(line.thickness) !== Number(line.ordered_thickness)
      || String(line.thickness_unit || 'mm') !== String(line.ordered_thickness_unit || 'mm')
      || Number(line.length_mm) !== Number(line.ordered_length_mm)
      || Number(line.width_mm) !== Number(line.ordered_width_mm);
    return isMore || isLessFinal || sizeChanged;
  }

  getReceiveReasonLabel(line: any): { label: string, placeholder: string } {
    const acceptedQty = Number(line.quantity_accepted) || 0;
    const remaining = Number(line.remaining) || 0;
    if (acceptedQty > remaining + 0.0001) {
      return { label: 'Over-receiving Reason', placeholder: 'Why are you accepting more than ordered?' };
    }
    const newTotalAccepted = (Number(line.already_accepted) || 0) + acceptedQty;
    const ordered = Number(line.ordered) || 0;
    const isFinal = !!line.is_final || acceptedQty >= remaining || newTotalAccepted >= ordered;
    if (isFinal && newTotalAccepted + 0.0001 < ordered) {
      return { label: 'Short-receiving Reason', placeholder: 'Why are you closing this PO short of ordered quantity?' };
    }
    return { label: 'Size Discrepancy Reason', placeholder: 'Why size differs from ordered...' };
  }

  submitReceive() {
    const po = this.receivePo();
    if (!po) return;

    const selected = this.receiveLines().filter((line) => line.selected);
    if (!selected.length) {
      this.notification.error('Select at least one line to receive.');
      return;
    }

    for (const line of selected) {
      if (!line.material_id) {
        this.notification.error(`Select material for ${line.item_name}.`);
        return;
      }
      if (!line.thickness || line.thickness <= 0) {
        this.notification.error(`Enter thickness for ${line.item_name}.`);
        return;
      }
      if (!line.length_mm || !line.width_mm) {
        this.notification.error(`Enter sheet size for ${line.item_name}.`);
        return;
      }
      if (!line.quantity || line.quantity <= 0) {
        this.notification.error(`Enter receive qty for ${line.item_name}.`);
        return;
      }

      const recvQty = Number(line.quantity) || 0;
      const accQty = Number(line.quantity_accepted) || 0;
      const rejQty = Number(line.quantity_rejected) || 0;
      const retQty = Number(line.quantity_returned) || 0;

      if (accQty < 0 || rejQty < 0 || retQty < 0) {
        this.notification.error(`Quantities cannot be negative for ${line.item_name}.`);
        return;
      }

      if (Math.abs((accQty + rejQty + retQty) - recvQty) > 0.001) {
        this.notification.error(`Accepted + Undelivered + Returned must equal Received quantity for ${line.item_name}.`);
        return;
      }

      if (rejQty > 0) {
        if (!line.rejection_reason) {
          this.notification.error(`Undelivered reason is required for ${line.item_name}.`);
          return;
        }
        if (line.rejection_reason === 'Other' && !String(line.custom_rejection_reason || '').trim()) {
          this.notification.error(`Custom undelivered reason is required for ${line.item_name}.`);
          return;
        }
      }

      if (retQty > 0) {
        if (!line.return_reason) {
          this.notification.error(`Return reason is required for ${line.item_name}.`);
          return;
        }
        if (line.return_reason === 'Other' && !String(line.custom_return_reason || '').trim()) {
          this.notification.error(`Custom return reason is required for ${line.item_name}.`);
          return;
        }
      }

      if (this.needsReceiveReason(line) && !String(line.discrepancy_reason || '').trim()) {
        this.notification.error(`Enter reason for more/less/size change on ${line.item_name}.`);
        return;
      }
    }

    const payload = {
      lines: selected.map((line) => ({
        purchase_order_item_id: line.purchase_order_item_id,
        material_id: line.material_id,
        thickness: line.thickness,
        thickness_unit: line.thickness_unit,
        length_mm: line.length_mm,
        width_mm: line.width_mm,
        quantity: line.quantity,
        quantity_accepted: line.quantity_accepted || 0,
        quantity_rejected: line.quantity_rejected || 0,
        quantity_returned: line.quantity_returned || 0,
        rejection_reason: line.rejection_reason === 'Other' ? String(line.custom_rejection_reason || '').trim() : (line.rejection_reason || null),
        return_reason: line.return_reason === 'Other' ? String(line.custom_return_reason || '').trim() : (line.return_reason || null),
        is_final: !!line.is_final,
        discrepancy_reason: String(line.discrepancy_reason || '').trim() || null,
      })),
    };

    this.api.post(`purchase-orders/${po.id}/receive`, payload).subscribe({
      next: () => {
        this.notification.success('Goods received. Sheet inventory updated.');
        this.closeReceiveModal();
        this.loadPOs();
      },
      error: (err) => this.notification.error(err.error?.error || 'Failed to receive goods.'),
    });
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent) {
    const target = event.target as HTMLElement;
    if (!target.closest('.item-dropdown-container')) {
      this.isDropdownOpen.set(false);
      this.openLineDropdownIndex.set(null);
    }
  }

  toggleAddDropdown() {
    this.openLineDropdownIndex.set(null);
    this.isDropdownOpen.update((open) => !open);
  }

  toggleLineDropdown(index: number) {
    this.isDropdownOpen.set(false);
    this.lineDropdownSearchQuery.set('');
    this.openLineDropdownIndex.update((current) => (current === index ? null : index));
  }

  filteredCatalogItems() {
    const search = this.dropdownSearchQuery().toLowerCase().trim();
    const currentItemIds = this.lineItems().map(item => item.item_id);
    return this.vendorCatalogItems().filter(item => {
      if (currentItemIds.includes(item.item_id)) {
        return false;
      }
      if (!search) {
        return true;
      }
      return (item.item_name || '').toLowerCase().includes(search) || 
             (item.item_code || '').toLowerCase().includes(search) ||
             (item.short_code || '').toLowerCase().includes(search);
    });
  }

  filteredLineCatalogItems(lineIndex: number) {
    const search = this.lineDropdownSearchQuery().toLowerCase().trim();
    const currentLine = this.lineItems()[lineIndex];
    const usedIds = this.lineItems()
      .filter((_, i) => i !== lineIndex)
      .map((item) => item.item_id);

    return this.vendorCatalogItems().filter((item) => {
      if (usedIds.includes(item.item_id)) {
        return false;
      }
      // Always include the currently selected item in this line
      if (currentLine && item.item_id === currentLine.item_id) {
        return !search
          || (item.item_name || '').toLowerCase().includes(search)
          || (item.item_code || '').toLowerCase().includes(search)
          || (item.short_code || '').toLowerCase().includes(search);
      }
      if (!search) {
        return true;
      }
      return (item.item_name || '').toLowerCase().includes(search)
        || (item.item_code || '').toLowerCase().includes(search)
        || (item.short_code || '').toLowerCase().includes(search);
    });
  }

  selectLineItem(lineIndex: number, catalogItem: any) {
    const existing = this.lineItems()[lineIndex];
    const qty = existing?.quantity > 0 ? existing.quantity : 1;
    const updated = this.buildLineFromCatalog(catalogItem);
    updated.quantity = qty;
    if (existing) {
      updated.thickness = existing.thickness || updated.thickness;
      updated.thickness_unit = existing.thickness_unit || updated.thickness_unit;
      updated.length_mm = existing.length_mm || updated.length_mm;
      updated.width_mm = existing.width_mm || updated.width_mm;
    }
    this.calculateLineTotalsForLine(updated);

    this.lineItems.update((items) =>
      items.map((item, i) => (i === lineIndex ? updated : item))
    );
    this.recomputeHeaderTotals();
    this.openLineDropdownIndex.set(null);
    this.lineDropdownSearchQuery.set('');
  }

  selectDropdownItem(item: any) {
    const defaultPrice = this.resolveDefaultPrice(item);
    const last = parseFloat(item.last_purchase_price) || 0;
    this.newItem.update(current => {
      const updated = {
        ...current,
        item_id: item.item_id,
        item_name: item.item_name,
        item_code: item.item_code,
        short_code: item.short_code,
        unit_id: item.unit_id,
        unit_short: item.unit?.short_name || '',
        last_purchase_price: last,
        current_purchase_price: defaultPrice,
        item_has_gst: item.gst_applicable,
        gst_applicable: item.gst_applicable,
        gst_type: item.gst_type,
        gst_percentage: parseFloat(item.gst_percentage) || 0,
        cgst_pct: parseFloat(item.cgst_pct) || 0,
        sgst_pct: parseFloat(item.sgst_pct) || 0,
        igst_pct: parseFloat(item.igst_pct) || 0,
      };
      this.calculateLineTotalsForLine(updated);
      return updated;
    });
    this.isDropdownOpen.set(false);
  }

  resolveDefaultPrice(item: any): number {
    const defaultPrice = parseFloat(item.default_purchase_price);
    if (!Number.isNaN(defaultPrice) && defaultPrice > 0) return defaultPrice;
    const listPrice = parseFloat(item.list_price);
    if (!Number.isNaN(listPrice) && listPrice > 0) return listPrice;
    const last = parseFloat(item.last_purchase_price);
    return !Number.isNaN(last) && last > 0 ? last : 0;
  }

  calculateNewItemTotals() {
    this.calculateLineTotalsForLine(this.newItem());
  }

  addNewItemToLines() {
    const item = this.newItem();
    if (!item.item_id) {
      this.notification.error('Please select an item first.');
      return;
    }
    if (item.quantity <= 0) {
      this.notification.error('Quantity must be greater than 0.');
      return;
    }
    if (item.current_purchase_price < 0) {
      this.notification.error('Price cannot be negative.');
      return;
    }
    if (!item.thickness || item.thickness <= 0) {
      this.notification.error('Thickness is required.');
      return;
    }
    if (!item.length_mm || !item.width_mm || item.length_mm <= 0 || item.width_mm <= 0) {
      this.notification.error('Length and Width are required.');
      return;
    }

    this.calculateLineTotalsForLine(item);
    this.lineItems.update(items => [...items, { ...item }]);
    this.recomputeHeaderTotals();

    this.resetNewItem();
    this.showAddRow.set(false);
  }

  resetNewItem() {
    this.newItem.set({
      item_id: 0,
      item_name: '',
      item_code: '',
      short_code: '',
      unit_id: 0,
      unit_short: '',
      quantity: 1,
      thickness: 1.5,
      thickness_unit: 'mm',
      length_mm: 2500,
      width_mm: 1250,
      last_purchase_price: 0,
      current_purchase_price: 0,
      item_has_gst: false,
      gst_applicable: false,
      gst_percentage: 0,
      cgst_pct: 0,
      sgst_pct: 0,
      igst_pct: 0,
      amount: 0,
      cgst_amount: 0,
      sgst_amount: 0,
      igst_amount: 0,
      total_gst: 0,
      grand_total: 0
    });
    this.dropdownSearchQuery.set('');
    this.isDropdownOpen.set(false);
  }

  openCreateModal() {
    this.isEditMode.set(false);
    this.selectedPOId = null;
    this.poNumber = '';
    this.vendorId = '';
    this.poDate = new Date().toISOString().split('T')[0];
    this.remarks = '';
    this.lineItems.set([]);
    this.vendorCatalogItems.set([]);
    this.resetNewItem();
    this.showAddRow.set(false);
    this.openLineDropdownIndex.set(null);
    this.lineDropdownSearchQuery.set('');
    this.recomputeHeaderTotals();
    this.showModal.set(true);
  }

  openEditModal(po: any) {
    this.api.get<any>(`purchase-orders/${po.id}`).subscribe({
      next: (fullPo) => {
        this.isEditMode.set(true);
        this.selectedPOId = po.id;
        this.poNumber = fullPo.po_number;
        this.vendorId = fullPo.vendor_id;
        this.poDate = fullPo.po_date;
        this.remarks = fullPo.remarks || '';

        this.api.get<any>('items/for-vendor-po', { vendor_id: fullPo.vendor_id }).subscribe({
          next: (catalog) => {
            const catalogItems = catalog.items || [];
            this.vendorCatalogItems.set(catalogItems);
            this.resetNewItem();
            this.showAddRow.set(false);
            this.lineItems.set((fullPo.items || []).map((itm: any) => {
              const cat = catalogItems.find((c: any) => c.item_id === itm.item_id);
              const itemHasGst = cat?.gst_applicable ?? false;
              return {
                item_id: itm.item_id,
                item_name: itm.item_name,
                item_code: cat?.item_code || itm.item?.item_code,
                short_code: cat?.short_code || itm.item?.short_code,
                unit_id: itm.unit_id,
                unit_short: itm.unit?.short_name,
                quantity: parseFloat(itm.quantity),
                thickness: itm.thickness != null ? Number(itm.thickness) : 1.5,
                thickness_unit: itm.thickness_unit || 'mm',
                length_mm: itm.length_mm != null ? Number(itm.length_mm) : 2500,
                width_mm: itm.width_mm != null ? Number(itm.width_mm) : 1250,
                last_purchase_price: parseFloat(itm.last_purchase_price),
                current_purchase_price: parseFloat(itm.current_purchase_price),
                item_has_gst: itemHasGst,
                gst_applicable: itm.gst_applicable,
                gst_type: cat?.gst_type,
                gst_percentage: parseFloat(itm.gst_percentage),
                cgst_pct: parseFloat(itm.cgst_pct),
                sgst_pct: parseFloat(itm.sgst_pct),
                igst_pct: parseFloat(itm.igst_pct),
                amount: parseFloat(itm.amount),
                cgst_amount: parseFloat(itm.cgst_amount),
                sgst_amount: parseFloat(itm.sgst_amount),
                igst_amount: parseFloat(itm.igst_amount),
                total_gst: parseFloat(itm.total_gst),
                grand_total: parseFloat(itm.grand_total),
              };
            }));
            this.recomputeHeaderTotals();
            this.showModal.set(true);
          },
          error: () => this.notification.error('Failed to load vendor items.')
        });
      },
      error: () => this.notification.error('Failed to load PO for editing.')
    });
  }

  closeModal() {
    this.showModal.set(false);
  }

  onVendorChange() {
    if (!this.vendorId) {
      this.lineItems.set([])
      this.vendorCatalogItems.set([]);
      this.resetNewItem();
      this.showAddRow.set(false);
      this.openLineDropdownIndex.set(null);
      this.recomputeHeaderTotals();
      return;
    }
    if (this.isEditMode()) {
      return;
    }
    this.loadVendorLineItems();
  }

  loadVendorLineItems() {
    this.api.get<any>('items/for-vendor-po', { vendor_id: this.vendorId }).subscribe({
      next: (res) => {
        const catalog = res.items || [];
        this.vendorCatalogItems.set(catalog);
        if (catalog.length > 0) {
          this.lineItems.set([this.buildLineFromCatalog(catalog[0])]);
        } else {
          this.lineItems.set([]);
        }
        this.resetNewItem();
        this.showAddRow.set(false);
        this.recomputeHeaderTotals();
      },
      error: () => this.notification.error('Failed to load vendor items.')
    });
  }

  buildLineFromCatalog(data: any): POLineItem {
    const last = parseFloat(data.last_purchase_price) || 0;
    const defaultPrice = this.resolveDefaultPrice(data);
    const line: POLineItem = {
      item_id: data.item_id,
      item_name: data.item_name,
      item_code: data.item_code,
      short_code: data.short_code,
      unit_id: data.unit_id,
      unit_short: data.unit?.short_name,
      quantity: 1,
      thickness: 1.5,
      thickness_unit: 'mm',
      length_mm: 2500,
      width_mm: 1250,
      last_purchase_price: last,
      current_purchase_price: defaultPrice,
      item_has_gst: data.gst_applicable,
      gst_applicable: data.gst_applicable,
      gst_type: data.gst_type,
      gst_percentage: parseFloat(data.gst_percentage) || 0,
      cgst_pct: parseFloat(data.cgst_pct) || 0,
      sgst_pct: parseFloat(data.sgst_pct) || 0,
      igst_pct: parseFloat(data.igst_pct) || 0,
      amount: 0,
      cgst_amount: 0,
      sgst_amount: 0,
      igst_amount: 0,
      total_gst: 0,
      grand_total: 0,
    };
    this.calculateLineTotalsForLine(line);
    return line;
  }

  removeLineItem(index: number) {
    this.lineItems.update(items => items.filter((_, i) => i !== index));
    this.recomputeHeaderTotals();
  }

  calculateLineTotals(index: number) {
    this.calculateLineTotalsForLine(this.lineItems()[index]);
    this.recomputeHeaderTotals();
  }

  calculateLineTotalsForLine(line: POLineItem) {
    const qty = parseFloat(String(line.quantity)) || 0;
    const price = parseFloat(String(line.current_purchase_price)) || 0;
    const amount = this.roundToTwo(qty * price);
    line.amount = amount;

    const applyGst = line.item_has_gst && line.gst_applicable;

    if (applyGst) {
      line.cgst_amount = this.roundToTwo(amount * (line.cgst_pct / 100));
      line.sgst_amount = this.roundToTwo(amount * (line.sgst_pct / 100));
      line.igst_amount = this.roundToTwo(amount * (line.igst_pct / 100));
      line.total_gst = this.roundToTwo(line.cgst_amount + line.sgst_amount + line.igst_amount);
      line.grand_total = this.roundToTwo(amount + line.total_gst);
    } else {
      line.cgst_amount = 0;
      line.sgst_amount = 0;
      line.igst_amount = 0;
      line.total_gst = 0;
      line.grand_total = amount;
    }
  }

  recomputeHeaderTotals() {
    let subtotal = 0;
    let totalGst = 0;
    let grandTotal = 0;
    for (const line of this.lineItems()) {
      subtotal += line.amount;
      totalGst += line.total_gst;
      grandTotal += line.grand_total;
    }
    this.totalSubtotal = this.roundToTwo(subtotal);
    this.totalGstAmount = this.roundToTwo(totalGst);
    this.totalGrandTotal = this.roundToTwo(grandTotal);
  }

  roundToTwo(num: number): number {
    return Math.round(num * 100) / 100;
  }

  onSubmit() {
    if (!this.vendorId || !this.poDate) {
      this.notification.error('Vendor and PO Date are required.');
      return;
    }
    if (this.lineItems().length === 0) {
      this.notification.error('At least one line item is required.');
      return;
    }

    for (let i = 0; i < this.lineItems().length; i++) {
      const line = this.lineItems()[i];
      if (line.quantity <= 0) {
        this.notification.error(`Line ${i + 1}: Quantity must be greater than 0.`);
        return;
      }
      if (line.current_purchase_price <= 0) {
        this.notification.error(`Line ${i + 1}: Price must be greater than 0.`);
        return;
      }
      if (!line.thickness || line.thickness <= 0) {
        this.notification.error(`Line ${i + 1}: Thickness is required.`);
        return;
      }
      if (!line.length_mm || !line.width_mm || line.length_mm <= 0 || line.width_mm <= 0) {
        this.notification.error(`Line ${i + 1}: Length and Width are required.`);
        return;
      }
    }

    const payload = {
      vendor_id: this.vendorId,
      po_date: this.poDate,
      remarks: this.remarks || null,
      items: this.lineItems().map((itm) => ({
        item_id: itm.item_id,
        quantity: itm.quantity,
        current_purchase_price: itm.current_purchase_price,
        gst_applicable: itm.item_has_gst ? itm.gst_applicable : false,
        thickness: itm.thickness,
        thickness_unit: itm.thickness_unit || 'mm',
        length_mm: itm.length_mm,
        width_mm: itm.width_mm,
      })),
    };

    const req = this.isEditMode() && this.selectedPOId
      ? this.api.put(`purchase-orders/${this.selectedPOId}`, payload)
      : this.api.post('purchase-orders', payload);

    req.subscribe({
      next: () => {
        this.notification.success('Purchase Order saved successfully.');
        this.closeModal();
        this.loadPOs();
      },
      error: (err) => this.notification.error(err.error?.error || 'Failed to save Purchase Order.')
    });
  }

  onDeletePO(id: number) {
    this.dialogs.confirm({
      title: 'Delete purchase order?',
      message: 'Delete this purchase order? This action cannot be undone.',
      confirmText: 'Delete',
      tone: 'danger',
      icon: 'delete',
    }).subscribe((ok) => {
      if (!ok) return;
      this.api.delete(`purchase-orders/${id}`).subscribe({
        next: () => {
          this.notification.success('Purchase Order deleted.');
          this.loadPOs();
        },
        error: (err) => this.notification.error(err.error?.error || 'Failed to delete PO.')
      });
    });
  }

  amountInWords(amount: number): string {
    if (!amount) return 'Zero Only';
    const a = ['', 'One ', 'Two ', 'Three ', 'Four ', 'Five ', 'Six ', 'Seven ', 'Eight ', 'Nine ', 'Ten ', 'Eleven ', 'Twelve ', 'Thirteen ', 'Fourteen ', 'Fifteen ', 'Sixteen ', 'Seventeen ', 'Eighteen ', 'Nineteen '];
    const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
    const inWords = (num: number): string => {
        if ((num = num.toString().replace(/[\, ]/g, '') as any) != parseFloat(num as any)) return 'not a number';
        let n: any = ('000000000' + num).substr(-9).match(/^(\d{2})(\d{2})(\d{2})(\d{1})(\d{2})$/);
        if (!n) return '';
        let str = '';
        str += (n[1] != 0) ? (a[Number(n[1])] || b[n[1][0]] + ' ' + a[n[1][1]]) + 'Crore ' : '';
        str += (n[2] != 0) ? (a[Number(n[2])] || b[n[2][0]] + ' ' + a[n[2][1]]) + 'Lakh ' : '';
        str += (n[3] != 0) ? (a[Number(n[3])] || b[n[3][0]] + ' ' + a[n[3][1]]) + 'Thousand ' : '';
        str += (n[4] != 0) ? (a[Number(n[4])] || b[n[4][0]] + ' ' + a[n[4][1]]) + 'Hundred ' : '';
        str += (n[5] != 0) ? ((str != '') ? 'and ' : '') + (a[Number(n[5])] || b[n[5][0]] + ' ' + a[n[5][1]]) + 'Only ' : '';
        return str;
    };
    return 'Rupees ' + inWords(Math.floor(amount)).trim() + (Math.floor(amount) === amount ? '' : ''); // Simplification for demo
  }
}
