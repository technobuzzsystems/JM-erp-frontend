import { HttpContextToken, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';

const AUTH_RETRIED = new HttpContextToken(() => false);

function isAnonymousAuthUrl(url: string): boolean {
  return [
    '/auth/login',
    '/auth/refresh',
    '/auth/logout',
    '/auth/forgot-password',
    '/auth/reset-password',
  ].some((path) => url.includes(path));
}

function isExpiredAccessResponse(error: HttpErrorResponse): boolean {
  if (error.status === 401) return true;
  return error.status === 403 && error.error?.code === 'ACCESS_TOKEN_EXPIRED';
}

export const jwtInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const anonymous = isAnonymousAuthUrl(req.url);
  const alreadyRetried = req.context.get(AUTH_RETRIED);
  const token = authService.token();

  let authReq = req.clone({ withCredentials: true });
  if (token && !anonymous) {
    authReq = authReq.clone({
      setHeaders: {
        Authorization: `Bearer ${token}`,
      },
    });
  }

  const retryWithFreshAccessToken = () =>
    authService.refreshAccessTokenShared().pipe(
      switchMap((freshToken) =>
        next(
          req.clone({
            withCredentials: true,
            context: req.context.set(AUTH_RETRIED, true),
            setHeaders: {
              Authorization: `Bearer ${freshToken}`,
            },
          })
        )
      ),
      catchError((refreshError) => {
        authService.clearLocalSession();
        router.navigate(['/login']);
        return throwError(() => refreshError);
      })
    );

  if (!anonymous && !alreadyRetried && token && authService.isTokenExpired(token)) {
    return retryWithFreshAccessToken();
  }

  return next(authReq).pipe(
    catchError((error: HttpErrorResponse) => {
      if (
        !anonymous &&
        !alreadyRetried &&
        isExpiredAccessResponse(error) &&
        authService.getRefreshToken()
      ) {
        return retryWithFreshAccessToken();
      }
      return throwError(() => error);
    })
  );
};
