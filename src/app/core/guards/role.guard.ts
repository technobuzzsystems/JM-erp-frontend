import { inject } from '@angular/core';
import { Router, CanActivateFn, UrlTree } from '@angular/router';
import { map } from 'rxjs/operators';
import { AuthService } from '../services/auth.service';
import { resolveLandingRoute } from '../utils/navigation.helper';

export const roleGuard = (allowedRoles: string[]) => {
  return (): boolean | UrlTree => {
    const auth = inject(AuthService);
    const router = inject(Router);

    if (!auth.isLoggedIn() || !auth.currentUser()) {
      return router.createUrlTree(['/login']);
    }

    if (auth.hasRole(allowedRoles)) {
      return true;
    }

    console.warn('Unauthorized access blocked by roleGuard.');
    const landing = resolveLandingRoute(auth);
    return router.createUrlTree([landing ?? '/login']);
  };
};

export const homeRedirectGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!auth.isLoggedIn() || !auth.currentUser()) {
    return router.createUrlTree(['/login']);
  }

  return auth.ensurePermissionsLoaded().pipe(
    map((ready) => {
      if (!ready) {
        return router.createUrlTree(['/login']);
      }

      const landing = resolveLandingRoute(auth);
      return router.createUrlTree([landing ?? '/login']);
    })
  );
};
