import { Injectable, inject, signal } from '@angular/core';
import { ApiService } from './api.service';

export type AlertSeverity = 'yellow' | 'orange' | 'red';

export interface DesignerDashboardKpis {
  openInquiries: number;
  drawingsPending: number;
  activeJobCards: number;
  assignedNotStarted: number;
  jobsInProgress: number;
  pendingRelease?: number;
}

export interface DesignerAttentionAlert {
  id: string;
  type: string;
  severity: AlertSeverity;
  job_card_id?: number;
  job_number?: string;
  inquiry_id?: number;
  inquiry_code?: string;
  stage?: string;
  message: string;
  assigned_to?: string | null;
  machine?: string | null;
  customer_name?: string;
  assigned_at?: string;
  wait_minutes?: number;
  wait_label?: string;
  drawing_status?: string;
  drawing_id?: number;
  action: string;
  action_label: string;
}

export interface DesignerAssignedJob {
  job_card_id: number;
  job_number: string;
  stage: string;
  assigned_to: string | null;
  machine: string | null;
  assigned_at: string | null;
  assigned_label: string | null;
  status: string;
}

export interface ProductionStage {
  key: string;
  label: string;
  state: 'completed' | 'active' | 'pending';
}

export interface DesignerProductionProgress {
  job_card_id: number;
  job_number: string;
  customer_name: string;
  stages: ProductionStage[];
  current: { label: string; operator: string | null };
}

export interface DesignerDrawingQueueItem {
  inquiry_id: number;
  inquiry_code: string;
  customer_name: string;
  drawing_status: string;
  status_key: string;
  drawing_id: number | null;
  latest_drawing_label: string | null;
}

export interface DesignerInquiryPipeline {
  newReceived: number;
  drawingPending: number;
  drawingReady: number;
  jobCardCreated: number;
}

export interface DesignerRecentInquiry {
  inquiry_id: number;
  inquiry_code: string;
  customer_name: string;
  pipeline_status: string;
}

export interface DesignerActivityItem {
  timestamp: string;
  message: string;
  entity_type: string;
  entity_id: number;
  entity_code: string;
  job_card_id?: number;
  inquiry_id?: number;
}

export interface DesignerNotification {
  id: string;
  title: string;
  message: string;
  severity: AlertSeverity;
  link_type: 'job_card' | 'inquiry';
  link_id: number;
  timestamp: string | null;
}

export interface DesignerDashboardData {
  kpis: DesignerDashboardKpis;
  needsAttention: DesignerAttentionAlert[];
  assignedJobs: DesignerAssignedJob[];
  productionProgress: DesignerProductionProgress[];
  drawingQueue: DesignerDrawingQueueItem[];
  inquiryPipeline: DesignerInquiryPipeline;
  recentInquiries: DesignerRecentInquiry[];
  recentActivity: DesignerActivityItem[];
  notifications: DesignerNotification[];
  notificationCount: number;
  config: {
    jobNotStartedGraceMinutes: number;
    jobAlertOrangeMinutes: number;
    jobAlertRedMinutes: number;
  };
}

@Injectable({ providedIn: 'root' })
export class DesignerDashboardService {
  private readonly api = inject(ApiService);

  readonly data = signal<DesignerDashboardData | null>(null);
  readonly loading = signal(false);
  readonly notificationCount = signal(0);
  readonly notifications = signal<DesignerNotification[]>([]);

  load(): void {
    this.loading.set(true);
    this.api.get<DesignerDashboardData>('dashboard/designer').subscribe({
      next: (res) => {
        this.data.set(res);
        this.notificationCount.set(res.notificationCount);
        this.notifications.set(res.notifications);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
      },
    });
  }

  refresh(): void {
    this.load();
  }
}
