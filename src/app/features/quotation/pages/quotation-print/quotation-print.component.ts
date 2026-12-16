import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { NotificationService } from '../../../../core/services/notification.service';
import { Quotation, QuotationService } from '../../quotation.service';

@Component({
  selector: 'app-quotation-print',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="no-print flex items-center justify-between mb-4">
      <a routerLink="/quotations" class="text-xs font-semibold text-emerald-700">Back to Quotations</a>
      <div class="flex gap-2">
        <a *ngIf="quote() as current" [routerLink]="['/quotations', current.id, 'edit']"
           class="px-4 py-2 rounded-xl border border-gray-200 text-xs font-bold">Edit</a>
        <button type="button" (click)="print()"
                class="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold">Print / Save PDF</button>
      </div>
    </div>

    <article *ngIf="quote() as current" class="quote-sheet">
      <table class="sheet">
        <colgroup>
          <col class="c-sr">
          <col class="c-part">
          <col class="c-qty">
          <col class="c-rate">
          <col class="c-amt">
        </colgroup>
        <tr>
          <td colspan="5" class="head">
            <div class="company">JM LASER</div>
            <div class="company" style="margin-top: 2px;">JM Engineering</div>
            <div>Factory/Office: Sr. No.44/20, Gala no.7</div>
            <div>Renuka Inds Estate, Darshana Properties, Narhe, Pune</div>
            <div>E-mail: amoldoundaj&#64;gmail.com</div>
            <div>GSTIN/UIN: 27BLIPS3860G1ZR</div>
            <div>State Name: Maharashtra, Code: 27</div>
          </td>
        </tr>
        <tr>
          <td colspan="5" class="title">QUOTATION</td>
        </tr>
        <tr>
          <td colspan="2" rowspan="3" class="customer">
            <strong>{{ current.customer_name }}</strong>
            <div class="pre">{{ current.customer_address }}</div>
          </td>
          <td colspan="2" class="label">QUOTATION NO</td>
          <td class="meta-value">{{ current.quotation_number }}</td>
        </tr>
        <tr>
          <td colspan="2" class="label">DATE</td>
          <td class="meta-value">{{ formatDate(current.quotation_date) }}</td>
        </tr>
        <tr>
          <td colspan="2" class="label">PAYMENT TERMS</td>
          <td class="meta-value">{{ current.payment_terms }}</td>
        </tr>
        <tr class="cols">
          <th>SR NO.</th>
          <th>PARTICULAR</th>
          <th>QTY</th>
          <th>RATE</th>
          <th>AMOUNT</th>
        </tr>
        <tr *ngFor="let item of current.items">
          <td class="center">{{ item.sr_no }}</td>
          <td class="pre particular">{{ item.particular }}</td>
          <td class="center">{{ item.quantity | number:'1.0-2' }} {{ item.unit }}</td>
          <td class="num">{{ item.rate | number:'1.2-2' }}</td>
          <td class="num">{{ item.amount | number:'1.2-2' }}</td>
        </tr>
        <tr class="foot-row">
          <td colspan="2" class="terms">
            <p *ngIf="current.notes" class="note">* {{ current.notes }}</p>
            <p class="terms-title">Terms and Conditions:</p>
            <div class="pre">{{ current.terms_and_conditions }}</div>
          </td>
          <td colspan="3" class="totals-wrap">
            <table class="totals">
              <colgroup>
                <col class="t-label">
                <col class="t-value">
                <col class="t-extra">
                <col class="t-extra-value">
              </colgroup>
              <tr>
                <td class="label" colspan="3">TOTAL AMOUNT</td>
                <td class="num">{{ current.taxable_amount | number:'1.2-2' }}</td>
              </tr>
              <tr *ngIf="!current.igst_amount">
                <td class="label">SGST 9%</td>
                <td class="num">{{ current.sgst_amount | number:'1.2-2' }}</td>
                <td class="label">EXTRA</td>
                <td class="num">{{ current.extra_amount | number:'1.2-2' }}</td>
              </tr>
              <tr *ngIf="!current.igst_amount">
                <td class="label">CGST 9%</td>
                <td class="num">{{ current.cgst_amount | number:'1.2-2' }}</td>
                <td class="label">{{ current.discount_amount ? 'DISCOUNT' : '' }}</td>
                <td class="num">{{ current.discount_amount ? '-' + (current.discount_amount | number:'1.2-2') : '' }}</td>
              </tr>
              <tr *ngIf="current.igst_amount">
                <td class="label">IGST 18%</td>
                <td class="num">{{ current.igst_amount | number:'1.2-2' }}</td>
                <td class="label">EXTRA</td>
                <td class="num">{{ current.extra_amount | number:'1.2-2' }}</td>
              </tr>
              <tr>
                <td class="label">R/O</td>
                <td class="num">{{ current.round_off | number:'1.2-2' }}</td>
                <td></td>
                <td></td>
              </tr>
              <tr>
                <td class="label grand" colspan="3">GRAND TOTAL</td>
                <td class="num grand">{{ current.grand_total | number:'1.2-2' }}</td>
              </tr>
            </table>
          </td>
        </tr>
        <tr>
          <td colspan="5" class="sign">FOR JM LASER</td>
        </tr>
      </table>
    </article>
  `,
  styles: [`
    :host { display: block; height: auto; }
    .quote-sheet {
      width: 190mm;
      max-width: 100%;
      margin: 0 auto;
      background: #fff;
      color: #000;
      font-family: Arial, Helvetica, sans-serif;
      font-size: 12px;
      line-height: 1.35;
    }
    .sheet { width: 100%; border-collapse: collapse; table-layout: fixed; }
    .c-sr { width: 8%; }
    .c-part { width: 46%; }
    .c-qty { width: 14%; }
    .c-rate { width: 16%; }
    .c-amt { width: 16%; }
    .sheet th, .sheet td { border: 1px solid #000; padding: 5px 6px; vertical-align: top; }
    .head { text-align: center; padding: 8px 8px 6px; }
    .company { font-size: 16px; font-weight: 700; letter-spacing: 0.4px; margin-bottom: 2px; }
    .head div { font-size: 11px; line-height: 1.35; }
    .title { text-align: center; font-weight: 700; letter-spacing: 1.5px; font-size: 13px; padding: 5px; }
    .customer strong { display: block; font-size: 13px; margin-bottom: 2px; }
    .label { font-weight: 700; white-space: nowrap; vertical-align: middle; }
    .meta-value { vertical-align: middle; word-break: break-word; }
    .cols th { text-align: center; font-weight: 700; vertical-align: middle; padding: 4px 6px; }
    .particular { word-break: break-word; }
    .num { text-align: right; white-space: nowrap; vertical-align: top; }
    .center { text-align: center; white-space: nowrap; vertical-align: top; }
    .pre { white-space: pre-wrap; }
    .foot-row { break-inside: avoid; page-break-inside: avoid; }
    .terms { padding: 6px 8px; }
    .terms-title { font-weight: 700; margin: 6px 0 2px; }
    .note { margin: 0 0 4px; }
    .totals-wrap { padding: 0 !important; height: 1px; }
    .totals { width: calc(100% + 2px); height: calc(100% + 2px); margin: -1px; border-collapse: collapse; table-layout: fixed; }
    .t-label { width: 30%; }
    .t-value { width: 26%; }
    .t-extra { width: 18%; }
    .t-extra-value { width: 26%; }
    .totals td { border: 1px solid #000; padding: 5px 6px; }
    .grand { font-weight: 700; }
    .sign { text-align: right; font-weight: 700; letter-spacing: 0.3px; padding: 18px 8px 8px; vertical-align: bottom; }
    @media print {
      :host, .quote-sheet { height: auto !important; min-height: 0 !important; flex: none !important; }
      .quote-sheet { width: 100% !important; max-width: none !important; margin: 0 !important; }
      .sheet th, .sheet td, .totals td { padding: 4px 6px !important; }
      .sign { padding: 16px 8px 8px !important; }
    }
  `],
})
export class QuotationPrintComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly quotationsApi = inject(QuotationService);
  private readonly notification = inject(NotificationService);

  quote = signal<Quotation | null>(null);

  ngOnInit() {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.quotationsApi.get(id).subscribe({
      next: (quotation) => this.quote.set(quotation),
      error: () => this.notification.error('Quotation not found.'),
    });
  }

  formatDate(value: string) {
    const [year, month, day] = String(value || '').split('-');
    if (!year || !month || !day) return value;
    return `${day}/${month}/${year}`;
  }

  print() {
    window.print();
  }
}
