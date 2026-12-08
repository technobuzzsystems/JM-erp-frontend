import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  challanNumber,
  customerLabel,
} from '../../constants/dispatch-workflow.config';

export interface ChallanLineItem {
  description: string;
  material_details?: string | null;
  quantity: number | string;
  unit?: string | null;
}

export interface ChallanJobData {
  job_number?: string;
  challan_number?: string | null;
  our_bill_challan?: string | null;
  challan_date?: string | null;
  vehicle_number?: string | null;
  driver_name?: string | null;
  transporter_name?: string | null;
  lr_number?: string | null;
  challan_remarks?: string | null;
  customer?: {
    company_name?: string;
    name?: string;
    address?: string;
    mobile?: string;
    gst_number?: string;
  } | null;
  taxInvoice?: { invoice_number?: string } | null;
  deliveryChallanInvoice?: { invoice_number?: string } | null;
  description?: string | null;
  job_qty_req?: number | null;
  job_qty?: number | null;
  charge_qty?: number | null;
  unit_price?: number | null;
  charges_amount?: number | null;
  material_name?: string | null;
  thickness_mm?: number | null;
  customer_po_no?: string | null;
  billing_date?: string | null;
  customer_address?: string | null;
  delivery_address?: string | null;
  customer_mobile?: string | null;
  items?: ChallanLineItem[] | null;
}

@Component({
  selector: 'app-challan-print',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './challan-print.component.html',
  styleUrl: './challan-print.component.scss',
})
export class ChallanPrintComponent {
  @Input({ required: true }) job!: ChallanJobData;
  @Input() challanInvoiceNumber?: string | null;

  displayChallanNumber(): string {
    if (this.challanInvoiceNumber) return this.challanInvoiceNumber;
    return challanNumber(this.job);
  }

  displayCustomer(): string {
    return customerLabel(this.job);
  }

  displayDate(value?: string | null): string {
    if (!value) return '';
    return value.slice(0, 10);
  }

  displayQuantity(): string {
    const qty = this.job.charge_qty ?? this.job.job_qty_req ?? this.job.job_qty;
    if (qty == null || qty === 0) return '';
    return qty + ' NOS';
  }

  displayUnitPrice(): string {
    const up = this.job.unit_price;
    if (up == null || Number(up) === 0) return '';
    return Number(up).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  displayAmount(): string {
    const amt = this.job.charges_amount;
    if (amt == null || Number(amt) === 0) return '';
    return Number(amt).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  displayDescription(): string {
    if (this.job.description) return this.job.description;
    const parts: string[] = [];
    if (this.job.material_name) parts.push(this.job.material_name);
    if (this.job.thickness_mm) parts.push(this.job.thickness_mm + 'mm');
    return parts.join(' - ') || 'Laser Cutting Job';
  }

  displayCustomerAddress(): string {
    return this.job.delivery_address || this.job.customer_address || this.job.customer?.address || '';
  }
}
