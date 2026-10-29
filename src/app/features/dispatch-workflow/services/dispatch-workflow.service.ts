import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { InvoiceDetail } from '../../invoicing-workflow/models/invoice.model';
import { DispatchTab } from '../constants/dispatch-workflow.config';

export interface DispatchWorkflowResponse {
  tab: DispatchTab;
  total: number;
  page: number;
  limit: number;
  jobCards: any[];
}

export interface CreateChallanPayload {
  auto_generate_challan?: boolean;
  challan_number?: string;
  challan_date: string;
  vehicle_number: string;
  driver_name?: string | null;
  transporter_name?: string | null;
  lr_number?: string | null;
  remarks?: string | null;
}

@Injectable({ providedIn: 'root' })
export class DispatchWorkflowService {
  private readonly api = inject(ApiService);

  getJobs(tab: DispatchTab, params: Record<string, string | number> = {}): Observable<DispatchWorkflowResponse> {
    return this.api.get<DispatchWorkflowResponse>('job-cards/dispatch-workflow', {
      tab,
      ...params,
    });
  }

  runAction(jobCardId: number, action: string, payload: object = {}): Observable<any> {
    return this.api.put<any>(`job-cards/${jobCardId}/workflow`, {
      action,
      ...payload,
    });
  }

  createChallan(jobCardId: number, payload: CreateChallanPayload): Observable<any> {
    return this.runAction(jobCardId, 'create_delivery_challan', payload);
  }

  assignDispatch(jobCardId: number, dispatchUserId: number): Observable<any> {
    return this.api.put<any>(`job-cards/${jobCardId}/assign-dispatch`, {
      dispatch_user_id: dispatchUserId,
    });
  }

  getDispatchUsers(): Observable<{ operators: Array<{ id: number; full_name?: string; username?: string; role?: string | null }> }> {
    return this.api.get('job-cards/assignable-operators', { type: 'dispatch' });
  }

  markDispatched(jobCardId: number): Observable<any> {
    return this.runAction(jobCardId, 'mark_dispatched');
  }

  getInvoice(id: number): Observable<InvoiceDetail> {
    return this.api.get<InvoiceDetail>(`invoices/${id}`);
  }
}
