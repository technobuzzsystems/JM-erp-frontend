export type PermissionStatus = 'Active' | 'Inactive';

export interface PermissionUserRef {
  id: number;
  username: string;
  email: string;
}

export interface Permission {
  id: number;
  module: string;
  name: string;
  permission_code: string;
  description?: string | null;
  status: PermissionStatus;
  is_system_permission: boolean;
  created_by?: number | null;
  updated_by?: number | null;
  created_at?: string;
  updated_at?: string;
  deleted_at?: string | null;
  creator?: PermissionUserRef | null;
  updater?: PermissionUserRef | null;
}

export interface PermissionListQuery {
  search?: string;
  module?: string;
  status?: PermissionStatus | '';
  page?: number;
  limit?: number;
  sortBy?: 'module' | 'name' | 'permission_code' | 'status' | 'created_at' | 'updated_at';
  sortOrder?: 'ASC' | 'DESC';
}

export interface PermissionListResponse {
  total: number;
  page: number;
  limit: number;
  permissions: Permission[];
}

export interface PermissionPayload {
  module: string;
  name: string;
  permission_code: string;
  description?: string | null;
  status?: PermissionStatus;
}

export interface ApiErrorResponse {
  error?: string;
}
