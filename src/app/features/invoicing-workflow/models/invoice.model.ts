export interface InvoiceCustomer {
  id: number;
  name: string;
  company_name: string;
  mobile: string;
  email?: string;
  gst_number?: string;
  address?: string;
}

export interface InvoiceJobCard {
  id: number;
  job_number: string;
  job_date?: string;
  material_name: string;
  thickness_mm: number;
  gas_type: string;
  bending_required: boolean;
  with_material: boolean;
  customer_challan_no?: string;
  customer_po_no?: string;
  billing_date?: string;
  status?: string;
  billing_status?: string;
  description?: string;
  job_type?: string;
  job_qty?: number | null;
  bending_stroke?: number;
  welding_qty?: number;
  buffing_qty?: number;
  subtotal?: number;
  discount?: number;
  taxable_amount?: number;
  tax_amount?: number;
  total_amount?: number;
}

export interface InvoiceItem {
  id?: number;
  invoice_id?: number;
  job_card_id?: number | null;
  job_number?: string | null;
  product_id?: number | null;
  item_name: string;
  description?: string;
  quantity: number;
  unit?: string;
  rate: number;
  discount?: number;
  tax_rate?: number;
  tax_amount?: number;
  amount: number;
}

export interface InvoicePayment {
  id: number;
  payment_code: string;
  amount: number;
  payment_date: string;
  payment_mode: string;
  reference_no?: string;
  created_at?: string;
}

export interface InvoiceDetail {
  id?: number;
  job_card_id?: number;
  customer_id?: number;
  invoice_number: string;
  invoice_type: string;
  subtotal: number;
  discount?: number;
  taxable_amount?: number;
  tax_rate_pct: number;
  tax_amount: number;
  cgst?: number;
  sgst?: number;
  igst?: number;
  other_charges?: number;
  round_off?: number;
  total_amount: number;
  paid_amount?: number;
  balance_due?: number;
  payments?: InvoicePayment[];
  status?: string;
  invoice_date?: string;
  due_date?: string;
  created_at?: string;
  job_card_count?: number;
  customer?: InvoiceCustomer | null;
  jobCard?: InvoiceJobCard | null;
  jobCards?: InvoiceJobCard[];
  items?: InvoiceItem[];
}

export interface InvoiceListResponse {
  total: number;
  page: number;
  limit: number;
  invoices: InvoiceDetail[];
}

export interface CreateInvoicePayload {
  job_card_id: number;
  customer_id: number;
  invoice_type: string;
  subtotal: number;
  tax_rate_pct?: number;
  quantity?: number;
  unit_price?: number;
}

export interface BillableJobCard {
  id: number;
  job_number: string;
  job_date?: string;
  customer_id: number;
  customer?: InvoiceCustomer | null;
  customer_po_no?: string;
  customer_challan_no?: string;
  description: string;
  job_type: string;
  material_name: string;
  thickness_mm: number;
  gas_type?: string;
  bending_required?: boolean;
  with_material?: boolean;
  quantity?: number | null;
  subtotal: number;
  tax_amount: number;
  total_amount: number;
  billing_status: string;
  status: string;
}

export interface BillableJobCardsResponse {
  customer: InvoiceCustomer;
  total: number;
  page: number;
  limit: number;
  jobCards: BillableJobCard[];
}

export interface MergeJobCardsPayload {
  customer_id: number;
  job_card_ids: number[];
  invoice_date?: string;
  due_date?: string;
  invoice_type?: string;
  discount?: number;
  other_charges?: number;
  round_off?: number;
  tax_rate_pct?: number;
}

export function billingStatusLabel(status?: string | null): string {
  switch (status) {
    case 'FULLY_INVOICED':
      return 'Fully Invoiced';
    case 'PARTIALLY_INVOICED':
      return 'Partially Invoiced';
    case 'UNBILLED':
      return 'Unbilled';
    default:
      return status || 'Unbilled';
  }
}
