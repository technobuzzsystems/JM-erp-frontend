export type UserStatus = 'Active' | 'Inactive';

export interface UserAuditRef {
  id: number;
  username: string;
  email: string;
  full_name?: string;
}

export interface ActiveRoleOption {
  id: number;
  name: string;
  role_code: string;
  status: UserStatus;
}

export interface User {
  id: number;
  user_code: string;
  full_name: string;
  username: string;
  email: string;
  mobile?: string | null;
  role: string;
  role_id: number;
  role_code?: string | null;
  status: UserStatus;
  created_at?: string;
  updated_at?: string;
  deleted_at?: string | null;
  creator?: UserAuditRef | null;
  updater?: UserAuditRef | null;
}

export interface UserListQuery {
  search?: string;
  status?: UserStatus | '';
  role_id?: number | '';
  page?: number;
  limit?: number;
  sortBy?: 'full_name' | 'username' | 'email' | 'status' | 'created_at' | 'updated_at';
  sortOrder?: 'ASC' | 'DESC';
}

export interface UserListResponse {
  total: number;
  page: number;
  limit: number;
  users: User[];
}

export interface UserCreatePayload {
  full_name: string;
  username: string;
  email: string;
  mobile?: string | null;
  password: string;
  role_id: number;
  status?: UserStatus;
}

export interface UserUpdatePayload {
  full_name?: string;
  username?: string;
  email?: string;
  mobile?: string | null;
  password?: string;
  role_id?: number;
  status?: UserStatus;
}

export interface UserResetPasswordPayload {
  new_password: string;
}

export interface ActiveRolesResponse {
  roles: ActiveRoleOption[];
}

export interface ApiErrorResponse {
  error?: string;
}
