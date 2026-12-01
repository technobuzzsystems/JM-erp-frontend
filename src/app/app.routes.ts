import { Route, Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { featureGuard } from './core/guards/feature.guard';
import { homeRedirectGuard } from './core/guards/role.guard';
import { supervisorGuard } from './core/guards/supervisor.guard';
import { anyPermissionGuard, permissionGuard } from './core/guards/permission.guard';
import { rolePermissionsUnsavedGuard } from './core/guards/unsaved-changes.guard';
import { JOB_CARD_REGISTER_PERMISSION, JOB_CARD_VIEW_PERMISSIONS } from './core/constants/role.constants';

const FEATURE_ROUTE_RULES: Array<[RegExp, string]> = [
  [/^job-cards\/:id\/production-report$/, 'PRODUCTION_REPORT_OCR'],
  [/^production-report\//, 'PRODUCTION_REPORT_OCR'],
  [/^quotations(\/|$)/, 'QUOTATION'],
  [/^inquiries(\/|$)/, 'INQUIRY'],
  [/^qc-blocked-jobs(\/|$)/, 'JOB_CARD'],
  [/^job-cards(\/|$)/, 'JOB_CARD'],
  [/^sheet-inventory(\/|$)/, 'SHEET_INVENTORY'],
  [/^customer-inventory(\/|$)/, 'CUSTOMER_INVENTORY'],
  [/^vendors(\/|$)/, 'VENDORS'],
  [/^purchase-orders(\/|$)/, 'PURCHASE_ORDERS'],
  [/^email-(settings|history)(\/|$)/, 'EMAIL_NOTIFICATIONS'],
  [/^production\/job-cards\/:id\/cutting-/, 'CUTTING_QC'],
  [/^production\/quality-check-reports\//, 'CUTTING_QC'],
  [/^production\/cutting-qc(\/|$)/, 'CUTTING_QC'],
  [/^production\/job-cards\/:id\/bending-/, 'BENDING_QC'],
  [/^production\/bending-quality-check-reports\//, 'BENDING_QC'],
  [/^production\/bending-qc-reports\//, 'BENDING_QC'],
  [/^production\/bending-qc(\/|$)/, 'BENDING_QC'],
  [/^production\/bending(\/|$)/, 'BENDING_WORKFLOW'],
  [/^production\/cutting(\/|$)/, 'CUTTING_WORKFLOW'],
  [/^production\/pending(\/|$)/, 'CUTTING_WORKFLOW'],
  [/^production\/job-cards\/:id\/manage$/, 'CUTTING_WORKFLOW'],
  [/^production\/charges(\/|$)/, 'CHARGES_WORKFLOW'],
  [/^production\/invoicing(\/|$)/, 'INVOICING_WORKFLOW'],
  [/^production\/dispatch(\/|$)/, 'DISPATCH_WORKFLOW'],
  [/^invoices(\/|$)/, 'INVOICING_WORKFLOW'],
  [/^print-challan\//, 'DISPATCH_WORKFLOW'],
];

function featureKeyForRoute(path: string): string | null {
  for (const [pattern, featureKey] of FEATURE_ROUTE_RULES) {
    if (pattern.test(path)) return featureKey;
  }
  return null;
}

function applyFeatureGuards(routeList: Routes): Routes {
  return routeList.map((route) => {
    const next: Route = { ...route };
    if (next.children) {
      next.children = applyFeatureGuards(next.children);
    }
    if (!next.path || next.redirectTo || !next.loadComponent) {
      return next;
    }
    const featureKey = featureKeyForRoute(next.path);
    if (!featureKey) return next;
    next.canActivate = [...(next.canActivate ?? []), featureGuard];
    next.data = { ...(next.data ?? {}), featureKey };
    return next;
  });
}

const appRoutes: Routes = [
  {
    path: 'login',
    loadComponent: () => import('./pages/login/login').then(m => m.LoginComponent)
  },
  {
    path: 'reset-password',
    loadComponent: () => import('./pages/reset-password/reset-password.component').then(m => m.ResetPasswordComponent)
  },
  {
    path: '',
    pathMatch: 'full',
    canActivate: [homeRedirectGuard],
    children: []
  },
  {
    path: '',
    loadComponent: () => import('./shared/components/layout/layout').then(m => m.LayoutComponent),
    canActivate: [authGuard],
    children: [
      {
        path: 'dashboard',
        canActivate: [anyPermissionGuard],
        loadComponent: () => import('./pages/dashboard/dashboard').then(m => m.DashboardComponent)
      },
      {
        path: 'profile',
        loadComponent: () => import('./pages/profile/profile').then(m => m.ProfileComponent)
      },
      {
        path: 'notifications',
        loadComponent: () => import('./pages/notifications/notifications').then(m => m.NotificationsPageComponent)
      },
      {
        path: 'customers',
        canActivate: [permissionGuard('customers.view')],
        loadComponent: () => import('./pages/customers/customers').then(m => m.CustomersComponent)
      },
      {
        path: 'customers/:id',
        canActivate: [permissionGuard('customers.view')],
        loadComponent: () => import('./pages/customers/customer-detail').then(m => m.CustomerDetailComponent)
      },
      {
        path: 'inquiries',
        canActivate: [permissionGuard('inquiries.view')],
        loadComponent: () => import('./pages/inquiries/inquiries').then(m => m.InquiriesComponent)
      },
      {
        path: 'quotations',
        canActivate: [permissionGuard('quotation.view')],
        loadComponent: () =>
          import('./features/quotation/pages/quotation-list/quotation-list.component').then(m => m.QuotationListComponent)
      },
      {
        path: 'quotations/new',
        canActivate: [permissionGuard('quotation.create')],
        loadComponent: () =>
          import('./features/quotation/pages/quotation-form/quotation-form.component').then(m => m.QuotationFormComponent)
      },
      {
        path: 'quotations/:id/edit',
        canActivate: [permissionGuard('quotation.edit')],
        loadComponent: () =>
          import('./features/quotation/pages/quotation-form/quotation-form.component').then(m => m.QuotationFormComponent)
      },
      {
        path: 'quotations/print/combined',
        canActivate: [permissionGuard('quotation.view')],
        loadComponent: () =>
          import('./features/quotation/pages/quotation-print/quotation-combined-print.component').then(m => m.QuotationCombinedPrintComponent)
      },
      {
        path: 'quotations/:id/print',
        canActivate: [permissionGuard('quotation.view')],
        loadComponent: () =>
          import('./features/quotation/pages/quotation-print/quotation-print.component').then(m => m.QuotationPrintComponent)
      },
      {
        path: 'job-cards',
        canActivate: [permissionGuard(JOB_CARD_REGISTER_PERMISSION)],
        loadComponent: () => import('./pages/job-cards/job-cards').then(m => m.JobCardsComponent)
      },
      {
        path: 'qc-blocked-jobs',
        canActivate: [permissionGuard('jobcards.view')],
        loadComponent: () => import('./pages/qc-blocked-jobs/qc-blocked-jobs').then(m => m.QcBlockedJobsComponent)
      },
      {
        path: 'job-cards/new',
        canActivate: [permissionGuard('jobcards.create')],
        loadComponent: () =>
          import('./features/job-card/pages/job-card-form/job-card-form.component').then(m => m.JobCardFormComponent)
      },
      {
        path: 'job-cards/:id/edit',
        canActivate: [permissionGuard(['jobcards.create', 'jobcards.edit'])],
        loadComponent: () =>
          import('./features/job-card/pages/job-card-form/job-card-form.component').then(m => m.JobCardFormComponent)
      },
      {
        path: 'job-cards/:id',
        canActivate: [permissionGuard(JOB_CARD_VIEW_PERMISSIONS)],
        loadComponent: () => import('./pages/job-cards/job-card-detail/job-card-detail').then(m => m.JobCardDetailComponent)
      },
      {
        path: 'job-cards/:id/production-report',
        canActivate: [permissionGuard(['jobcards.create', 'jobcards.edit', 'production.charges.manage', 'production.cutting.manage'])],
        loadComponent: () =>
          import('./features/production-report/pages/production-report-upload/production-report-upload.component').then(
            (m) => m.ProductionReportUploadComponent
          ),
      },
      {
        path: 'production/pending',
        canActivate: [permissionGuard('production.pending.view')],
        loadComponent: () => import('./features/cutting-workflow/pages/cutting-workflow/cutting-workflow.component').then(m => m.CuttingWorkflowComponent),
        data: { cuttingTab: 'pending' },
      },
      {
        path: 'production/job-cards/:id/manage',
        canActivate: [permissionGuard(['production.cutting.manage', 'jobcards.view'])],
        loadComponent: () =>
          import('./features/cutting-workflow/pages/job-card-manage/job-card-manage.component').then(
            (m) => m.JobCardManageComponent
          ),
      },
      {
        path: 'production/job-cards/:id/view',
        canActivate: [permissionGuard([
          'jobcards.view',
          'production.cutting_qc.view',
          'production.bending_qc.view',
          'production.cutting.view',
          'production.bending.view',
          'production.invoicing.view',
          'production.invoicing.manage',
          'production.charges.view',
          'production.charges.manage',
          'production.dispatch.view',
          'production.dispatch.assign',
        ])],
        loadComponent: () =>
          import('./features/job-card/pages/job-card-view/job-card-view.component').then(
            (m) => m.JobCardViewComponent
          ),
      },
      {
        path: 'production/cutting',
        redirectTo: 'production/cutting/in-progress',
        pathMatch: 'full',
      },
      {
        path: 'production/cutting/in-progress',
        canActivate: [permissionGuard('production.cutting.view')],
        loadComponent: () => import('./features/cutting-workflow/pages/cutting-workflow/cutting-workflow.component').then(m => m.CuttingWorkflowComponent),
        data: { cuttingTab: 'in_progress' },
      },
      {
        path: 'production/cutting/stopped',
        canActivate: [permissionGuard('production.cutting.view')],
        loadComponent: () => import('./features/cutting-workflow/pages/cutting-workflow/cutting-workflow.component').then(m => m.CuttingWorkflowComponent),
        data: { cuttingTab: 'stopped' },
      },
      {
        path: 'production/cutting/completed',
        canActivate: [permissionGuard('production.cutting.view')],
        loadComponent: () => import('./features/cutting-workflow/pages/cutting-workflow/cutting-workflow.component').then(m => m.CuttingWorkflowComponent),
        data: { cuttingTab: 'completed' },
      },
      {
        path: 'production/cutting-qc',
        redirectTo: 'production/cutting-qc/pending',
        pathMatch: 'full',
      },
      {
        path: 'production/cutting-qc/pending',
        canActivate: [permissionGuard('production.cutting_qc.view')],
        loadComponent: () => import('./features/cutting-qc-workflow/pages/cutting-qc-workflow/cutting-qc-workflow.component').then(m => m.CuttingQcWorkflowComponent),
        data: { qcTab: 'pending' },
      },
      {
        path: 'production/cutting-qc/passed',
        canActivate: [permissionGuard('production.cutting_qc.view')],
        loadComponent: () => import('./features/cutting-qc-workflow/pages/cutting-qc-workflow/cutting-qc-workflow.component').then(m => m.CuttingQcWorkflowComponent),
        data: { qcTab: 'passed' },
      },
      {
        path: 'production/cutting-qc/rejected',
        canActivate: [permissionGuard('production.cutting_qc.view')],
        loadComponent: () => import('./features/cutting-qc-workflow/pages/cutting-qc-workflow/cutting-qc-workflow.component').then(m => m.CuttingQcWorkflowComponent),
        data: { qcTab: 'rejected' },
      },
      {
        path: 'production/job-cards/:id/cutting-qc',
        canActivate: [permissionGuard(['production.cutting_qc.manage', 'jobcards.view'])],
        loadComponent: () => import('./features/cutting-qc-workflow/pages/cutting-qc-inspection/cutting-qc-inspection.component').then(m => m.CuttingQcInspectionComponent),
      },
      {
        path: 'production/job-cards/:id/cutting-quality-check',
        canActivate: [permissionGuard(['production.cutting_qc.manage', 'jobcards.view'])],
        loadComponent: () => import('./features/cutting-qc-workflow/pages/cutting-quality-check/cutting-quality-check.component').then(m => m.CuttingQualityCheckComponent),
      },
      {
        path: 'production/quality-check-reports/:jobCardId',
        canActivate: [permissionGuard(['jobcards.view', 'production.cutting_qc.view', 'production.cutting_qc.manage'])],
        loadComponent: () => import('./features/cutting-qc-workflow/pages/cutting-quality-check-report/cutting-quality-check-report.component').then(m => m.CuttingQualityCheckReportComponent),
      },
      {
        path: 'production/qc-reports/:qcId',
        canActivate: [permissionGuard(['jobcards.view', 'production.cutting_qc.view', 'production.bending_qc.view'])],
        loadComponent: () => import('./features/cutting-qc-workflow/pages/cutting-qc-report/cutting-qc-report.component').then(m => m.CuttingQcReportComponent),
      },
      {
        path: 'production/bending',
        redirectTo: 'production/bending/pending',
        pathMatch: 'full',
      },
      {
        path: 'production/bending/pending',
        canActivate: [permissionGuard('production.bending.view')],
        loadComponent: () => import('./features/bending-workflow/pages/bending-workflow/bending-workflow.component').then(m => m.BendingWorkflowComponent),
        data: { bendingTab: 'pending' },
      },
      {
        path: 'production/bending/in-progress',
        canActivate: [permissionGuard('production.bending.view')],
        loadComponent: () => import('./features/bending-workflow/pages/bending-workflow/bending-workflow.component').then(m => m.BendingWorkflowComponent),
        data: { bendingTab: 'in_progress' },
      },
      {
        path: 'production/bending/stopped',
        canActivate: [permissionGuard('production.bending.view')],
        loadComponent: () => import('./features/bending-workflow/pages/bending-workflow/bending-workflow.component').then(m => m.BendingWorkflowComponent),
        data: { bendingTab: 'stopped' },
      },
      {
        path: 'production/bending/completed',
        canActivate: [permissionGuard('production.bending.view')],
        loadComponent: () => import('./features/bending-workflow/pages/bending-workflow/bending-workflow.component').then(m => m.BendingWorkflowComponent),
        data: { bendingTab: 'completed' },
      },
      {
        path: 'production/bending-qc',
        redirectTo: 'production/bending-qc/pending',
        pathMatch: 'full',
      },
      {
        path: 'production/bending-qc/pending',
        canActivate: [permissionGuard('production.bending_qc.view')],
        loadComponent: () => import('./features/bending-qc-workflow/pages/bending-qc-workflow/bending-qc-workflow.component').then(m => m.BendingQcWorkflowComponent),
        data: { qcTab: 'pending' },
      },
      {
        path: 'production/bending-qc/passed',
        canActivate: [permissionGuard('production.bending_qc.view')],
        loadComponent: () => import('./features/bending-qc-workflow/pages/bending-qc-workflow/bending-qc-workflow.component').then(m => m.BendingQcWorkflowComponent),
        data: { qcTab: 'passed' },
      },
      {
        path: 'production/bending-qc/rejected',
        canActivate: [permissionGuard('production.bending_qc.view')],
        loadComponent: () => import('./features/bending-qc-workflow/pages/bending-qc-workflow/bending-qc-workflow.component').then(m => m.BendingQcWorkflowComponent),
        data: { qcTab: 'rejected' },
      },
      {
        path: 'production/job-cards/:id/bending-qc',
        canActivate: [permissionGuard(['production.bending_qc.manage', 'jobcards.view'])],
        loadComponent: () => import('./features/bending-qc-workflow/pages/bending-qc-inspection/bending-qc-inspection.component').then(m => m.BendingQcInspectionComponent),
      },
      {
        path: 'production/job-cards/:id/bending-quality-check',
        canActivate: [permissionGuard(['production.bending_qc.manage', 'jobcards.view'])],
        loadComponent: () => import('./features/bending-qc-workflow/pages/bending-quality-check/bending-quality-check.component').then(m => m.BendingQualityCheckComponent),
      },
      {
        path: 'production/bending-quality-check-reports/:jobCardId',
        canActivate: [permissionGuard(['jobcards.view', 'production.bending_qc.view', 'production.bending_qc.manage'])],
        loadComponent: () => import('./features/bending-qc-workflow/pages/bending-quality-check-report/bending-quality-check-report.component').then(m => m.BendingQualityCheckReportComponent),
      },
      {
        path: 'production/bending-qc-reports/:qcId',
        canActivate: [permissionGuard(['jobcards.view', 'production.bending_qc.view'])],
        loadComponent: () => import('./features/bending-qc-workflow/pages/bending-qc-report/bending-qc-report.component').then(m => m.BendingQcReportComponent),
      },
      {
        path: 'production/invoicing',
        redirectTo: 'production/invoicing/pending',
        pathMatch: 'full',
      },
      {
        path: 'production/charges',
        canActivate: [permissionGuard('production.charges.view')],
        loadComponent: () =>
          import('./features/charges-workflow/pages/charges-workflow/charges-workflow.component').then(
            (m) => m.ChargesWorkflowComponent
          ),
      },
      {
        path: 'production/job-cards/:id/mark-charges',
        redirectTo: 'job-cards/:id',
        pathMatch: 'full',
      },
      {
        path: 'production/invoicing/pending',
        canActivate: [permissionGuard('production.invoicing.view')],
        loadComponent: () =>
          import('./features/invoicing-workflow/pages/invoicing-workflow/invoicing-workflow.component').then(
            (m) => m.InvoicingWorkflowComponent
          ),
        data: { invoicingTab: 'pending' },
      },
      {
        path: 'production/invoicing/created',
        canActivate: [permissionGuard('production.invoicing.view')],
        loadComponent: () =>
          import('./features/invoicing-workflow/pages/invoicing-workflow/invoicing-workflow.component').then(
            (m) => m.InvoicingWorkflowComponent
          ),
        data: { invoicingTab: 'invoices' },
      },
      {
        path: 'production/dispatch',
        redirectTo: 'production/dispatch/ready-for-dispatch',
        pathMatch: 'full',
      },
      {
        path: 'production/dispatch/ready-for-dispatch',
        canActivate: [permissionGuard(['production.dispatch.view', 'production.dispatch.assign'])],
        loadComponent: () => import('./features/dispatch-workflow/pages/dispatch-workflow/dispatch-workflow.component').then(m => m.DispatchWorkflowComponent),
        data: { dispatchTab: 'ready_for_dispatch' },
      },
      {
        path: 'production/dispatch/ready-to-dispatch',
        canActivate: [permissionGuard('production.dispatch.view')],
        loadComponent: () => import('./features/dispatch-workflow/pages/dispatch-workflow/dispatch-workflow.component').then(m => m.DispatchWorkflowComponent),
        data: { dispatchTab: 'ready_to_dispatch' },
      },
      {
        path: 'production/dispatch/dispatched',
        canActivate: [permissionGuard('production.dispatch.view')],
        loadComponent: () => import('./features/dispatch-workflow/pages/dispatch-workflow/dispatch-workflow.component').then(m => m.DispatchWorkflowComponent),
        data: { dispatchTab: 'dispatched' },
      },
      {
        path: 'production/completed',
        canActivate: [permissionGuard('production.completed.view')],
        loadComponent: () => import('./features/production/pages/production-stage-list/production-stage-list.component').then(m => m.ProductionStageListComponent),
        data: { stageKey: 'completed' },
      },
      {
        path: 'production',
        redirectTo: 'production/pending',
        pathMatch: 'full',
      },
      {
        path: 'production-report/:jobCardId',
        canActivate: [permissionGuard(['production.view', 'production.create', 'production.cutting.manage'])],
        loadComponent: () => import('./pages/production/production-report/production-report').then(m => m.ProductionReportComponent)
      },
      {
        path: 'machines',
        canActivate: [permissionGuard('machines.view')],
        loadComponent: () => import('./pages/machines/machines').then(m => m.MachinesComponent)
      },
      {
        path: 'profit-analysis',
        canActivate: [permissionGuard('production.view')],
        loadComponent: () => import('./pages/profit-analysis/profit-analysis').then(m => m.ProfitAnalysisComponent)
      },
      {
        path: 'materials',
        canActivate: [permissionGuard('materials.view')],
        loadComponent: () => import('./pages/materials/materials').then(m => m.MaterialsComponent)
      },
      {
        path: 'sheet-inventory',
        canActivate: [permissionGuard('sheet_inventory.view')],
        loadComponent: () => import('./pages/sheet-inventory/sheet-inventory').then(m => m.SheetInventoryComponent)
      },
      {
        path: 'customer-inventory',
        canActivate: [permissionGuard('customer_inventory.view')],
        loadComponent: () => import('./pages/customer-inventory/customer-inventory').then(m => m.CustomerInventoryComponent)
      },
      {
        path: 'units',
        canActivate: [permissionGuard('units.view')],
        loadComponent: () => import('./pages/units/units').then(m => m.UnitsComponent)
      },
      {
        path: 'vendors',
        canActivate: [permissionGuard('vendors.view')],
        loadComponent: () => import('./pages/vendors/vendors').then(m => m.VendorsComponent)
      },
      {
        path: 'items',
        canActivate: [permissionGuard('items.view')],
        loadComponent: () => import('./pages/items/items').then(m => m.ItemsComponent)
      },
      {
        path: 'vendor-item-prices',
        canActivate: [permissionGuard('vendor_item_prices.view')],
        loadComponent: () =>
          import('./pages/vendor-item-prices/vendor-item-prices').then(m => m.VendorItemPricesComponent)
      },
      {
        path: 'purchase-orders',
        canActivate: [permissionGuard('purchase_orders.view')],
        loadComponent: () => import('./pages/purchase-orders/purchase-orders').then(m => m.PurchaseOrdersComponent)
      },
      {
        path: 'permissions',
        canActivate: [permissionGuard('permissions.view')],
        loadComponent: () =>
          import('./features/permissions/pages/permission-list/permission-list.component').then(
            m => m.PermissionListComponent
          )
      },
      {
        path: 'permissions/add',
        canActivate: [permissionGuard('permissions.create')],
        loadComponent: () =>
          import('./features/permissions/pages/permission-add/permission-add.component').then(
            m => m.PermissionAddComponent
          )
      },
      {
        path: 'permissions/edit/:id',
        canActivate: [permissionGuard('permissions.edit')],
        loadComponent: () =>
          import('./features/permissions/pages/permission-edit/permission-edit.component').then(
            m => m.PermissionEditComponent
          )
      },
      {
        path: 'roles',
        canActivate: [permissionGuard('roles.view')],
        loadComponent: () =>
          import('./features/roles/pages/role-list/role-list.component').then(m => m.RoleListComponent)
      },
      {
        path: 'roles/add',
        canActivate: [permissionGuard('roles.create')],
        loadComponent: () =>
          import('./features/roles/pages/role-add/role-add.component').then(m => m.RoleAddComponent)
      },
      {
        path: 'roles/edit/:id',
        canActivate: [permissionGuard('roles.edit')],
        loadComponent: () =>
          import('./features/roles/pages/role-edit/role-edit.component').then(m => m.RoleEditComponent)
      },
      {
        path: 'roles/view/:id',
        canActivate: [permissionGuard('roles.view')],
        loadComponent: () =>
          import('./features/roles/pages/role-view/role-view.component').then(m => m.RoleViewComponent)
      },
      {
        path: 'roles/:id/permissions',
        canActivate: [permissionGuard('roles.manage_permissions')],
        canDeactivate: [rolePermissionsUnsavedGuard],
        loadComponent: () =>
          import('./features/roles/pages/role-permissions/role-permissions.component').then(
            m => m.RolePermissionsComponent
          )
      },
      {
        path: 'users',
        canActivate: [permissionGuard('users.view')],
        loadComponent: () =>
          import('./features/users/pages/user-list/user-list.component').then(m => m.UserListComponent)
      },
      {
        path: 'users/add',
        canActivate: [permissionGuard('users.create')],
        loadComponent: () =>
          import('./features/users/pages/user-add/user-add.component').then(m => m.UserAddComponent)
      },
      {
        path: 'users/edit/:id',
        canActivate: [permissionGuard('users.edit')],
        loadComponent: () =>
          import('./features/users/pages/user-edit/user-edit.component').then(m => m.UserEditComponent)
      },
      {
        path: 'users/view/:id',
        canActivate: [permissionGuard('users.view')],
        loadComponent: () =>
          import('./features/users/pages/user-view/user-view.component').then(m => m.UserViewComponent)
      },
      {
        path: 'email-settings',
        canActivate: [permissionGuard('email.settings.manage')],
        loadComponent: () =>
          import('./features/email/pages/email-settings/email-settings.component').then(
            m => m.EmailSettingsComponent
          )
      },
      {
        path: 'email-history',
        canActivate: [permissionGuard('email.history.view')],
        loadComponent: () =>
          import('./features/email/pages/email-history/email-history.component').then(
            m => m.EmailHistoryComponent
          )
      },
      {
        path: 'supervisor/businesses',
        canActivate: [supervisorGuard],
        loadComponent: () =>
          import('./features/supervisor/pages/businesses/businesses.component').then(
            m => m.BusinessesComponent
          )
      },
      {
        path: 'supervisor/features',
        canActivate: [supervisorGuard],
        loadComponent: () =>
          import('./features/supervisor/pages/feature-control/feature-control.component').then(
            m => m.FeatureControlComponent
          )
      },
      {
        path: 'print-challan/:id',
        loadComponent: () =>
          import('./features/dispatch-workflow/pages/challan-print-page/challan-print-page.component').then(
            m => m.ChallanPrintPageComponent
          )
      },
      {
        path: 'invoices/:id',
        loadComponent: () =>
          import('./pages/invoice-view/invoice-view.component').then(
            m => m.InvoiceViewComponent
          )
      }
    ]
  },
  {
    path: '**',
    redirectTo: 'login'
  }
];

export const routes: Routes = applyFeatureGuards(appRoutes);
