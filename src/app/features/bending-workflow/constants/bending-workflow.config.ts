export type BendingWorkflowTab = 'pending' | 'in_progress' | 'stopped' | 'completed';

export interface BendingWorkflowTabConfig {
  key: BendingWorkflowTab;
  label: string;
  badgeClass: string;
  emptyMessage: string;
}

export const BENDING_PAUSE_REASONS = [
  'Machine Breakdown',
  'Tool Change',
  'Material Issue',
  'Power Failure',
  'Maintenance',
  'Quality Issue',
  'Other',
] as const;

export const BENDING_TAB_ROUTES: Record<BendingWorkflowTab, string> = {
  pending: '/production/bending/pending',
  in_progress: '/production/bending/in-progress',
  stopped: '/production/bending/stopped',
  completed: '/production/bending/completed',
};

export const BENDING_WORKFLOW_TABS: BendingWorkflowTabConfig[] = [
  {
    key: 'pending',
    label: 'Pending Jobs',
    badgeClass: 'bg-sky-500/10 text-sky-400 border-sky-500/20',
    emptyMessage: 'No pending bending jobs.',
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
    emptyMessage: 'No stopped bending jobs.',
  },
  {
    key: 'completed',
    label: 'Completed Jobs',
    badgeClass: 'bg-purple-500/10 text-purple-400 border-purple-500/20',
    emptyMessage: 'No completed bending jobs.',
  },
];

/** Production Workflow sidebar entries for bending operator stages */
export const BENDING_PRODUCTION_MENU = [
  {
    label: 'In Progress Jobs',
    path: '/production/bending/in-progress',
    icon: '▶️',
    bendingTab: 'in_progress' as BendingWorkflowTab,
    permission: 'production.bending.view',
  },
  {
    label: 'Stopped Jobs',
    path: '/production/bending/stopped',
    icon: '⏸️',
    bendingTab: 'stopped' as BendingWorkflowTab,
    permission: 'production.bending.view',
  },
  {
    label: 'Completed Jobs',
    path: '/production/bending/completed',
    icon: '✅',
    bendingTab: 'completed' as BendingWorkflowTab,
    permission: 'production.bending.view',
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

export function bendingMachineLabel(job: {
  bending_machine_label?: string;
  bendingMachine?: { name?: string; capacity?: string | null } | null;
  bending_machine_no?: number | null;
}): string {
  if (job.bending_machine_label && !/^Bending M\/C\s/i.test(job.bending_machine_label)) {
    return job.bending_machine_label;
  }
  if (job.bendingMachine?.name) {
    return job.bendingMachine.capacity
      ? `${job.bendingMachine.name} (${job.bendingMachine.capacity})`
      : job.bendingMachine.name;
  }
  return job.bending_machine_label || (job.bending_machine_no ? `Bending M/C ${job.bending_machine_no}` : 'Unassigned');
}
