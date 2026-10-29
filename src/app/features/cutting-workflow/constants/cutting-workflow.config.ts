export type CuttingWorkflowTab = 'pending' | 'in_progress' | 'stopped' | 'completed';

export interface CuttingWorkflowTabConfig {
  key: CuttingWorkflowTab;
  label: string;
  badgeClass: string;
  emptyMessage: string;
}

export const CUTTING_PAUSE_REASONS = [
  'Machine Breakdown',
  'Material Not Available',
  'Power Failure',
  'Maintenance',
  'Quality Issue',
  'Other',
] as const;

export const CUTTING_WORKFLOW_TABS: CuttingWorkflowTabConfig[] = [
  {
    key: 'pending',
    label: 'Pending Jobs',
    badgeClass: 'bg-sky-500/10 text-sky-400 border-sky-500/20',
    emptyMessage: 'No pending jobs assigned to you.',
  },
  {
    key: 'in_progress',
    label: 'In Progress Jobs',
    badgeClass: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    emptyMessage: 'No jobs currently in progress.',
  },
  {
    key: 'stopped',
    label: 'Stopped Jobs',
    badgeClass: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
    emptyMessage: 'No stopped jobs.',
  },
  {
    key: 'completed',
    label: 'Completed Jobs',
    badgeClass: 'bg-violet-500/10 text-violet-400 border-violet-500/20',
    emptyMessage: 'No completed cutting jobs yet.',
  },
];

/** Production Workflow sidebar entries for cutting operator stages */
export const CUTTING_PRODUCTION_MENU = [
  {
    label: 'In Progress Jobs',
    path: '/production/cutting/in-progress',
    icon: '▶️',
    cuttingTab: 'in_progress' as CuttingWorkflowTab,
    permission: 'production.cutting.view',
  },
  {
    label: 'Stopped Jobs',
    path: '/production/cutting/stopped',
    icon: '⏸️',
    cuttingTab: 'stopped' as CuttingWorkflowTab,
    permission: 'production.cutting.view',
  },
  {
    label: 'Completed Jobs',
    path: '/production/cutting/completed',
    icon: '✅',
    cuttingTab: 'completed' as CuttingWorkflowTab,
    permission: 'production.cutting.view',
  },
];

export function priorityBadgeClass(priority: string): string {
  switch (priority) {
    case 'Urgent':
      return 'bg-rose-500/10 text-rose-400 border-rose-500/20';
    case 'High':
      return 'bg-amber-500/10 text-amber-400 border-amber-500/20';
    default:
      return 'bg-slate-500/10 text-gray-500 border-slate-500/20';
  }
}

export function drawingLabel(job: { drawing?: { drawing_code?: string; filename?: string } | null }): string {
  return job.drawing?.drawing_code || job.drawing?.filename || 'N/A';
}

export function customerLabel(job: { customer?: { company_name?: string; name?: string } | null }): string {
  return job.customer?.company_name || job.customer?.name || 'N/A';
}

export function stopReasonLabel(job: { pause_reason?: string | null; pause_reason_note?: string | null }): string {
  if (!job.pause_reason) return 'N/A';
  if (job.pause_reason === 'Other' && job.pause_reason_note) {
    return job.pause_reason_note;
  }
  return job.pause_reason;
}
