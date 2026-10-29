import { Permission } from '../../permissions/models/permission.interface';

export interface RolePermissionResponse {
  role_id: number;
  role_name: string;
  role_code: string;
  permission_ids: number[];
  permissions: Permission[];
  groupedByModule: Record<string, Permission[]>;
}

export interface PermissionsGroupedResponse {
  total: number;
  groupedByModule: Record<string, Permission[]>;
}

export interface RolePermissionUpdateRequest {
  permission_ids: number[];
}

export interface ApiErrorResponse {
  error?: string;
}

export interface PermissionModuleGroup {
  module: string;
  permissions: Permission[];
}
