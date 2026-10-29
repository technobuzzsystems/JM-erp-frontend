import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { JobCardAttachment, JobCardAttachmentType, JobCardDetail } from '../models/job-card.model';

@Injectable({ providedIn: 'root' })
export class JobCardService {
  private readonly api = inject(ApiService);

  getById(id: number): Observable<JobCardDetail> {
    return this.api.get<JobCardDetail>(`job-cards/${id}`);
  }

  create(payload: Record<string, unknown>): Observable<JobCardDetail> {
    return this.api.post<JobCardDetail>('job-cards', payload);
  }

  update(id: number, payload: Record<string, unknown>): Observable<JobCardDetail> {
    return this.api.put<JobCardDetail>(`job-cards/${id}`, payload);
  }

  getAssignableOperators(type: 'machine' | 'bending' | 'designer' | 'dispatch'): Observable<{ operators: any[] }> {
    return this.api.get<{ operators: any[] }>('job-cards/assignable-operators', { type });
  }

  uploadAttachment(
    jobCardId: number,
    attachmentType: JobCardAttachmentType,
    file: File
  ): Observable<{
    attachment: JobCardAttachment;
    po_unit_price_suggestion?: {
      applied?: boolean;
      reason?: string;
      unitPrice?: number;
      poLineTotal?: number;
    };
  }> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('attachment_type', attachmentType);
    return this.api.uploadFile(
      `job-cards/${jobCardId}/attachments`,
      formData
    );
  }

  deleteAttachment(jobCardId: number, attachmentId: number): Observable<{
    success?: boolean;
    message?: string;
    cleared_customer_po?: boolean;
    removed_invoice_ids?: number[];
    detached_invoice_ids?: number[];
  }> {
    return this.api.delete(`job-cards/${jobCardId}/attachments/${attachmentId}`);
  }
}
