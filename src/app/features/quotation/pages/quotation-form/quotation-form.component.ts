import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../../../../core/services/api.service';
import { NotificationService } from '../../../../core/services/notification.service';
import { QuotationItem, QuotationPayload, QuotationService, ReportCalculation } from '../../quotation.service';
import { CustomerNamePipe } from '../../../../core/pipes/customer-name.pipe';
import { CustomerPrivacyService } from '../../../../core/services/customer-privacy.service';

interface CustomerOption {
  id: number;
  company_name: string;
  name: string;
  address?: string;
  gst_number?: string;
  is_blocked?: boolean;
}

@Component({
  selector: 'app-quotation-form',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, CustomerNamePipe],
  template: `
    <div class="space-y-5 max-w-6xl">
      <div class="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <a routerLink="/quotations" class="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800">← Back to Quotations</a>
          <h2 class="text-2xl font-bold tracking-tight text-slate-900 mt-2">{{ quotationId ? quotationNumber() : 'New Quotation' }}</h2>
          <p class="text-sm text-slate-500 mt-1 max-w-2xl">Select the customer, enter their details, upload the production report, and the quotation amount is calculated from that report.</p>
        </div>
        <div class="flex items-center gap-2" *ngIf="quotationId">
          <span class="px-3 py-1.5 rounded-full bg-slate-100 text-xs font-bold text-slate-700">{{ status() }}</span>
          <a [routerLink]="['/quotations', quotationId, 'print']"
             class="px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-800 shadow-sm hover:border-emerald-300">Print</a>
        </div>
      </div>

      <form class="space-y-4" (ngSubmit)="save()">
        <div *ngIf="reportMode()" class="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
          <div class="px-5 py-4 border-b border-slate-100 bg-slate-50/80">
            <h3 class="font-bold text-sm text-slate-900">Production report</h3>
            <p class="text-xs text-slate-500 mt-0.5">Upload the laser production report. Material, thickness, sheet size, cutting length, and punch are read from it.</p>
          </div>
          <div class="p-5 space-y-5">
            <div class="grid grid-cols-1 lg:grid-cols-5 gap-5 items-stretch" *ngIf="!quotationId">
              <div class="lg:col-span-2 flex flex-col">
                <label class="block text-xs font-semibold text-slate-600 mb-2">Production report *</label>
                <label class="relative flex flex-1 min-h-[220px] flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-4 py-6 text-center transition"
                       [class.border-emerald-400]="reportDragOver()"
                       [class.bg-emerald-50]="reportDragOver()"
                       [class.border-slate-200]="!reportDragOver()"
                       [class.bg-slate-50]="!reportDragOver()"
                       (dragover)="onReportDragOver($event)"
                       (dragleave)="reportDragOver.set(false)"
                       (drop)="onReportDropped($event, reportInput)">
                  <input #reportInput type="file" accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
                         (change)="onReportSelected($event)"
                         class="absolute inset-0 h-full w-full cursor-pointer opacity-0">
                  <span class="pointer-events-none flex h-11 w-11 items-center justify-center rounded-full bg-white text-emerald-700 shadow-sm border border-emerald-100 text-lg">↑</span>
                  <span class="pointer-events-none text-sm font-semibold text-slate-800">Drop the report here, or click to browse</span>
                  <span class="pointer-events-none text-[11px] text-slate-500">PDF, PNG, or JPG</span>
                </label>
                <div *ngIf="reportFile" class="mt-3 flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2">
                  <span class="text-xs font-semibold text-slate-700 truncate">{{ reportFile.name }}</span>
                  <span class="flex shrink-0 items-center gap-3">
                    <button type="button" (click)="openReport()" class="text-emerald-700 font-semibold text-xs">Open</button>
                    <button type="button" (click)="removeReport(reportInput)" class="text-rose-600 font-semibold text-xs">Remove</button>
                  </span>
                </div>
              </div>
              <div class="lg:col-span-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                <p class="text-xs font-semibold uppercase tracking-wide text-slate-400 mb-3">Additional charges</p>
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label class="block text-xs font-semibold text-slate-600 mb-1">Bending cost, if any</label>
                    <input type="number" min="0" step="0.01" [(ngModel)]="bendingCost" name="bendingCost"
                           class="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                           placeholder="0">
                  </div>
                  <div>
                    <label class="block text-xs font-semibold text-slate-600 mb-1">Fabrication cost, if any</label>
                    <input type="number" min="0" step="0.01" [(ngModel)]="fabricationCost" name="fabricationCost"
                           class="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                           placeholder="0">
                  </div>
                  <div>
                    <label class="block text-xs font-semibold text-slate-600 mb-1">Powder coating cost, if any</label>
                    <input type="number" min="0" step="0.01" [(ngModel)]="powderCoatingCost" name="powderCoatingCost"
                           class="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                           placeholder="0">
                  </div>
                </div>
                <div class="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label class="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm text-slate-700">
                    <input type="checkbox" [(ngModel)]="weldingRequired" name="weldingRequired" class="h-4 w-4 accent-emerald-600">
                    Welding required
                  </label>
                  <label class="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm text-slate-700">
                    <input type="checkbox" [(ngModel)]="customerProvidesMaterial" name="customerProvidesMaterial" class="h-4 w-4 accent-emerald-600">
                    Customer is providing the material
                  </label>
                </div>
                <div *ngIf="weldingRequired" class="mt-3 rounded-xl border border-emerald-100 bg-white p-3">
                  <p class="text-xs font-semibold text-slate-600 mb-2">Welding type</p>
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <label class="flex items-center gap-2 rounded-xl border px-3 py-2.5 text-sm cursor-pointer"
                           [class.border-emerald-400]="weldingType === 'only_welding'"
                           [class.bg-emerald-50]="weldingType === 'only_welding'"
                           [class.border-slate-200]="weldingType !== 'only_welding'">
                      <input type="radio" name="weldingType" value="only_welding" [(ngModel)]="weldingType" class="accent-emerald-600">
                      Only welding
                    </label>
                    <label class="flex items-center gap-2 rounded-xl border px-3 py-2.5 text-sm cursor-pointer"
                           [class.border-emerald-400]="weldingType === 'laser_welding'"
                           [class.bg-emerald-50]="weldingType === 'laser_welding'"
                           [class.border-slate-200]="weldingType !== 'laser_welding'">
                      <input type="radio" name="weldingType" value="laser_welding" [(ngModel)]="weldingType" class="accent-emerald-600">
                      Laser welding
                    </label>
                  </div>
                  <div class="mt-3">
                    <label class="block text-xs font-semibold text-slate-600 mb-1">{{ weldingType === 'laser_welding' ? 'Laser welding cost' : 'Only welding cost' }}</label>
                    <input type="number" min="0" step="0.01" [(ngModel)]="weldingCost" name="weldingCost"
                           class="w-full sm:max-w-xs px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                           placeholder="0">
                  </div>
                </div>
              </div>
            </div>
            <div *ngIf="missingRatePrompt()" class="rounded-xl border border-amber-200 bg-amber-50/90 p-4 space-y-3">
              <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <p class="text-xs font-bold text-amber-900">
                    Cutting rate missing for {{ missingRatePrompt()!.material_name }}{{ missingRatePrompt()!.thickness_mm ? ' (' + missingRatePrompt()!.thickness_mm + ' mm)' : '' }}
                  </p>
                  <p class="text-[11px] text-amber-800 mt-0.5">
                    No material rate is configured for {{ missingRatePrompt()!.customer_name }}. Enter the cutting rate below and click Calculate quotation.
                  </p>
                </div>
              </div>
              <div class="flex flex-col sm:flex-row sm:items-center gap-3">
                <div class="w-full sm:w-44">
                  <label class="block text-[11px] font-semibold text-amber-900 mb-1">Cutting Rate (₹) *</label>
                  <input type="number" min="0" step="0.0001" [(ngModel)]="inlineCuttingRate" name="inlineCuttingRate"
                         class="w-full px-3 py-2 rounded-xl border border-amber-300 bg-white text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                         placeholder="e.g. 0.02">
                </div>
                <label class="flex items-center gap-2 text-xs font-medium text-amber-900 sm:mt-5 cursor-pointer">
                  <input type="checkbox" [(ngModel)]="saveInlineCuttingRate" name="saveInlineCuttingRate" class="h-4 w-4 accent-emerald-600">
                  Save this rate for {{ missingRatePrompt()!.customer_name }}
                </label>
              </div>
            </div>
            <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3" *ngIf="!quotationId">
              <p class="text-xs text-slate-500">The quotation amount includes the report plus any charges entered above.</p>
              <button type="button" (click)="calculate()" [disabled]="calculating()"
                      class="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold shadow-sm disabled:opacity-60">
                {{ calculating() ? 'Reading report...' : 'Calculate quotation' }}
              </button>
            </div>
            <div *ngIf="cost()" class="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-3 text-xs">
              <div class="rounded-xl border border-slate-100 bg-slate-50 p-3"><div class="text-slate-500">Weight</div><div class="font-bold text-slate-900 mt-1">{{ cost()!.material_weight_kg | number:'1.3-3' }} Kg</div></div>
              <div class="rounded-xl border border-slate-100 bg-slate-50 p-3"><div class="text-slate-500">Material</div><div class="font-bold text-slate-900 mt-1">₹{{ cost()!.material_cost | number:'1.2-2' }}</div></div>
              <div class="rounded-xl border border-slate-100 bg-slate-50 p-3"><div class="text-slate-500">Cutting</div><div class="font-bold text-slate-900 mt-1">₹{{ cost()!.cutting_cost | number:'1.2-2' }}</div></div>
              <div class="rounded-xl border border-slate-100 bg-slate-50 p-3"><div class="text-slate-500">Punch</div><div class="font-bold text-slate-900 mt-1">₹{{ cost()!.punch_cost | number:'1.2-2' }}</div></div>
              <div class="rounded-xl border border-slate-100 bg-slate-50 p-3"><div class="text-slate-500">Fabrication</div><div class="font-bold text-slate-900 mt-1">₹{{ cost()!.fabrication_cost | number:'1.2-2' }}</div></div>
              <div class="rounded-xl border border-slate-100 bg-slate-50 p-3"><div class="text-slate-500">Powder coating</div><div class="font-bold text-slate-900 mt-1">₹{{ cost()!.powder_coating_cost | number:'1.2-2' }}</div></div>
              <div class="rounded-xl border border-slate-100 bg-slate-50 p-3"><div class="text-slate-500">{{ weldingLabel(cost()!.welding_type) }}</div><div class="font-bold text-slate-900 mt-1">₹{{ cost()!.welding_cost | number:'1.2-2' }}</div></div>
              <div class="rounded-xl border border-emerald-100 bg-emerald-50 p-3 col-span-2 md:col-span-1"><div class="text-emerald-700">Quotation amount</div><div class="font-bold text-emerald-800 mt-1">₹{{ cost()!.total_job_cost | number:'1.2-2' }}</div></div>
            </div>
            <p *ngIf="costWarning()" class="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">{{ costWarning() }}</p>
          </div>
        </div>

        <div class="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
          <div class="px-5 py-4 border-b border-slate-100 bg-slate-50/80">
            <h3 class="font-bold text-sm text-slate-900">Customer</h3>
          </div>
          <div class="p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div class="relative">
            <label class="block text-xs font-semibold text-slate-600 mb-1">Customer *</label>
            <input type="text" [(ngModel)]="customerQuery" name="customerQuery" (input)="searchCustomers()"
                   [disabled]="locked()" autocomplete="off"
                   class="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 disabled:bg-slate-50"
                   placeholder="Search company or name">
            <div *ngIf="customerResults().length" class="absolute z-20 mt-1 w-full bg-white border border-slate-200 rounded-xl shadow-lg max-h-56 overflow-auto">
              <button type="button" *ngFor="let customer of customerResults()" (click)="selectCustomer(customer)"
                      class="block w-full text-left px-3 py-2.5 text-sm hover:bg-emerald-50">
                <span class="font-semibold text-slate-800">{{ (customer.company_name || customer.name) | customerName }}</span>
                <span class="block text-[11px] text-slate-500">{{ customer.name | customerName }}</span>
              </button>
            </div>
            <a *ngIf="!quotationId" routerLink="/inquiries" [queryParams]="{ new: '1' }"
               class="mt-2 inline-block text-xs font-semibold text-emerald-700">New enquiry</a>
            <p *ngIf="!quotationId" class="text-[11px] text-slate-500">Opens the Inquiries page to record this party and prepare that quotation.</p>
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-600 mb-1">Date *</label>
            <input type="date" [(ngModel)]="quotationDate" name="quotationDate" [disabled]="locked()" required
                   class="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 disabled:bg-slate-50">
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-600 mb-1">Name on quotation *</label>
            <input *ngIf="!privacy.hideCustomerNames()" type="text" [(ngModel)]="customerName" name="customerName" [disabled]="locked()" required
                   class="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 disabled:bg-slate-50">
            <input *ngIf="privacy.hideCustomerNames()" type="text" [value]="customerName | customerName" readonly
                   class="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm outline-none bg-slate-50">
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-600 mb-1">Customer GST</label>
            <input type="text" [(ngModel)]="customerGst" name="customerGst" [disabled]="locked()"
                   class="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 disabled:bg-slate-50">
          </div>
          <div class="md:col-span-2">
            <label class="block text-xs font-semibold text-slate-600 mb-1">Address</label>
            <textarea [(ngModel)]="customerAddress" name="customerAddress" rows="2" [disabled]="locked()"
                      class="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 disabled:bg-slate-50"></textarea>
          </div>
          <div class="md:col-span-2">
            <label class="block text-xs font-semibold text-slate-600 mb-1">Payment terms</label>
            <input type="text" [(ngModel)]="paymentTerms" name="paymentTerms" [disabled]="locked()"
                   class="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 disabled:bg-slate-50">
          </div>
          </div>
        </div>

        <div *ngIf="!reportMode()" class="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
          <div class="px-5 py-4 border-b border-slate-100 bg-slate-50/80 flex items-center justify-between">
            <h3 class="font-bold text-sm text-slate-900">Items</h3>
            <button type="button" (click)="addItem()" [disabled]="locked()"
                    class="text-xs font-bold text-emerald-700 disabled:opacity-50">Add item</button>
          </div>
          <div class="p-5 overflow-x-auto">
            <table class="w-full min-w-[720px] text-xs">
              <thead>
                <tr class="text-slate-500 border-b border-slate-100">
                  <th class="py-2 text-left w-10">SR</th>
                  <th class="py-2 text-left">Particular</th>
                  <th class="py-2 text-right w-24">Qty</th>
                  <th class="py-2 text-left w-20">Unit</th>
                  <th class="py-2 text-right w-28">Rate</th>
                  <th class="py-2 text-right w-28">Amount</th>
                  <th class="w-8"></th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let item of items; let i = index" class="border-b border-slate-100">
                  <td class="py-2 pr-2 text-slate-500">{{ i + 1 }}</td>
                  <td class="py-2 pr-2">
                    <textarea [(ngModel)]="item.particular" [name]="'particular' + i" rows="2" [disabled]="locked()" required
                              class="w-full px-2 py-1.5 rounded-lg border border-slate-200 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"></textarea>
                  </td>
                  <td class="py-2 pr-2">
                    <input type="number" min="0.01" step="0.01" [(ngModel)]="item.quantity" [name]="'qty' + i" [disabled]="locked()"
                           class="w-full px-2 py-1.5 rounded-lg border border-slate-200 text-right outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100">
                  </td>
                  <td class="py-2 pr-2">
                    <input type="text" [(ngModel)]="item.unit" [name]="'unit' + i" [disabled]="locked()"
                           class="w-full px-2 py-1.5 rounded-lg border border-slate-200 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100">
                  </td>
                  <td class="py-2 pr-2">
                    <input type="number" min="0" step="0.01" [(ngModel)]="item.rate" [name]="'rate' + i" [disabled]="locked()"
                           class="w-full px-2 py-1.5 rounded-lg border border-slate-200 text-right outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100">
                  </td>
                  <td class="py-2 text-right font-semibold text-slate-800">₹{{ lineAmount(item) | number:'1.2-2' }}</td>
                  <td class="py-2 text-right">
                    <button type="button" (click)="removeItem(i)" [disabled]="locked() || items.length === 1"
                            class="text-rose-600 font-bold disabled:opacity-40">×</button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div class="rounded-2xl bg-white border border-slate-200 shadow-sm p-5 space-y-3">
            <div>
              <label class="block text-xs font-semibold text-slate-600 mb-1">Note on the quotation</label>
              <textarea [(ngModel)]="notes" name="notes" rows="2" [disabled]="locked()"
                        class="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 disabled:bg-slate-50"
                        placeholder="Optional. Example: you should provide hardware for assembly."></textarea>
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-600 mb-1">Terms and conditions</label>
              <textarea [(ngModel)]="terms" name="terms" rows="6" [disabled]="locked()"
                        class="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 disabled:bg-slate-50"></textarea>
            </div>
          </div>
          <div class="rounded-2xl bg-white border border-slate-200 shadow-sm p-5 text-sm space-y-3">
            <h3 class="font-bold text-sm text-slate-900">Totals</h3>
            <div class="flex justify-between text-slate-600"><span>Total amount</span><span class="font-semibold text-slate-900">₹{{ taxable() | number:'1.2-2' }}</span></div>
            <div class="flex justify-between items-center gap-3 text-slate-600">
              <span>Extra</span>
              <input type="number" min="0" step="0.01" [(ngModel)]="extraAmount" name="extraAmount" [disabled]="locked()"
                     class="w-32 px-2 py-1.5 rounded-lg border border-slate-200 text-right outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100">
            </div>
            <div class="flex justify-between items-center gap-3 text-slate-600">
              <span>Discount</span>
              <input type="number" min="0" step="0.01" [(ngModel)]="discountAmount" name="discountAmount" [disabled]="locked()"
                     class="w-32 px-2 py-1.5 rounded-lg border border-slate-200 text-right outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100">
            </div>
            <div *ngIf="intraState()" class="flex justify-between text-slate-600"><span>SGST 9%</span><span>₹{{ halfTax() | number:'1.2-2' }}</span></div>
            <div *ngIf="intraState()" class="flex justify-between text-slate-600"><span>CGST 9%</span><span>₹{{ halfTax() | number:'1.2-2' }}</span></div>
            <div *ngIf="!intraState()" class="flex justify-between text-slate-600"><span>IGST 18%</span><span>₹{{ taxAmount() | number:'1.2-2' }}</span></div>
            <div class="flex justify-between text-slate-600"><span>Round off</span><span>₹{{ roundOff() | number:'1.2-2' }}</span></div>
            <div class="flex justify-between font-bold text-lg pt-3 border-t border-slate-100 text-slate-900"><span>Grand total</span><span class="text-emerald-700">₹{{ grandTotal() | number:'1.0-0' }}</span></div>
            <p class="text-[11px] text-slate-500">A Maharashtra GST number, or a blank GST number, uses SGST and CGST. Any other state uses IGST.</p>
          </div>
        </div>

        <div class="flex flex-wrap gap-2" *ngIf="!locked()">
          <button type="submit" [disabled]="saving()"
                  class="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-bold text-sm text-white shadow-sm disabled:opacity-60">
            {{ saving() ? 'Saving...' : 'Save Quotation' }}
          </button>
          <button *ngIf="quotationId && status() === 'Draft'" type="button" (click)="mark('Sent')"
                  class="px-4 py-3 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700">Mark sent</button>
          <button *ngIf="quotationId && status() !== 'Approved'" type="button" (click)="mark('Approved')"
                  class="px-4 py-3 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700">Mark approved</button>
          <button *ngIf="quotationId && (status() === 'Draft' || status() === 'Sent')" type="button" (click)="mark('Rejected')"
                  class="px-4 py-3 rounded-xl border border-rose-200 bg-white text-xs font-bold text-rose-700">Reject</button>
        </div>
        <div *ngIf="locked()" class="flex gap-2">
          <button type="button" (click)="mark('Draft')"
                  class="px-4 py-3 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700">Reopen as draft</button>
        </div>
      </form>
    </div>
  `,
})
export class QuotationFormComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(ApiService);
  private readonly quotationsApi = inject(QuotationService);
  private readonly notification = inject(NotificationService);
  readonly privacy = inject(CustomerPrivacyService);
  private reportBlobUrl: string | null = null;

  quotationId: number | null = null;
  quotationNumber = signal('');
  status = signal('Draft');
  saving = signal(false);
  calculating = signal(false);
  reportMode = signal(true);
  customerResults = signal<CustomerOption[]>([]);
  cost = signal<ReportCalculation | null>(null);
  costWarning = signal('');
  missingRatePrompt = signal<{ material_name: string; thickness_mm: number | null; customer_name: string } | null>(null);
  inlineCuttingRate: number | null = null;
  saveInlineCuttingRate = true;

  customerId: number | null = null;
  reportFile: File | null = null;
  reportDragOver = signal(false);
  bendingCost = 0;
  fabricationCost = 0;
  powderCoatingCost = 0;
  weldingRequired = false;
  weldingType = '';
  weldingCost = 0;
  customerProvidesMaterial = false;

  customerQuery = '';
  customerName = '';
  customerAddress = '';
  customerGst = '';
  quotationDate = '';
  paymentTerms = '';
  notes = '';
  terms = '';
  extraAmount = 0;
  discountAmount = 0;
  items: QuotationItem[] = [{ particular: '', quantity: 1, unit: 'SET', rate: 0 }];

  ngOnInit() {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.quotationDate = this.today();
    if (id) {
      this.quotationId = id;
      this.loadQuotation(id);
      return;
    }
    this.reportMode.set(true);
    this.quotationsApi.defaults().subscribe({
      next: (defaults) => {
        this.paymentTerms = defaults.payment_terms;
        this.terms = defaults.terms_and_conditions;
      },
    });
  }

  ngOnDestroy() {
    this.revokeReportPreview();
  }

  locked() {
    return this.status() === 'Approved' || this.status() === 'Rejected';
  }

  onReportSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files && input.files[0] ? input.files[0] : null;
    this.reportFile = file;
    this.cost.set(null);
    this.missingRatePrompt.set(null);
    this.inlineCuttingRate = null;
    this.setReportPreview(file);
  }

  onReportDragOver(event: DragEvent) {
    event.preventDefault();
    this.reportDragOver.set(true);
  }

  onReportDropped(event: DragEvent, input: HTMLInputElement) {
    event.preventDefault();
    this.reportDragOver.set(false);
    const file = event.dataTransfer?.files?.[0];
    if (!file) return;
    const transfer = new DataTransfer();
    transfer.items.add(file);
    input.files = transfer.files;
    this.onReportSelected({ target: input } as unknown as Event);
  }

  openReport() {
    if (!this.reportBlobUrl) return;
    window.open(this.reportBlobUrl, '_blank', 'noopener');
  }

  removeReport(input: HTMLInputElement) {
    this.reportFile = null;
    this.cost.set(null);
    this.costWarning.set('');
    this.missingRatePrompt.set(null);
    this.inlineCuttingRate = null;
    this.revokeReportPreview();
    input.value = '';
  }

  private setReportPreview(file: File | null) {
    this.revokeReportPreview();
    if (!file) return;
    this.reportBlobUrl = URL.createObjectURL(file);
  }

  private revokeReportPreview() {
    if (this.reportBlobUrl) {
      URL.revokeObjectURL(this.reportBlobUrl);
      this.reportBlobUrl = null;
    }
  }

  weldingLabel(type?: string | null): string {
    if (type === 'laser_welding') return 'Laser welding';
    if (type === 'only_welding') return 'Only welding';
    return 'Welding';
  }

  calculate() {
    if (!this.customerId) {
      this.notification.error('Select a customer first.');
      return;
    }
    if (!this.reportFile) {
      this.notification.error('Upload the production report.');
      return;
    }
    if (this.weldingRequired && this.weldingType !== 'only_welding' && this.weldingType !== 'laser_welding') {
      this.notification.error('Select Only welding or Laser welding.');
      return;
    }
    const typedRate = Number(this.inlineCuttingRate);
    const hasInlineRate = Number.isFinite(typedRate) && typedRate > 0;
    if (this.missingRatePrompt() && !hasInlineRate) {
      this.notification.error('Enter a valid cutting rate (greater than 0) to calculate.');
      return;
    }
    this.calculating.set(true);
    this.costWarning.set('');
    this.quotationsApi.calculate(this.customerId, this.reportFile, {
      bendingCost: Number(this.bendingCost) || 0,
      fabricationCost: Number(this.fabricationCost) || 0,
      powderCoatingCost: Number(this.powderCoatingCost) || 0,
      weldingRequired: this.weldingRequired,
      weldingType: this.weldingRequired ? this.weldingType : '',
      weldingCost: this.weldingRequired ? (Number(this.weldingCost) || 0) : 0,
      customerProvidesMaterial: this.customerProvidesMaterial,
      cuttingRate: hasInlineRate ? typedRate : undefined,
      saveCuttingRate: hasInlineRate && this.missingRatePrompt() ? this.saveInlineCuttingRate : false,
    }).subscribe({
      next: (result) => {
        this.calculating.set(false);
        this.missingRatePrompt.set(null);
        this.cost.set(result);
        this.customerId = result.customer_id;
        if (!this.customerName) this.customerName = result.customer_name;
        if (!this.customerQuery) this.customerQuery = this.privacy.label(result.customer_name);
        if (!this.customerAddress) this.customerAddress = result.customer_address || '';
        if (!this.customerGst) this.customerGst = result.customer_gst_number || '';
        this.items = [{
          particular: result.particular,
          quantity: result.quantity,
          unit: result.unit,
          rate: result.rate,
        }];
        this.costWarning.set((result.warnings || []).filter(Boolean).join(' '));
      },
      error: (err) => {
        this.calculating.set(false);
        if (err?.error?.code === 'MISSING_CUSTOMER_MATERIAL_RATE' && err?.error?.details) {
          this.cost.set(null);
          this.missingRatePrompt.set(err.error.details);
        }
        this.notification.error(err?.error?.error || 'Could not calculate the quotation from this report.');
      },
    });
  }

  searchCustomers() {
    const term = this.customerQuery.trim();
    if (term.length < 2) {
      this.customerResults.set([]);
      return;
    }
    this.api.get<{ customers: CustomerOption[] }>('customers', { search: term, limit: 8 }).subscribe({
      next: (res) => this.customerResults.set((res.customers || []).filter((customer) => !customer.is_blocked)),
      error: () => this.customerResults.set([]),
    });
  }

  selectCustomer(customer: CustomerOption) {
    this.customerId = customer.id;
    this.customerName = customer.company_name || customer.name;
    this.customerQuery = this.privacy.label(this.customerName);
    this.customerAddress = customer.address || '';
    this.customerGst = customer.gst_number || '';
    this.customerResults.set([]);
    this.cost.set(null);
    this.missingRatePrompt.set(null);
    this.inlineCuttingRate = null;
  }

  addItem() {
    this.items = [...this.items, { particular: '', quantity: 1, unit: 'SET', rate: 0 }];
  }

  removeItem(index: number) {
    this.items = this.items.filter((_, itemIndex) => itemIndex !== index);
  }

  lineAmount(item: QuotationItem) {
    const quantity = Number(item.quantity) || 0;
    const rate = Number(item.rate) || 0;
    return Math.round(quantity * rate * 100) / 100;
  }

  taxable() {
    return Math.round(this.items.reduce((sum, item) => sum + this.lineAmount(item), 0) * 100) / 100;
  }

  taxAmount() {
    const base = this.taxable() + (Number(this.extraAmount) || 0) - (Number(this.discountAmount) || 0);
    return Math.round(base * 18) / 100;
  }

  intraState() {
    const gst = this.customerGst.trim().toUpperCase();
    return gst.length < 2 || gst.slice(0, 2) === '27';
  }

  halfTax() {
    const half = Math.round((this.taxAmount() / 2) * 100) / 100;
    return half;
  }

  grandTotal() {
    const exact = this.taxable() + (Number(this.extraAmount) || 0) - (Number(this.discountAmount) || 0) + this.taxAmount();
    return Math.round(exact);
  }

  roundOff() {
    const exact = this.taxable() + (Number(this.extraAmount) || 0) - (Number(this.discountAmount) || 0) + this.taxAmount();
    return Math.round((this.grandTotal() - exact) * 100) / 100;
  }

  save() {
    if (this.reportMode() && !this.quotationId) {
      if (!this.cost() || !this.customerId || !this.reportFile) {
        this.notification.error('Select the customer, upload the production report, and calculate first.');
        return;
      }
      this.saving.set(true);
      this.quotationsApi.createFromReport({
        customer_id: this.customerId,
        customer_name: this.customerName,
        customer_address: this.customerAddress,
        customer_gst_number: this.customerGst,
        quotation_date: this.quotationDate,
        payment_terms: this.paymentTerms,
        notes: this.notes,
        terms_and_conditions: this.terms,
        extra_amount: Number(this.extraAmount) || 0,
        discount_amount: Number(this.discountAmount) || 0,
        bending_cost: Number(this.bendingCost) || 0,
        fabrication_cost: Number(this.fabricationCost) || 0,
        powder_coating_cost: Number(this.powderCoatingCost) || 0,
        welding_required: this.weldingRequired,
        welding_type: this.weldingRequired ? this.weldingType : '',
        welding_cost: this.weldingRequired ? (Number(this.weldingCost) || 0) : 0,
        customer_provides_material: this.customerProvidesMaterial,
        cutting_rate: this.inlineCuttingRate && Number(this.inlineCuttingRate) > 0 ? Number(this.inlineCuttingRate) : undefined,
      }, this.reportFile).subscribe({
        next: (quotation) => {
          this.saving.set(false);
          this.notification.success('Quotation saved.');
          this.router.navigate(['/quotations', quotation.id, 'edit']);
        },
        error: (err) => {
          this.saving.set(false);
          this.notification.error(err?.error?.error || 'Failed to save quotation.');
        },
      });
      return;
    }
    if (!this.customerId) {
      this.notification.error('Select a customer.');
      return;
    }
    this.saving.set(true);
    const request = this.quotationId
      ? this.quotationsApi.update(this.quotationId, this.payload())
      : this.quotationsApi.create(this.payload());

    request.subscribe({
      next: (quotation) => {
        this.saving.set(false);
        this.notification.success('Quotation saved.');
        if (!this.quotationId) {
          this.router.navigate(['/quotations', quotation.id, 'edit']);
          return;
        }
        this.applyQuotation(quotation);
      },
      error: (err) => {
        this.saving.set(false);
        this.notification.error(err?.error?.error || 'Failed to save quotation.');
      },
    });
  }

  mark(status: string) {
    if (!this.quotationId) return;
    this.quotationsApi.setStatus(this.quotationId, status).subscribe({
      next: (quotation) => {
        this.status.set(quotation.status);
        this.notification.success(`Quotation marked ${quotation.status}.`);
      },
      error: (err) => this.notification.error(err?.error?.error || 'Failed to update status.'),
    });
  }

  private loadQuotation(id: number) {
    this.quotationsApi.get(id).subscribe({
      next: (quotation) => this.applyQuotation(quotation),
      error: () => this.notification.error('Quotation not found.'),
    });
  }

  private applyQuotation(quotation: {
    quotation_number: string;
    status: string;
    customer_id: number;
    customer_name: string;
    customer_address: string;
    customer_gst_number: string;
    quotation_date: string;
    payment_terms: string;
    notes: string;
    terms_and_conditions: string;
    extra_amount: number;
    discount_amount?: number;
    items: QuotationItem[];
    job_card_id?: number | null;
    job_number?: string | null;
    report_filename?: string;
    material_weight_kg?: number | null;
    material_cost?: number | null;
    cutting_cost?: number | null;
    punch_cost?: number | null;
    bending_cost?: number | null;
    fabrication_cost?: number | null;
    powder_coating_cost?: number | null;
    welding_required?: boolean;
    welding_type?: string | null;
    welding_cost?: number | null;
    total_job_cost?: number | null;
  }) {
    this.quotationNumber.set(quotation.quotation_number);
    this.status.set(quotation.status);
    this.reportMode.set(quotation.material_cost != null || Boolean(quotation.report_filename));
    this.customerId = quotation.customer_id;
    this.customerName = quotation.customer_name;
    this.customerQuery = this.privacy.label(quotation.customer_name);
    this.customerAddress = quotation.customer_address || '';
    this.customerGst = quotation.customer_gst_number || '';
    this.quotationDate = quotation.quotation_date;
    this.paymentTerms = quotation.payment_terms || '';
    this.notes = quotation.notes || '';
    this.terms = quotation.terms_and_conditions || '';
    this.extraAmount = Number(quotation.extra_amount) || 0;
    this.discountAmount = Number(quotation.discount_amount) || 0;
    this.items = quotation.items.map((item) => ({
      particular: item.particular,
      quantity: Number(item.quantity),
      unit: item.unit,
      rate: Number(item.rate),
    }));
    if (quotation.material_cost != null || quotation.report_filename) {
      this.cost.set({
        job_card_id: quotation.job_card_id || null,
        job_number: quotation.job_number || '',
        customer_id: quotation.customer_id,
        customer_name: quotation.customer_name,
        customer_address: quotation.customer_address,
        customer_gst_number: quotation.customer_gst_number,
        report_filename: quotation.report_filename || '',
        particular: this.items[0]?.particular || '',
        quantity: Number(this.items[0]?.quantity || 1),
        unit: this.items[0]?.unit || 'NOS',
        rate: Number(this.items[0]?.rate || 0),
        amount: Number(this.items[0]?.rate || 0),
        material_weight_kg: Number(quotation.material_weight_kg || 0),
        material_cost: Number(quotation.material_cost || 0),
        cutting_cost: Number(quotation.cutting_cost || 0),
        punch_cost: Number(quotation.punch_cost || 0),
        bending_cost: Number(quotation.bending_cost || 0),
        fabrication_cost: Number(quotation.fabrication_cost || 0),
        powder_coating_cost: Number(quotation.powder_coating_cost || 0),
        welding_required: Boolean(quotation.welding_required),
        welding_type: quotation.welding_type || null,
        welding_cost: Number(quotation.welding_cost || 0),
        total_job_cost: Number(this.items[0]?.rate || 0),
      });
    }
  }

  private payload(): QuotationPayload {
    return {
      customer_id: this.customerId,
      quotation_date: this.quotationDate,
      customer_name: this.customerName,
      customer_address: this.customerAddress,
      customer_gst_number: this.customerGst,
      payment_terms: this.paymentTerms,
      notes: this.notes,
      terms_and_conditions: this.terms,
      extra_amount: Number(this.extraAmount) || 0,
      discount_amount: Number(this.discountAmount) || 0,
      items: this.items.map((item) => ({
        particular: item.particular,
        quantity: Number(item.quantity),
        unit: item.unit || 'SET',
        rate: Number(item.rate),
      })),
    };
  }

  private today() {
    const date = new Date();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${date.getFullYear()}-${month}-${day}`;
  }
}
