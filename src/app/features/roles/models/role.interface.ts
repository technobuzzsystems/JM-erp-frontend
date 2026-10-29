export type RoleStatus = 'Active' | 'Inactive';

export interface RoleUserRef {
  id: number;
  username: string;
  email: string;
}

export interface Role {
  id: number;
  name: string;
  role_code: string;
  description?: string | null;
  status: RoleStatus;
  is_system_role: boolean;
  created_by?: number | null;
  updated_by?: number | null;
  created_at?: string;
  updated_at?: string;
  deleted_at?: string | null;
  creator?: RoleUserRef | null;
  updater?: RoleUserRef | null;
}

export interface RoleListQuery {
  search?: string;
  status?: RoleStatus | '';
  page?: number;
  limit?: number;
  sortBy?: 'name' | 'created_at' | 'updated_at' | 'role_code' | 'status';
  sortOrder?: 'ASC' | 'DESC';
}

export interface RoleListResponse {
  total: number;
  page: number;
  limit: number;
  roles: Role[];
}

export interface RolePayload {
  name: string;
  description?: string | null;
  status?: RoleStatus;
}

export interface ApiErrorResponse {
  error?: string;
}
