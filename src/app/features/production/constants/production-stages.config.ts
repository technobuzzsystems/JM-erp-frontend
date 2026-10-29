export interface ProductionStageAction {
  id: string;
  label: string;
  workflowAction?: string;
  permission?: string;
  variant: 'primary' | 'secondary' | 'danger';
  type: 'workflow' | 'navigate' | 'print';
  navigatePath?: string;
  navigateSuffix?: string;
  queryParams?: Record<string, string>;
}

export interface ProductionStageConfig {
  key: string;
  routePath: string;
  title: string;
  subtitle: string;
  icon: string;
  status: string;
  viewPermission: string;
  managePermission: string;
  readOnly?: boolean;
  actions: ProductionStageAction[];
}

export const PRODUCTION_STAGES: ProductionStageConfig[] = [
  {
    key: 'pending',
    routePath: '/production/pending',
    title: 'Pending Jobs',
    subtitle: 'Review new job cards, assign machines and operators, then start cutting.',
    icon: '⏳',
    status: 'Pending',
    viewPermission: 'production.pending.view',
    managePermission: 'production.pending.manage',
    actions: [
      { id: 'view', label: 'View Job', type: 'navigate', navigatePath: '/job-cards', variant: 'secondary' },
      { id: 'assign', label: 'Assign', type: 'navigate', navigatePath: '/job-cards', queryParams: { view: 'workbench' }, variant: 'secondary', permission: 'production.pending.manage' },
      { id: 'start', label: 'Start Job', workflowAction: 'start_cutting', type: 'workflow', variant: 'primary', permission: 'production.cutting.manage' },
      { id: 'start-manager', label: 'Start Cutting', workflowAction: 'start_cutting', type: 'workflow', variant: 'primary', permission: 'production.pending.manage' },
    ],
  },
  {
    key: 'cutting',
    routePath: '/production/cutting',
    title: 'Cutting',
    subtitle: 'Track active cutting jobs, update production, pause, resume, and complete cutting.',
    icon: '⚡',
    status: 'Cutting',
    viewPermission: 'production.cutting.view',
    managePermission: 'production.cutting.manage',
    actions: [
      { id: 'workbench', label: 'Update Production', type: 'navigate', navigatePath: '/production/job-cards', navigateSuffix: 'manage', variant: 'primary', permission: 'production.cutting.manage' },
      { id: 'pause', label: 'Pause', workflowAction: 'pause_cutting', type: 'workflow', variant: 'secondary', permission: 'production.cutting.manage' },
      { id: 'rollback', label: 'Roll Back', workflowAction: 'rollback_cutting', type: 'workflow', variant: 'danger' },
      { id: 'resume', label: 'Resume', workflowAction: 'resume_cutting', type: 'workflow', variant: 'secondary', permission: 'production.cutting.manage' },
      { id: 'complete', label: 'Complete Cutting', workflowAction: 'complete_cutting', type: 'workflow', variant: 'primary', permission: 'production.cutting.manage' },
    ],
  },
  {
    key: 'cutting-qc',
    routePath: '/production/cutting-qc',
    title: 'Cutting QC',
    subtitle: 'Inspect cut parts and pass or reject quality checks.',
    icon: '🔍',
    status: 'Cutting QC',
    viewPermission: 'production.cutting_qc.view',
    managePermission: 'production.cutting_qc.manage',
    actions: [
      { id: 'pass', label: 'Pass QC', workflowAction: 'pass_cutting_qc', type: 'workflow', variant: 'primary', permission: 'production.cutting_qc.manage' },
      { id: 'reject', label: 'Reject QC', workflowAction: 'reject_cutting_qc', type: 'workflow', variant: 'danger', permission: 'production.cutting_qc.manage' },
      { id: 'view', label: 'View Job', type: 'navigate', navigatePath: '/job-cards', variant: 'secondary' },
    ],
  },
  {
    key: 'bending',
    routePath: '/production/bending/pending',
    title: 'Bending',
    subtitle: 'Manage bending operations for jobs that require bending.',
    icon: '↪️',
    status: 'Bending',
    viewPermission: 'production.bending.view',
    managePermission: 'production.bending.manage',
    actions: [
      { id: 'start', label: 'Start Bending', workflowAction: 'start_bending', type: 'workflow', variant: 'secondary', permission: 'production.bending.manage' },
      { id: 'complete', label: 'Complete Bending', workflowAction: 'complete_bending', type: 'workflow', variant: 'primary', permission: 'production.bending.manage' },
      { id: 'workbench', label: 'Update Job', type: 'navigate', navigatePath: '/job-cards', queryParams: { view: 'workbench' }, variant: 'secondary', permission: 'production.bending.manage' },
    ],
  },
  {
    key: 'bending-qc',
    routePath: '/production/bending-qc/pending',
    title: 'Bending QC',
    subtitle: 'Quality inspection after bending operations.',
    icon: '✅',
    status: 'Bending QC',
    viewPermission: 'production.bending_qc.view',
    managePermission: 'production.bending_qc.manage',
    actions: [
      { id: 'pass', label: 'Pass QC', workflowAction: 'pass_bending_qc', type: 'workflow', variant: 'primary', permission: 'production.bending_qc.manage' },
      { id: 'reject', label: 'Reject QC', workflowAction: 'reject_bending_qc', type: 'workflow', variant: 'danger', permission: 'production.bending_qc.manage' },
    ],
  },
  {
    key: 'charges',
    routePath: '/production/charges',
    title: 'Mark Charges',
    subtitle: 'Jobs without a PO. Set quantity and unit price before invoicing.',
    icon: '💰',
    status: 'Charges',
    viewPermission: 'production.charges.view',
    managePermission: 'production.charges.manage',
    actions: [
      { id: 'mark', label: 'Add Price', type: 'navigate', navigatePath: '/job-cards', queryParams: { returnTo: '/production/charges' }, variant: 'primary', permission: 'production.charges.manage' },
      { id: 'view', label: 'View Job', type: 'navigate', navigatePath: '/job-cards', variant: 'secondary' },
    ],
  },
  {
    key: 'invoicing',
    routePath: '/production/invoicing/pending',
    title: 'Invoicing',
    subtitle: 'Jobs with a PO skip charges — enter quantity and price here. Jobs without a PO arrive after Add Charges.',
    icon: '🧾',
    status: 'Invoicing',
    viewPermission: 'production.invoicing.view',
    managePermission: 'production.invoicing.manage',
    actions: [
      { id: 'view', label: 'View Job', type: 'navigate', navigatePath: '/production/job-cards', navigateSuffix: 'view', variant: 'secondary' },
      { id: 'print', label: 'Print Job Card', type: 'print', variant: 'secondary', permission: 'jobcards.print' },
    ],
  },
  {
    key: 'dispatch',
    routePath: '/production/dispatch',
    title: 'Dispatch',
    subtitle: 'Generate challan, print documents, and mark jobs as dispatched.',
    icon: '🚚',
    status: 'Dispatch',
    viewPermission: 'production.dispatch.view',
    managePermission: 'production.dispatch.manage',
    actions: [
      { id: 'dispatch', label: 'Mark Dispatched', workflowAction: 'mark_dispatched', type: 'workflow', variant: 'primary', permission: 'production.dispatch.manage' },
      { id: 'print', label: 'Print Job Card', type: 'print', variant: 'secondary', permission: 'jobcards.print' },
    ],
  },
  {
    key: 'completed',
    routePath: '/production/completed',
    title: 'Completed Jobs',
    subtitle: 'Read-only history of completed production jobs.',
    icon: '🏁',
    status: 'Completed',
    viewPermission: 'production.completed.view',
    managePermission: 'production.completed.view',
    readOnly: true,
    actions: [
      { id: 'view', label: 'View History', type: 'navigate', navigatePath: '/job-cards', variant: 'secondary' },
      { id: 'print', label: 'Print Documents', type: 'print', variant: 'secondary', permission: 'jobcards.print' },
    ],
  },
];

export function getProductionStageByKey(key: string): ProductionStageConfig | undefined {
  return PRODUCTION_STAGES.find(stage => stage.key === key);
}

export function getProductionStageByRoute(path: string): ProductionStageConfig | undefined {
  return PRODUCTION_STAGES.find(stage => path.startsWith(stage.routePath));
}
