import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import {
  ParsedProductionReport,
  ProductionReportConfirmResponse,
  ProductionReportParseResponse,
} from '../models/production-report.model';

@Injectable({ providedIn: 'root' })
export class ProductionReportService {
  private readonly api = inject(ApiService);

  parse(file: File, jobCardId?: number | null): Observable<ProductionReportParseResponse> {
    const formData = new FormData();
    formData.append('file', file);
    if (jobCardId != null) {
      formData.append('job_card_id', String(jobCardId));
    }
    return this.api.uploadFile<ProductionReportParseResponse>('production-reports/parse', formData);
  }

  confirm(
    jobCardId: number,
    payload: {
      data: ParsedProductionReport;
      confidence?: Record<string, number>;
      parsingMethod?: string | null;
      attachmentId?: number | null;
      originalFilename?: string | null;
      sourceFilePath?: string | null;
      fileMimeType?: string | null;
    }
  ): Observable<ProductionReportConfirmResponse> {
    return this.api.post<ProductionReportConfirmResponse>(
      `production-reports/${jobCardId}/confirm`,
      payload
    );
  }

  getByJobCardId(jobCardId: number): Observable<any> {
    return this.api.get(`production-reports/job-card/${jobCardId}`);
  }
}
