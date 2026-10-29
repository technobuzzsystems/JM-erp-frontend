import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { BendingQcTab } from '../constants/bending-qc-workflow.config';

export interface BendingQcWorkflowResponse {
  tab: BendingQcTab;
  total: number;
  page: number;
  limit: number;
  jobCards: any[];
}

@Injectable({ providedIn: 'root' })
export class BendingQcWorkflowService {
  private readonly api = inject(ApiService);

  getJobs(tab: BendingQcTab, params: Record<string, string | number> = {}): Observable<BendingQcWorkflowResponse> {
    return this.api.get<BendingQcWorkflowResponse>('job-cards/bending-qc-workflow', {
      tab,
      ...params,
    });
  }

  runAction(jobCardId: number, action: string, payload: Record<string, unknown> = {}): Observable<any> {
    return this.api.put<any>(`job-cards/${jobCardId}/workflow`, {
      action,
      ...payload,
    });
  }
}
