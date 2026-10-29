export type BendingQcTab = 'pending' | 'passed' | 'rejected';

export interface BendingQcTabConfig {
  key: BendingQcTab;
  label: string;
  badgeClass: string;
  emptyMessage: string;
}

export const BENDING_QC_REJECT_REASONS = [
  'Bend Angle Incorrect',
  'Bend Dimension Incorrect',
  'Crack Found',
  'Scratch / Surface Damage',
  'Wrong Bend Sequence',
  'Poor Finish',
  'Drawing Mismatch',
  'Other',
] as const;

export const BENDING_QC_TAB_ROUTES: Record<BendingQcTab, string> = {
  pending: '/production/bending-qc/pending',
  passed: '/production/bending-qc/passed',
  rejected: '/production/bending-qc/rejected',
};

export const BENDING_QC_TABS: BendingQcTabConfig[] = [
  {
    key: 'pending',
    label: 'Pending QC',
    badgeClass: 'bg-sky-500/10 text-sky-400 border-sky-500/20',
    emptyMessage: 'No completed bending jobs waiting for QC inspection.',
  },
  {
    key: 'passed',
    label: 'Passed QC',
    badgeClass: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    emptyMessage: 'No approved bending QC jobs yet.',
  },
  {
    key: 'rejected',
    label: 'Rejected QC',
    badgeClass: 'bg-rose-500/10 text-rose-400 border-rose-500/20',
    emptyMessage: 'No rejected bending QC jobs.',
  },
];

export const BENDING_QC_PRODUCTION_MENU = [
  {
    label: 'Pending QC',
    path: '/production/bending-qc/pending',
    icon: '🔍',
    qcTab: 'pending' as BendingQcTab,
    permission: 'production.bending_qc.view',
  },
  {
    label: 'Passed QC',
    path: '/production/bending-qc/passed',
    icon: '✅',
    qcTab: 'passed' as BendingQcTab,
    permission: 'production.bending_qc.view',
  },
  {
    label: 'Rejected QC',
    path: '/production/bending-qc/rejected',
    icon: '❌',
    qcTab: 'rejected' as BendingQcTab,
    permission: 'production.bending_qc.view',
  },
];

export function customerLabel(job: { customer?: { company_name?: string; name?: string } | null }): string {
  return job.customer?.company_name || job.customer?.name || 'N/A';
}

export function bendingOperatorLabel(job: { bendingOperatorUser?: { full_name?: string; username?: string } | null; bending_operator?: string | null }): string {
  return job.bendingOperatorUser?.full_name || job.bendingOperatorUser?.username || job.bending_operator || 'Unassigned';
}

export function rejectReasonLabel(job: any): string {
  if (job.is_qc_blocked) {
    return job.qc_block_reason || job.bending_qc_qty_deviation_reason || 'N/A';
  }
  if (!job.bending_qc_reject_reason) return 'N/A';
  if (job.bending_qc_reject_reason === 'Other' && job.bending_qc_reject_note) {
    return job.bending_qc_reject_note;
  }
  return job.bending_qc_reject_reason;
}

export function passedStatusLabel(job: { status?: string }): string {
  if (job.status === 'Charges') return 'Passed → Charges';
  if (job.status === 'Invoicing') return 'Passed → Invoicing';
  return 'Passed';
}
