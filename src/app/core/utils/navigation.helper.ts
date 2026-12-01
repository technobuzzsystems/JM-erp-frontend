import { AuthService } from '../services/auth.service';
import { canAccessJobCardRegister, isPlatformSupervisor } from '../constants/role.constants';

export interface LandingRouteOption {
  path: string;
  canAccess: (auth: AuthService) => boolean;
}

export const LANDING_ROUTE_OPTIONS: LandingRouteOption[] = [
  { path: '/supervisor/businesses', canAccess: (auth) => isPlatformSupervisor(auth.currentUser()) },
  { path: '/supervisor/features', canAccess: (auth) => isPlatformSupervisor(auth.currentUser()) },
  { path: '/dashboard', canAccess: (auth) => auth.permissions().length > 0 || isPlatformSupervisor(auth.currentUser()) },
  { path: '/production/invoicing/pending', canAccess: (auth) => auth.hasPermission('production.invoicing.manage') },
  { path: '/production/dispatch/ready-for-dispatch', canAccess: (auth) => auth.hasPermission('production.dispatch.manage') || auth.hasPermission('production.dispatch.assign') || auth.hasPermission('production.dispatch.view') },
  { path: '/purchase-orders', canAccess: (auth) => auth.hasPermission('purchase_orders.view') },
  { path: '/inquiries', canAccess: (auth) => auth.hasPermission('inquiries.view') },
  { path: '/job-cards', canAccess: (auth) => canAccessJobCardRegister(auth) },
  { path: '/customers', canAccess: (auth) => auth.hasPermission('customers.view') },
  { path: '/users', canAccess: (auth) => auth.hasPermission('users.view') },
  { path: '/roles', canAccess: (auth) => auth.hasPermission('roles.view') },
  { path: '/permissions', canAccess: (auth) => auth.hasPermission('permissions.view') },
];

export function resolveLandingRoute(auth: AuthService): string | null {
  for (const option of LANDING_ROUTE_OPTIONS) {
    if (option.canAccess(auth)) {
      return option.path;
    }
  }
  return null;
}

export function resolveUnauthorizedRedirect(auth: AuthService): string {
  return resolveLandingRoute(auth) ?? '/login';
}
