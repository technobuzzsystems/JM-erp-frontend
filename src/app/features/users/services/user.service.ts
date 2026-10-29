import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  ActiveRolesResponse,
  ApiErrorResponse,
  User,
  UserCreatePayload,
  UserListQuery,
  UserListResponse,
  UserResetPasswordPayload,
  UserUpdatePayload,
} from '../models/user.interface';

@Injectable({ providedIn: 'root' })
export class UserService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/users`;

  getUsers(query: UserListQuery = {}): Observable<UserListResponse> {
    let params = new HttpParams();

    if (query.search?.trim()) {
      params = params.set('search', query.search.trim());
    }
    if (query.status) {
      params = params.set('status', query.status);
    }
    if (query.role_id) {
      params = params.set('role_id', String(query.role_id));
    }
    if (query.page) {
      params = params.set('page', String(query.page));
    }
    if (query.limit) {
      params = params.set('limit', String(query.limit));
    }
    if (query.sortBy) {
      params = params.set('sortBy', query.sortBy);
    }
    if (query.sortOrder) {
      params = params.set('sortOrder', query.sortOrder);
    }

    return this.http.get<UserListResponse>(this.baseUrl, { params });
  }

  getActiveRoles(): Observable<ActiveRolesResponse> {
    return this.http.get<ActiveRolesResponse>(`${this.baseUrl}/active-roles`);
  }

  getUserById(id: number): Observable<User> {
    return this.http.get<User>(`${this.baseUrl}/${id}`);
  }

  createUser(payload: UserCreatePayload): Observable<User> {
    return this.http.post<User>(this.baseUrl, payload);
  }

  updateUser(id: number, payload: UserUpdatePayload): Observable<User> {
    return this.http.put<User>(`${this.baseUrl}/${id}`, payload);
  }

  deleteUser(id: number): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.baseUrl}/${id}`);
  }

  activateUser(id: number): Observable<User> {
    return this.http.patch<User>(`${this.baseUrl}/${id}/activate`, {});
  }

  deactivateUser(id: number): Observable<User> {
    return this.http.patch<User>(`${this.baseUrl}/${id}/deactivate`, {});
  }

  resetPassword(id: number, payload: UserResetPasswordPayload): Observable<{ message: string; user: User }> {
    return this.http.post<{ message: string; user: User }>(`${this.baseUrl}/${id}/reset-password`, payload);
  }

  extractErrorMessage(error: unknown, fallback = 'Something went wrong'): string {
    const err = error as { error?: ApiErrorResponse; message?: string };
    return err?.error?.error || err?.message || fallback;
  }
}
