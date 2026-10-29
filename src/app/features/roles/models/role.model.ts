import { Role, RolePayload, RoleStatus } from './role.interface';

export const ROLE_STATUSES: RoleStatus[] = ['Active', 'Inactive'];

export const DEFAULT_ROLE_PAGE_SIZE = 10;
export const ROLE_PAGE_SIZE_OPTIONS = [5, 10, 25, 50];

export function createEmptyRolePayload(): RolePayload {
  return {
    name: '',
    description: '',
    status: 'Active',
  };
}

export function canDeleteRole(role: Role): boolean {
  return !role.is_system_role;
}

export function canToggleRoleStatus(role: Role): boolean {
  return !role.is_system_role;
}

export function roleStatusClass(status: RoleStatus): string {
  return status === 'Active'
    ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20'
    : 'bg-rose-500/10 text-rose-400 border border-rose-500/20';
}
