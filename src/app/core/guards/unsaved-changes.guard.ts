import { CanDeactivateFn } from '@angular/router';
import { inject } from '@angular/core';
import { RolePermissionsComponent } from '../../features/roles/pages/role-permissions/role-permissions.component';
import { DialogService } from '../services/dialog.service';

export const rolePermissionsUnsavedGuard: CanDeactivateFn<RolePermissionsComponent> = (component) => {
  if (!component.hasUnsavedChanges()) {
    return true;
  }

  return inject(DialogService).confirm({
    title: 'Leave without saving?',
    message: 'You have unsaved permission changes. If you leave now, those changes will be lost.',
    confirmText: 'Leave',
    cancelText: 'Stay',
    tone: 'warning',
    icon: 'logout',
  });
};
