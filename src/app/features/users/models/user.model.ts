import { User, UserCreatePayload, UserStatus } from './user.interface';

export const USER_STATUSES: UserStatus[] = ['Active', 'Inactive'];

export const DEFAULT_USER_PAGE_SIZE = 10;
export const USER_PAGE_SIZE_OPTIONS = [5, 10, 25, 50];

export const PASSWORD_POLICY = {
  minLength: 8,
  maxLength: 128,
  pattern: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?`~]).+$/,
  hint: 'Min 8 chars with uppercase, lowercase, number, and special character',
};

export const USERNAME_PATTERN = /^[a-zA-Z0-9._-]{3,50}$/;

export const PROTECTED_USERNAMES = ['admin'];

export function createEmptyUserPayload(): UserCreatePayload {
  return {
    full_name: '',
    username: '',
    email: '',
    password: '',
    role_id: 0,
    status: 'Active',
  };
}

export function userStatusClass(status: UserStatus): string {
  return status === 'Active'
    ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20'
    : 'bg-rose-500/10 text-rose-400 border border-rose-500/20';
}

export function canDeleteUser(user: User): boolean {
  return !PROTECTED_USERNAMES.includes(user.username.toLowerCase());
}

export function canToggleUserStatus(user: User): boolean {
  return !PROTECTED_USERNAMES.includes(user.username.toLowerCase());
}

export function displayUserRole(user: User): string {
  return user.role || user.role_code || '—';
}
