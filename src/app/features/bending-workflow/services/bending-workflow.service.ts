import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { BendingWorkflowTab } from '../constants/bending-workflow.config';

export interface BendingWorkflowResponse {
  tab: BendingWorkflowTab;
  total: number;
  page: number;
  limit: number;
  jobCards: any[];
}

@Injectable({ providedIn: 'root' })
export class BendingWorkflowService {
  private readonly api = inject(ApiService);

  getJobs(tab: BendingWorkflowTab, params: Record<string, string | number> = {}): Observable<BendingWorkflowResponse> {
    return this.api.get<BendingWorkflowResponse>('job-cards/bending-workflow', {
      tab,
      ...params,
    });
  }

  runAction(
    jobCardId: number,
    action: string,
    payload: Record<string, unknown> = {}
  ): Observable<any> {
    return this.api.put<any>(`job-cards/${jobCardId}/workflow`, {
      action,
      ...payload,
    });
  }
}
