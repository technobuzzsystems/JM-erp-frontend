export const PROCUREMENT_ROLE_CODES = ['PO_MANAGER', 'PURCHASE_MANAGER'];

const PROCUREMENT_ROLE_NAMES = new Set(['po manager', 'purchase manager']);

export function normalizeRoleKey(value?: string | null): string {
  return (value ?? '').trim().toLowerCase().replace(/[_-]+/g, ' ');
}

export interface RoleIdentity {
  role?: string | null;
  role_code?: string | null;
}

export function isProcurementRole(user: RoleIdentity | null | undefined): boolean {
  if (!user) return false;

  const roleCode = user.role_code?.trim().toUpperCase();
  if (roleCode && PROCUREMENT_ROLE_CODES.includes(roleCode)) {
    return true;
  }

  return PROCUREMENT_ROLE_NAMES.has(normalizeRoleKey(user.role));
}

export const PROCUREMENT_PERMISSIONS = [
  'units.view',
  'vendors.view',
  'items.view',
  'purchase_orders.view',
  'purchase_orders.create',
  'purchase_orders.edit',
] as const;

/** Job Cards register — Admin and Designer only */
export const JOB_CARD_REGISTER_PERMISSION = 'jobcards.create';

export function canAccessJobCardRegister(auth: { hasPermission: (code: string) => boolean }): boolean {
  return auth.hasPermission(JOB_CARD_REGISTER_PERMISSION);
}

export function isAdminRole(user: RoleIdentity | null | undefined): boolean {
  if (!user) return false;
  if (user.role_code?.trim().toUpperCase() === 'ADMIN') return true;
  return normalizeRoleKey(user.role) === 'admin';
}

export function isPlatformSupervisor(user: RoleIdentity | null | undefined): boolean {
  if (!user) return false;
  if (user.role_code?.trim().toUpperCase() === 'SUPERVISOR') return true;
  return normalizeRoleKey(user.role) === 'platform supervisor';
}

export function isDispatchSupervisorRole(user: RoleIdentity | null | undefined): boolean {
  if (!user) return false;
  if (user.role_code?.trim().toUpperCase() === 'DISPATCH_SUPERVISOR') return true;
  return normalizeRoleKey(user.role) === 'dispatch supervisor';
}

/** Admin, charges permission holders, and invoice creators can see qty/price charges. */
export function canViewJobCharges(auth: { hasPermission: (code: string) => boolean; currentUser: () => RoleIdentity | null | undefined }): boolean {
  if (isAdminRole(auth.currentUser())) return true;
  return auth.hasPermission('production.charges.view')
    || auth.hasPermission('production.charges.manage')
    || auth.hasPermission('production.invoicing.manage');
}

export const DESIGNER_PERMISSIONS = [
  'jobcards.create',
  'inquiries.view'
];

/** Designer role — used for designer-specific dashboard */
export function isDesignerRole(auth: { hasPermission: (code: string) => boolean, currentUser: () => any }): boolean {
  if (isAdminRole(auth.currentUser())) return false;
  return DESIGNER_PERMISSIONS.some(p => auth.hasPermission(p));
}

export const OPERATIONAL_PERMISSIONS = [
  'production.cutting.manage',
  'production.bending.manage',
  'production.cutting_qc.manage',
  'production.bending_qc.manage',
  'production.dispatch.manage'
];

export const JOB_CARD_VIEW_PERMISSIONS = [
  'jobcards.view',
  ...OPERATIONAL_PERMISSIONS,
  'production.cutting.view',
  'production.bending.view',
  'production.cutting_qc.view',
  'production.bending_qc.view',
  'production.dispatch.view',
  'production.dispatch.assign',
  'production.charges.view',
  'production.charges.manage',
  'production.invoicing.view',
  'production.invoicing.manage',
];

export function hasOperationalPermissions(auth: { hasPermission: (code: string) => boolean, currentUser: () => any }): boolean {
  if (isAdminRole(auth.currentUser())) return false;
  return OPERATIONAL_PERMISSIONS.some(p => auth.hasPermission(p));
}
