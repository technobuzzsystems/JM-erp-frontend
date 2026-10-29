import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';
import { Permission, PermissionPayload, PermissionStatus } from './permission.interface';

export const PERMISSION_STATUSES: PermissionStatus[] = ['Active', 'Inactive'];

export const DEFAULT_PERMISSION_PAGE_SIZE = 10;
export const PERMISSION_PAGE_SIZE_OPTIONS = [5, 10, 25, 50];

export const PERMISSION_CODE_PATTERN = /^[a-z][a-z0-9_]*\.[a-z][a-z0-9_]*$/;

export function createEmptyPermissionPayload(): PermissionPayload {
  return {
    module: '',
    name: '',
    permission_code: '',
    description: '',
    status: 'Active',
  };
}

export function permissionCodeValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const value = String(control.value || '').trim().toLowerCase();
    if (!value) {
      return null;
    }
    return PERMISSION_CODE_PATTERN.test(value) ? null : { permissionCodeFormat: true };
  };
}

export function canDeletePermission(permission: Permission): boolean {
  return !permission.is_system_permission;
}

export function permissionStatusClass(status: PermissionStatus): string {
  return status === 'Active'
    ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20'
    : 'bg-rose-500/10 text-rose-400 border border-rose-500/20';
}

export function normalizePermissionCode(code: string): string {
  return code.trim().toLowerCase();
}
