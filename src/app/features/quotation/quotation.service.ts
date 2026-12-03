import { Injectable, inject } from '@angular/core';
import { ApiService } from '../../core/services/api.service';

export interface QuotationItem {
  id?: number;
  sr_no?: number;
  particular: string;
  quantity: number;
  unit: string;
  rate: number;
  amount?: number;
}

export interface Quotation {
  id: number;
  quotation_number: string;
  quotation_date: string;
  customer_id: number;
  customer_name: string;
  customer_address: string;
  customer_gst_number: string;
  status: string;
  payment_terms: string;
  notes: string;
  terms_and_conditions: string;
  extra_amount: number;
  discount_amount?: number;
  taxable_amount: number;
  tax_rate_pct: number;
  cgst_amount: number;
  sgst_amount: number;
  igst_amount: number;
  round_off: number;
  grand_total: number;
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
  items: QuotationItem[];
}

export interface JobCardOption {
  id: number;
  job_number: string;
  job_date?: string;
  status?: string;
  material_name?: string;
  thickness_mm?: number | null;
  customer_id: number;
  customer_name: string;
}

export interface ReportCalculation {
  job_card_id?: number | null;
  job_number?: string;
  customer_id: number;
  customer_name: string;
  customer_address: string;
  customer_gst_number: string;
  report_filename: string;
  particular: string;
  quantity: number;
  unit: string;
  rate: number;
  amount: number;
  material_weight_kg: number;
  material_cost: number;
  cutting_cost: number;
  punch_cost: number;
  bending_cost: number;
  fabrication_cost: number;
  powder_coating_cost: number;
  welding_required: boolean;
  welding_type: string | null;
  welding_cost: number;
  total_job_cost: number;
  formulas?: Record<string, string | null>;
  warnings?: string[];
}

export interface QuotationPayload {
  customer_id: number | null;
  quotation_date: string;
  customer_name: string;
  customer_address: string;
  customer_gst_number: string;
  payment_terms: string;
  notes: string;
  terms_and_conditions: string;
  extra_amount: number;
  discount_amount?: number;
  items: QuotationItem[];
}

@Injectable({ providedIn: 'root' })
export class QuotationService {
  private readonly api = inject(ApiService);

  searchJobCards(search: string) {
    return this.api.get<{ jobCards: JobCardOption[] }>('quotations/job-cards', { search });
  }

  calculate(customerId: number, file: File, options?: { bendingCost?: number; fabricationCost?: number; powderCoatingCost?: number; weldingRequired?: boolean; weldingType?: string; weldingCost?: number; customerProvidesMaterial?: boolean; cuttingRate?: number; saveCuttingRate?: boolean }) {
    const body = new FormData();
    body.append('customer_id', String(customerId));
    body.append('bending_cost', String(options?.bendingCost || 0));
    body.append('fabrication_cost', String(options?.fabricationCost || 0));
    body.append('powder_coating_cost', String(options?.powderCoatingCost || 0));
    body.append('welding_required', options?.weldingRequired ? 'true' : 'false');
    body.append('welding_type', options?.weldingType || '');
    body.append('welding_cost', String(options?.weldingCost || 0));
    body.append('customer_provides_material', options?.customerProvidesMaterial ? 'true' : 'false');
    if (options?.cuttingRate != null && options.cuttingRate > 0) {
      body.append('cutting_rate', String(options.cuttingRate));
    }
    if (options?.saveCuttingRate) {
      body.append('save_cutting_rate', 'true');
    }
    body.append('file', file);
    return this.api.uploadFile<ReportCalculation>('quotations/calculate', body);
  }

  createFromReport(fields: {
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
    bending_cost: number;
    fabrication_cost: number;
    powder_coating_cost: number;
    welding_required: boolean;
    welding_type: string;
    welding_cost: number;
    customer_provides_material: boolean;
    cutting_rate?: number;
    save_cutting_rate?: boolean;
  }, file: File) {
    const body = new FormData();
    body.append('customer_id', String(fields.customer_id));
    body.append('customer_name', fields.customer_name || '');
    body.append('customer_address', fields.customer_address || '');
    body.append('customer_gst_number', fields.customer_gst_number || '');
    body.append('quotation_date', fields.quotation_date);
    body.append('payment_terms', fields.payment_terms || '');
    body.append('notes', fields.notes || '');
    body.append('terms_and_conditions', fields.terms_and_conditions || '');
    body.append('extra_amount', String(fields.extra_amount || 0));
    body.append('discount_amount', String(fields.discount_amount || 0));
    body.append('bending_cost', String(fields.bending_cost || 0));
    body.append('fabrication_cost', String(fields.fabrication_cost || 0));
    body.append('powder_coating_cost', String(fields.powder_coating_cost || 0));
    body.append('welding_required', fields.welding_required ? 'true' : 'false');
    body.append('welding_type', fields.welding_type || '');
    body.append('welding_cost', String(fields.welding_cost || 0));
    body.append('customer_provides_material', fields.customer_provides_material ? 'true' : 'false');
    if (fields.cutting_rate != null && fields.cutting_rate > 0) {
      body.append('cutting_rate', String(fields.cutting_rate));
    }
    if (fields.save_cutting_rate) {
      body.append('save_cutting_rate', 'true');
    }
    body.append('file', file);
    return this.api.uploadFile<Quotation>('quotations/from-report', body);
  }

  list(params?: { search?: string; status?: string }) {
    return this.api.get<{ quotations: Quotation[] }>('quotations', params);
  }

  get(id: number) {
    return this.api.get<Quotation>(`quotations/${id}`);
  }

  defaults() {
    return this.api.get<{ payment_terms: string; terms_and_conditions: string; tax_rate_pct: number }>('quotations/defaults');
  }

  create(body: QuotationPayload) {
    return this.api.post<Quotation>('quotations', body);
  }

  update(id: number, body: QuotationPayload) {
    return this.api.put<Quotation>(`quotations/${id}`, body);
  }

  setStatus(id: number, status: string) {
    return this.api.patch<Quotation>(`quotations/${id}/status`, { status });
  }

  remove(id: number) {
    return this.api.delete<{ message: string }>(`quotations/${id}`);
  }
}
