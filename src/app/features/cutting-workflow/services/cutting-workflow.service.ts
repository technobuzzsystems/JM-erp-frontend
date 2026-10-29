import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { CuttingWorkflowTab } from '../constants/cutting-workflow.config';

export interface CuttingWorkflowResponse {
  tab: CuttingWorkflowTab;
  total: number;
  page: number;
  limit: number;
  jobCards: any[];
}

@Injectable({ providedIn: 'root' })
export class CuttingWorkflowService {
  private readonly api = inject(ApiService);

  getJobs(tab: CuttingWorkflowTab, params: Record<string, string | number> = {}): Observable<CuttingWorkflowResponse> {
    return this.api.get<CuttingWorkflowResponse>('job-cards/cutting-workflow', {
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
