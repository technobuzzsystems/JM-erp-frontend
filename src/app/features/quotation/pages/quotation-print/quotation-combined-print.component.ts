import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { NotificationService } from '../../../../core/services/notification.service';
import { Quotation, QuotationItem, QuotationService } from '../../quotation.service';

interface CombinedLine extends QuotationItem {
  sr_no: number;
}

@Component({
  selector: 'app-quotation-combined-print',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="no-print flex items-center justify-between mb-4">
      <a routerLink="/quotations" class="text-xs font-semibold text-emerald-700">Back to Quotations</a>
      <button type="button" (click)="print()"
              class="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold">Print / Save PDF</button>
    </div>

    <article *ngIf="ready()" class="quote-sheet">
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
            <strong>{{ customerName() }}</strong>
            <div class="pre">{{ customerAddress() }}</div>
          </td>
          <td colspan="2" class="label">QUOTATION NO</td>
          <td class="meta-value">{{ quotationNumbers() }}</td>
        </tr>
        <tr>
          <td colspan="2" class="label">DATE</td>
          <td class="meta-value">{{ formatDate(quotationDate()) }}</td>
        </tr>
        <tr>
          <td colspan="2" class="label">PAYMENT TERMS</td>
          <td class="meta-value">{{ paymentTerms() }}</td>
        </tr>
        <tr class="cols">
          <th>SR NO.</th>
          <th>PARTICULAR</th>
          <th>QTY</th>
          <th>RATE</th>
          <th>AMOUNT</th>
        </tr>
        <tr *ngFor="let item of lines()">
          <td class="center">{{ item.sr_no }}</td>
          <td class="pre particular">{{ item.particular }}</td>
          <td class="center">{{ item.quantity | number:'1.0-2' }} {{ item.unit }}</td>
          <td class="num">{{ item.rate | number:'1.2-2' }}</td>
          <td class="num">{{ item.amount | number:'1.2-2' }}</td>
        </tr>
        <tr class="foot-row">
          <td colspan="2" class="terms">
            <p *ngIf="notes()" class="note">* {{ notes() }}</p>
            <p class="terms-title">Terms and Conditions:</p>
            <div class="pre">{{ terms() }}</div>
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
                <td class="num">{{ taxable() | number:'1.2-2' }}</td>
              </tr>
              <tr *ngIf="intraState()">
                <td class="label">SGST 9%</td>
                <td class="num">{{ halfTax() | number:'1.2-2' }}</td>
                <td class="label">EXTRA</td>
                <td class="num">{{ extra() | number:'1.2-2' }}</td>
              </tr>
              <tr *ngIf="intraState()">
                <td class="label">CGST 9%</td>
                <td class="num">{{ halfTax() | number:'1.2-2' }}</td>
                <td class="label">{{ discount() ? 'DISCOUNT' : '' }}</td>
                <td class="num">{{ discount() ? '-' + (discount() | number:'1.2-2') : '' }}</td>
              </tr>
              <tr *ngIf="!intraState()">
                <td class="label">IGST 18%</td>
                <td class="num">{{ taxAmount() | number:'1.2-2' }}</td>
                <td class="label">EXTRA</td>
                <td class="num">{{ extra() | number:'1.2-2' }}</td>
              </tr>
              <tr>
                <td class="label">R/O</td>
                <td class="num">{{ roundOff() | number:'1.2-2' }}</td>
                <td></td>
                <td></td>
              </tr>
              <tr>
                <td class="label grand" colspan="3">GRAND TOTAL</td>
                <td class="num grand">{{ grandTotal() | number:'1.2-2' }}</td>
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
export class QuotationCombinedPrintComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly quotationsApi = inject(QuotationService);
  private readonly notification = inject(NotificationService);

  ready = signal(false);
  customerName = signal('');
  customerAddress = signal('');
  quotationNumbers = signal('');
  quotationDate = signal('');
  paymentTerms = signal('');
  terms = signal('');
  notes = signal('');
  lines = signal<CombinedLine[]>([]);
  taxable = signal(0);
  extra = signal(0);
  discount = signal(0);
  private gstNumber = '';

  ngOnInit() {
    const ids = String(this.route.snapshot.queryParamMap.get('ids') || '')
      .split(',')
      .map((value) => Number(value))
      .filter((id) => Number.isInteger(id) && id > 0);
    if (ids.length < 2) {
      this.notification.error('Select at least two quotations of the same customer.');
      return;
    }
    forkJoin(ids.map((id) => this.quotationsApi.get(id))).subscribe({
      next: (quotes) => this.apply(quotes),
      error: () => this.notification.error('Could not open these quotations together.'),
    });
  }

  intraState() {
    const gst = this.gstNumber.trim().toUpperCase();
    return gst.length < 2 || gst.slice(0, 2) === '27';
  }

  taxAmount() {
    return Math.round(((this.taxable() + this.extra() - this.discount()) * 18)) / 100;
  }

  halfTax() {
    const half = Math.round((this.taxAmount() / 2) * 100) / 100;
    return half;
  }

  grandTotal() {
    return Math.round(this.taxable() + this.extra() - this.discount() + this.taxAmount());
  }

  roundOff() {
    const exact = this.taxable() + this.extra() - this.discount() + this.taxAmount();
    return Math.round((this.grandTotal() - exact) * 100) / 100;
  }

  formatDate(value: string) {
    const [year, month, day] = String(value || '').split('-');
    if (!year || !month || !day) return value;
    return `${day}/${month}/${year}`;
  }

  print() {
    window.print();
  }

  private apply(quotes: Quotation[]) {
    const first = quotes[0];
    const lines: CombinedLine[] = [];
    quotes.forEach((quote) => {
      (quote.items || []).forEach((item) => {
        lines.push({
          sr_no: lines.length + 1,
          particular: item.particular,
          quantity: Number(item.quantity),
          unit: item.unit,
          rate: Number(item.rate),
          amount: Number(item.amount ?? (Number(item.quantity) * Number(item.rate))),
        });
      });
    });
    const taxable = Math.round(lines.reduce((sum, item) => sum + Number(item.amount || 0), 0) * 100) / 100;
    const extra = Math.round(quotes.reduce((sum, quote) => sum + (Number(quote.extra_amount) || 0), 0) * 100) / 100;
    const discount = Math.round(quotes.reduce((sum, quote) => sum + (Number(quote.discount_amount) || 0), 0) * 100) / 100;
    const notes = quotes.map((quote) => String(quote.notes || '').trim()).filter(Boolean);
    this.customerName.set(first.customer_name);
    this.customerAddress.set(first.customer_address || '');
    this.quotationNumbers.set(quotes.map((quote) => quote.quotation_number).join(', '));
    this.quotationDate.set(quotes.map((quote) => quote.quotation_date).sort().at(-1) || first.quotation_date);
    this.paymentTerms.set(first.payment_terms || '');
    this.terms.set(first.terms_and_conditions || '');
    this.notes.set(notes.join('\n'));
    this.gstNumber = first.customer_gst_number || '';
    this.lines.set(lines);
    this.taxable.set(taxable);
    this.extra.set(extra);
    this.discount.set(discount);
    this.ready.set(true);
  }
}
