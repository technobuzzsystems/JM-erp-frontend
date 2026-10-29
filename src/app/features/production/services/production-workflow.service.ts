import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';

export interface JobCardListResponse {
  total: number;
  page: number;
  limit: number;
  jobCards: any[];
}

@Injectable({ providedIn: 'root' })
export class ProductionWorkflowService {
  private readonly api = inject(ApiService);

  getStageJobs(stageKey: string, params: Record<string, string | number>): Observable<JobCardListResponse> {
    return this.api.get<JobCardListResponse>('job-cards', {
      ...params,
      workflow_stage: stageKey,
    });
  }

  runWorkflowAction(jobCardId: number, action: string, payload: Record<string, unknown> = {}): Observable<any> {
    return this.api.put<any>(`job-cards/${jobCardId}/workflow`, {
      action,
      ...payload,
    });
  }
}
