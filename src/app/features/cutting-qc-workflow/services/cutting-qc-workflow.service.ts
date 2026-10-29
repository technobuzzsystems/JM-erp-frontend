import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { CuttingQcTab } from '../constants/cutting-qc-workflow.config';

export interface CuttingQcWorkflowResponse {
  tab: CuttingQcTab;
  total: number;
  page: number;
  limit: number;
  jobCards: any[];
}

@Injectable({ providedIn: 'root' })
export class CuttingQcWorkflowService {
  private readonly api = inject(ApiService);

  getJobs(tab: CuttingQcTab, params: Record<string, string | number> = {}): Observable<CuttingQcWorkflowResponse> {
    return this.api.get<CuttingQcWorkflowResponse>('job-cards/cutting-qc-workflow', {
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
