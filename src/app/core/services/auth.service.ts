import { Injectable, Injector, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { tap, catchError, map, switchMap, shareReplay } from 'rxjs/operators';
import { Observable, throwError, of } from 'rxjs';
import { environment } from '../../../environments/environment';
import { isProcurementRole } from '../constants/role.constants';

export interface UserProfile {
  id: number;
  user_code: string;
  full_name?: string;
  username: string;
  email: string;
  role: string;
  role_id?: number | null;
  role_code?: string | null;
  organization_name?: string | null;
  status?: string;
  created_at?: string;
  updated_at?: string;
}

export interface TokenResponse {
  token: string;
  access_token?: string;
  refresh_token?: string;
  token_type?: string;
  expires_in?: number;
}

export interface LoginResponse extends TokenResponse {
  user: UserProfile;
}

export interface MyPermissionsResponse {
  role_id: number | null;
  role_name: string | null;
  role_code?: string | null;
  role_status?: string | null;
  permissions: string[];
}

const ACCESS_TOKEN_KEY = 'token';
const REFRESH_TOKEN_KEY = 'refresh_token';
const USER_KEY = 'user';
const PERMISSIONS_KEY = 'permissions';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly injector = inject(Injector);
  private readonly apiUrl = `${environment.apiBaseUrl}/auth`;
  private readonly refreshMarginMs = 5 * 60 * 1000;

  currentUser = signal<UserProfile | null>(null);
  token = signal<string | null>(null);
  permissions = signal<string[]>([]);
  private permissionsReady = signal(false);
  private refreshTokenValue = signal<string | null>(null);
  private accessRefreshTimer: ReturnType<typeof setTimeout> | null = null;
  private refreshInFlight$: Observable<string> | null = null;

  constructor() {
    try {
      const savedToken = localStorage.getItem(ACCESS_TOKEN_KEY);
      const savedRefresh = localStorage.getItem(REFRESH_TOKEN_KEY);
      const savedUser = localStorage.getItem(USER_KEY);
      const savedPermissions = localStorage.getItem(PERMISSIONS_KEY);

      if (savedRefresh) {
        this.refreshTokenValue.set(savedRefresh);
      }

      if (savedToken && savedUser) {
        this.token.set(savedToken);
        this.currentUser.set(JSON.parse(savedUser));
      }

      if (savedPermissions) {
        const parsed = JSON.parse(savedPermissions);
        if (Array.isArray(parsed)) {
          this.permissions.set(parsed);
          if (parsed.length > 0) {
            this.permissionsReady.set(true);
          }
        }
      }

      if (this.isLoggedIn()) {
        queueMicrotask(() => this.restoreSession());
      }
    } catch {
      this.clearLocalSession();
    }
  }

  isLoggedIn(): boolean {
    return Boolean(this.token() || this.getRefreshToken());
  }

  getRefreshToken(): string | null {
    return this.refreshTokenValue() || localStorage.getItem(REFRESH_TOKEN_KEY);
  }

  isTokenExpired(token: string): boolean {
    if (!token) return true;
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      return payload.exp ? (Math.floor(Date.now() / 1000) >= payload.exp - 30) : false;
    } catch {
      return true;
    }
  }

  login(credentials: { username: string; password: string }): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${this.apiUrl}/login`, credentials, { withCredentials: true }).pipe(
      tap(res => this.persistSession(res)),
      switchMap(res => this.loadPermissionsFromApi().pipe(map(() => res)))
    );
  }

  requestLoginOtp(mobile: string): Observable<{ message: string; retry_after_seconds: number }> {
    return this.http.post<{ message: string; retry_after_seconds: number }>(
      `${this.apiUrl}/otp/send`,
      { mobile }
    );
  }

  verifyLoginOtp(mobile: string, otp: string): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(
      `${this.apiUrl}/otp/verify`,
      { mobile, otp },
      { withCredentials: true }
    ).pipe(
      tap(res => this.persistSession(res)),
      switchMap(res => this.loadPermissionsFromApi().pipe(map(() => res)))
    );
  }

  ensurePermissionsLoaded(): Observable<boolean> {
    if (!this.isLoggedIn()) {
      return of(false);
    }

    if (this.permissions().length > 0 && this.permissionsReady()) {
      return of(true);
    }

    return this.loadPermissionsFromApi().pipe(
      map(() => true),
      catchError(() => of(false))
    );
  }

  loadPermissionsFromApi(): Observable<string[]> {
    return this.http.get<MyPermissionsResponse>(`${this.apiUrl}/me/permissions`).pipe(
      map(res => res.permissions ?? []),
      tap(permissions => {
        this.permissions.set(permissions);
        this.permissionsReady.set(true);
        localStorage.setItem(PERMISSIONS_KEY, JSON.stringify(permissions));
      }),
      catchError(() => {
        this.permissions.set([]);
        this.permissionsReady.set(true);
        localStorage.setItem(PERMISSIONS_KEY, JSON.stringify([]));
        return of([]);
      })
    );
  }

  refreshToken(): Observable<TokenResponse> {
    const refresh_token = this.getRefreshToken();
    return this.http.post<TokenResponse>(
      `${this.apiUrl}/refresh`,
      { refresh_token },
      { withCredentials: true }
    ).pipe(
      tap(res => this.persistSession(res))
    );
  }

  refreshAccessTokenShared(): Observable<string> {
    if (!this.refreshInFlight$) {
      this.refreshInFlight$ = this.refreshToken().pipe(
        map((res) => res.token || res.access_token || ''),
        tap(() => {
          this.refreshInFlight$ = null;
        }),
        catchError((err) => {
          this.refreshInFlight$ = null;
          return throwError(() => err);
        }),
        shareReplay(1)
      );
    }
    return this.refreshInFlight$;
  }

  logout(): Observable<unknown> {
    const refresh_token = this.getRefreshToken();
    return this.http.post(`${this.apiUrl}/logout`, { refresh_token }, { withCredentials: true }).pipe(
      tap(() => this.clearLocalSession()),
      catchError(err => {
        this.clearLocalSession();
        return throwError(() => err);
      })
    );
  }

  clearLocalSession() {
    this.clearRefreshTimer();
    this.refreshInFlight$ = null;
    this.token.set(null);
    this.refreshTokenValue.set(null);
    this.currentUser.set(null);
    this.permissions.set([]);
    this.permissionsReady.set(false);
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem(PERMISSIONS_KEY);
  }

  hasRole(allowedRoles: string[]): boolean {
    const user = this.currentUser();
    if (!user) return false;

    if (allowedRoles.includes(user.role)) {
      return true;
    }

    if (allowedRoles.includes('PO Manager') && this.isProcurementUser()) {
      return true;
    }

    return false;
  }

  isProcurementUser(): boolean {
    return isProcurementRole(this.currentUser());
  }

  hasPermission(permissionCode: string): boolean {
    const normalized = permissionCode.trim().toLowerCase();
    return this.permissions().some(permission => permission.toLowerCase() === normalized);
  }

  hasAnyPermission(...permissionCodes: string[]): boolean {
    return permissionCodes.some(code => this.hasPermission(code));
  }

  getProfile(): Observable<UserProfile> {
    return this.http.get<UserProfile>(`${this.apiUrl}/profile`);
  }

  refreshStoredProfile(): void {
    if (!this.token()) return;
    this.getProfile().subscribe({
      next: (user) => {
        this.currentUser.set(user);
        localStorage.setItem(USER_KEY, JSON.stringify(user));
      },
    });
  }

  updateProfile(payload: { full_name: string; email: string }): Observable<{ message: string; user: UserProfile }> {
    return this.http.put<{ message: string; user: UserProfile }>(`${this.apiUrl}/profile`, payload).pipe(
      tap(res => {
        if (res.user) {
          this.currentUser.set(res.user);
          localStorage.setItem(USER_KEY, JSON.stringify(res.user));
        }
      })
    );
  }

  changePassword(payload: { oldPassword: string; newPassword: string }): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.apiUrl}/change-password`, payload);
  }

  private restoreSession(): void {
    const savedToken = this.token();
    if (savedToken && !this.isTokenExpired(savedToken)) {
      this.scheduleAccessTokenRefresh(savedToken);
      this.loadPermissionsFromApi().subscribe();
      return;
    }

    this.refreshAccessTokenShared().pipe(
      switchMap(() => this.loadPermissionsFromApi())
    ).subscribe({
      error: () => this.clearLocalSession(),
    });
  }

  private persistSession(res: Partial<LoginResponse>): void {
    const access = res.token || res.access_token;
    if (access) {
      this.token.set(access);
      localStorage.setItem(ACCESS_TOKEN_KEY, access);
      this.scheduleAccessTokenRefresh(access);
    }

    if (res.refresh_token) {
      this.refreshTokenValue.set(res.refresh_token);
      localStorage.setItem(REFRESH_TOKEN_KEY, res.refresh_token);
    }

    if (res.user) {
      this.currentUser.set(res.user);
      localStorage.setItem(USER_KEY, JSON.stringify(res.user));
    }

    this.refreshFeatureFlags();
  }

  private refreshFeatureFlags(): void {
    queueMicrotask(() => {
      import('./feature.service').then(({ FeatureService }) => {
        this.injector.get(FeatureService).refresh().subscribe();
      });
    });
  }

  private scheduleAccessTokenRefresh(token: string): void {
    this.clearRefreshTimer();
    const expMs = this.readTokenExpiryMs(token);
    if (!expMs) return;

    const delay = Math.max(expMs - Date.now() - this.refreshMarginMs, 15_000);
    this.accessRefreshTimer = setTimeout(() => {
      this.refreshAccessTokenShared().subscribe({
        error: () => undefined,
      });
    }, delay);
  }

  private readTokenExpiryMs(token: string): number | null {
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      return payload.exp ? payload.exp * 1000 : null;
    } catch {
      return null;
    }
  }

  private clearRefreshTimer(): void {
    if (this.accessRefreshTimer) {
      clearTimeout(this.accessRefreshTimer);
      this.accessRefreshTimer = null;
    }
  }
}
