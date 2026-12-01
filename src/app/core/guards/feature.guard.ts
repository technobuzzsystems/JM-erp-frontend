import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { FeatureService } from '../services/feature.service';

export const featureGuard: CanActivateFn = (route) => {
  const features = inject(FeatureService);
  const router = inject(Router);
  const featureKey = route.data?.['featureKey'];

  if (!featureKey || features.isEnabled(String(featureKey))) {
    return true;
  }

  return router.createUrlTree(['/dashboard']);
};
