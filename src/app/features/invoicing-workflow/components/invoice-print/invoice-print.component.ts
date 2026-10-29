import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { InvoiceDetail } from '../../models/invoice.model';

@Component({
  selector: 'app-invoice-print',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './invoice-print.component.html',
  styleUrl: './invoice-print.component.scss',
})
export class InvoicePrintComponent {
  @Input({ required: true }) invoice!: InvoiceDetail;
  @Input() isDraft = false;

  readonly companyGstin = 'GSTIN-PLACEHOLDER';

  displayDate(value?: string | null): string {
    if (!value) return 'N/A';
    return value.slice(0, 10);
  }

  linkedJobCards() {
    if (this.invoice.jobCards?.length) return this.invoice.jobCards;
    return this.invoice.jobCard ? [this.invoice.jobCard] : [];
  }

  isMerged(): boolean {
    return this.linkedJobCards().length > 1;
  }

  includedJobCardsLabel(): string {
    const numbers = this.linkedJobCards().map((job) => job.job_number).filter(Boolean);
    return numbers.length ? numbers.join(', ') : 'N/A';
  }

  jobCardCount(): number {
    return this.invoice.job_card_count || this.linkedJobCards().length || 0;
  }

  items() {
    return this.invoice.items || [];
  }

  hasLineItems(): boolean {
    return this.items().length > 0;
  }

  itemsForJob(jobCardId: number) {
    return this.items().filter((item) => item.job_card_id === jobCardId);
  }

  uniquePoNumbers(): string {
    const pos = [...new Set(
      this.linkedJobCards()
        .map((job) => job.customer_po_no)
        .filter((value): value is string => Boolean(value))
    )];
    return pos.length ? pos.join(', ') : 'N/A';
  }

  uniqueChallanNumbers(): string {
    const values = [...new Set(
      this.linkedJobCards()
        .map((job) => job.customer_challan_no)
        .filter((value): value is string => Boolean(value))
    )];
    return values.length ? values.join(', ') : 'N/A';
  }

  showIgst(): boolean {
    return Number(this.invoice.igst || 0) > 0;
  }

  cgstAmount(): number {
    if (this.invoice.cgst != null) return Number(this.invoice.cgst);
    return this.showIgst() ? 0 : this.invoice.tax_amount / 2;
  }

  sgstAmount(): number {
    if (this.invoice.sgst != null) return Number(this.invoice.sgst);
    return this.showIgst() ? 0 : this.invoice.tax_amount / 2;
  }

  igstAmount(): number {
    return Number(this.invoice.igst || 0);
  }

  serviceTitle(job?: { bending_required?: boolean } | null): string {
    if (job?.bending_required) return 'Laser Cutting & Bending Services';
    return 'Laser Cutting Services';
  }

  serviceDescription(): string {
    const job = this.invoice.jobCard;
    if (!job) return 'Laser Cutting & Bending Services';
    const parts = [
      `Laser Cutting - ${job.material_name} ${job.thickness_mm}mm`,
      job.gas_type ? `Gas: ${job.gas_type}` : '',
      job.with_material ? 'With Material' : 'Without Material',
      job.bending_required ? 'Including Bending' : '',
    ].filter(Boolean);
    return parts.join(' | ');
  }

  jobQty(job?: { job_qty?: number | null } | null): number {
    const qty = Number(job?.job_qty);
    return Number.isFinite(qty) && qty > 0 ? qty : 1;
  }

  jobRate(job: { job_qty?: number | null; subtotal?: number }): number {
    const amount = Number(job.subtotal || 0);
    return amount / this.jobQty(job);
  }

  halfTax(): number {
    return this.invoice.tax_amount / 2;
  }
}
