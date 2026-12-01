import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { FeatureService } from '../services/feature.service';
import { resolveLandingRoute } from '../utils/navigation.helper';

export const supervisorGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const features = inject(FeatureService);
  const router = inject(Router);

  if (!auth.isLoggedIn() || !auth.currentUser()) {
    return router.createUrlTree(['/login']);
  }

  if (features.isSupervisor()) {
    return true;
  }

  const landing = resolveLandingRoute(auth);
  return router.createUrlTree([landing ?? '/dashboard']);
};
