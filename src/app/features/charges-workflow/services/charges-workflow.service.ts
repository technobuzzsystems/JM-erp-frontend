import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { JobCardDetail } from '../../job-card/models/job-card.model';

export interface ChargesWorkflowResponse {
  total: number;
  page: number;
  limit: number;
  jobCards: any[];
}

export interface MarkChargesPayload {
  charge_qty: number;
  unit_price: number;
}

@Injectable({ providedIn: 'root' })
export class ChargesWorkflowService {
  private readonly api = inject(ApiService);

  getJobs(params: Record<string, string | number> = {}): Observable<ChargesWorkflowResponse> {
    return this.api.get<ChargesWorkflowResponse>('job-cards', {
      workflow_stage: 'charges',
      ...params,
    });
  }

  getJobDetail(id: number): Observable<JobCardDetail> {
    return this.api.get<JobCardDetail>(`job-cards/${id}`);
  }

  markCharges(id: number, payload: MarkChargesPayload): Observable<JobCardDetail> {
    return this.api.post<JobCardDetail>(`job-cards/${id}/mark-charges`, payload);
  }
}
