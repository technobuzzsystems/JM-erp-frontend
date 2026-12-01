import { Component, inject, signal, computed, OnInit, OnDestroy, Input, HostListener, ElementRef } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet, NavigationEnd } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { filter, Subscription, Subject, debounceTime, distinctUntilChanged } from 'rxjs';
import { AuthService } from '../../../core/services/auth.service';
import { ThemeService } from '../../../core/services/theme.service';
import { PageTitleService } from '../../../core/services/page-title.service';
import { GlobalSearchService, GlobalSearchResult } from '../../../core/services/global-search.service';

import { PRODUCTION_STAGES } from '../../../features/production/constants/production-stages.config';
import { CUTTING_PRODUCTION_MENU } from '../../../features/cutting-workflow/constants/cutting-workflow.config';
import { CUTTING_QC_PRODUCTION_MENU } from '../../../features/cutting-qc-workflow/constants/cutting-qc-workflow.config';
import { BENDING_PRODUCTION_MENU } from '../../../features/bending-workflow/constants/bending-workflow.config';
import { BENDING_QC_PRODUCTION_MENU } from '../../../features/bending-qc-workflow/constants/bending-qc-workflow.config';
import { DISPATCH_PRODUCTION_MENU } from '../../../features/dispatch-workflow/constants/dispatch-workflow.config';
import { INVOICING_PRODUCTION_MENU } from '../../../features/invoicing-workflow/constants/invoicing-workflow.config';
import { CHARGES_PRODUCTION_MENU } from '../../../features/charges-workflow/constants/charges-workflow.config';
import { JOB_CARD_REGISTER_PERMISSION, isDesignerRole, isAdminRole, isDispatchSupervisorRole } from '../../../core/constants/role.constants';
import { DesignerDashboardService } from '../../../core/services/designer-dashboard.service';
import { AdminNotificationService, AdminNotification } from '../../../core/services/admin-notification.service';
import { presentAlertNotification, relativeTimeLabel } from '../../../core/utils/alert-notification';
import { CustomerPrivacyService } from '../../../core/services/customer-privacy.service';
import { FeatureService } from '../../../core/services/feature.service';

import {
  LucideLayoutDashboard, LucideInbox, LucideUsers, LucideClipboardList, LucideSettings, LucideTrendingUp, LucideUserCog, LucideShield, LucideLock, 
  LucideShoppingCart, LucideFileText, LucideRuler, LucideFactory, LucidePackage, LucideFolder, LucideScissors, LucideSquare, LucideWrench, LucideTruck, 
  LucideReceipt, LucideLogOut, LucideChevronRight, LucideChevronLeft, LucideMenu, LucideBell, LucideCircle, LucidePanelLeftClose, LucidePanelLeftOpen
} from '@lucide/angular';

interface MenuItem {
  label: string;
  path?: string;
  icon: string;
  iconClass: string;
  exact?: boolean;
  permission?: string | string[];
  featureKey?: string;
  children?: MenuItem[];
  isHeader?: boolean;
  isIndented?: boolean;
}

interface MenuSection {
  title: string;
  items: MenuItem[];
}

@Component({
  selector: 'app-sidebar-icon',
  standalone: true,
  imports: [
    CommonModule,
    LucideLayoutDashboard, LucideInbox, LucideUsers, LucideClipboardList, LucideSettings, LucideTrendingUp, LucideUserCog, LucideShield, LucideLock, 
    LucideShoppingCart, LucideFileText, LucideRuler, LucideFactory, LucidePackage, LucideFolder, LucideScissors, LucideSquare, LucideWrench, LucideTruck, 
    LucideReceipt, LucideLogOut, LucideChevronRight, LucideChevronLeft, LucideMenu, LucideBell, LucideCircle, LucidePanelLeftClose, LucidePanelLeftOpen
  ],
  template: `
    <ng-container [ngSwitch]="getMapped(icon)">
      <svg *ngSwitchCase="'LayoutDashboard'" lucideLayoutDashboard [class]="customClass"></svg>
      <svg *ngSwitchCase="'Inbox'" lucideInbox [class]="customClass"></svg>
      <svg *ngSwitchCase="'Users'" lucideUsers [class]="customClass"></svg>
      <svg *ngSwitchCase="'ClipboardList'" lucideClipboardList [class]="customClass"></svg>
      <svg *ngSwitchCase="'Settings'" lucideSettings [class]="customClass"></svg>
      <svg *ngSwitchCase="'TrendingUp'" lucideTrendingUp [class]="customClass"></svg>
      <svg *ngSwitchCase="'UserCog'" lucideUserCog [class]="customClass"></svg>
      <svg *ngSwitchCase="'Shield'" lucideShield [class]="customClass"></svg>
      <svg *ngSwitchCase="'Lock'" lucideLock [class]="customClass"></svg>
      <svg *ngSwitchCase="'ShoppingCart'" lucideShoppingCart [class]="customClass"></svg>
      <svg *ngSwitchCase="'FileText'" lucideFileText [class]="customClass"></svg>
      <svg *ngSwitchCase="'Ruler'" lucideRuler [class]="customClass"></svg>
      <svg *ngSwitchCase="'Factory'" lucideFactory [class]="customClass"></svg>
      <svg *ngSwitchCase="'Package'" lucidePackage [class]="customClass"></svg>
      <svg *ngSwitchCase="'Folder'" lucideFolder [class]="customClass"></svg>
      <svg *ngSwitchCase="'Scissors'" lucideScissors [class]="customClass"></svg>
      <svg *ngSwitchCase="'Square'" lucideSquare [class]="customClass"></svg>
      <svg *ngSwitchCase="'Wrench'" lucideWrench [class]="customClass"></svg>
      <svg *ngSwitchCase="'Truck'" lucideTruck [class]="customClass"></svg>
      <svg *ngSwitchCase="'Receipt'" lucideReceipt [class]="customClass"></svg>
      <svg *ngSwitchCase="'LogOut'" lucideLogOut [class]="customClass"></svg>
      <svg *ngSwitchCase="'ChevronRight'" lucideChevronRight [class]="customClass"></svg>
      <svg *ngSwitchCase="'ChevronLeft'" lucideChevronLeft [class]="customClass"></svg>
      <svg *ngSwitchCase="'Menu'" lucideMenu [class]="customClass"></svg>
      <svg *ngSwitchCase="'PanelLeftClose'" lucidePanelLeftClose [class]="customClass"></svg>
      <svg *ngSwitchCase="'PanelLeftOpen'" lucidePanelLeftOpen [class]="customClass"></svg>
      <svg *ngSwitchCase="'Bell'" lucideBell [class]="customClass"></svg>
      <svg *ngSwitchDefault lucideCircle [class]="customClass"></svg>
    </ng-container>
  `
})
export class SidebarIconComponent {
  @Input() icon = '';
  @Input() customClass = '';

  getMapped(iconOrEmoji: string): string {
    const map: Record<string, string> = {
      '📊': 'LayoutDashboard',
      '📩': 'Inbox',
      '👥': 'Users',
      '📋': 'ClipboardList',
      '⚙️': 'Settings',
      '💰': 'TrendingUp',
      '👤': 'UserCog',
      '🛡️': 'Shield',
      '🔐': 'Lock',
      '🛒': 'ShoppingCart',
      '📄': 'FileText',
      '📏': 'Ruler',
      '🏭': 'Factory',
      '📦': 'Package',
      '📁': 'Folder',
      '✂️': 'Scissors',
      '📐': 'Square',
      '🛠️': 'Wrench',
      '🚚': 'Truck',
      '🧾': 'Receipt',
      'log-out': 'LogOut',
      'chevron-right': 'ChevronRight',
      'chevron-left': 'ChevronLeft',
      'menu': 'Menu',
      'panel-left-close': 'PanelLeftClose',
      'panel-left-open': 'PanelLeftOpen',
      'bell': 'Bell',
    };
    return map[iconOrEmoji] || 'Circle';
  }
}

@Component({
  selector: 'app-layout',
  standalone: true,
  imports: [
    CommonModule, 
    FormsModule,
    RouterOutlet, 
    RouterLink, 
    RouterLinkActive,
    SidebarIconComponent
  ],
  template: `
    <div class="h-screen overflow-hidden flex bg-[#F8FAFC] text-gray-900 font-sans font-[Inter]">
      
      <!-- Floating Premium Sidebar -->
      <aside [class.translate-x-0]="sidebarOpen()"
             [class.-translate-x-[110%]]="!sidebarOpen()"
             [class.sidebar-collapsed]="sidebarCollapsed()"
             [class.md:!w-20]="sidebarCollapsed()"
             class="no-print fixed inset-y-0 left-0 z-50 w-[280px] bg-sidebar border-r border-sidebar-hover transition-all duration-300 ease-in-out md:translate-x-0 flex flex-col overflow-visible shadow-xl">
        
        <!-- Slide toggle (desktop) -->
        <button type="button"
                (click)="toggleDesktopSidebar(); $event.stopPropagation()"
                class="sidebar-edge-toggle hidden md:flex absolute top-[84px] -right-3 z-[90] w-6 h-6 items-center justify-center rounded-full bg-white border border-gray-200 text-gray-600 shadow-md hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-200 transition-all"
                [attr.title]="sidebarCollapsed() ? 'Expand menu' : 'Collapse menu'"
                [attr.aria-label]="sidebarCollapsed() ? 'Expand menu' : 'Collapse menu'"
                [attr.aria-expanded]="!sidebarCollapsed()">
          <span class="inline-flex transition-transform duration-300" [class.rotate-180]="sidebarCollapsed()">
            <app-sidebar-icon icon="chevron-left" customClass="w-3.5 h-3.5"></app-sidebar-icon>
          </span>
        </button>

        <div class="flex flex-col h-full overflow-hidden">
        <!-- Sidebar Logo -->
        <div class="sidebar-logo h-[72px] px-6 flex items-center gap-3 border-b border-sidebar-hover shrink-0">
          <div class="w-9 h-9 rounded-[10px] flex items-center justify-center shadow-sm shadow-black/30 shrink-0 overflow-hidden bg-white">
            <img [src]="brandLogo()" [alt]="brandTitle()" class="w-full h-full object-contain">
          </div>
          <div class="sidebar-brand-text flex flex-col justify-center mt-0.5 min-w-0">
            <h1 class="font-bold tracking-tight text-[15px] text-white leading-none mb-1 truncate">{{ brandTitle() }}</h1>
            <p class="text-[10px] font-bold tracking-widest text-primary-400 uppercase leading-none">{{ brandSubtitle() }}</p>
          </div>
        </div>

        <!-- Navigation Menu -->
        <nav class="flex-1 min-h-0 px-3 py-6 overflow-y-auto overscroll-contain custom-scrollbar relative space-y-6">
          <ng-container *ngFor="let section of menuSections(); let lastSection = last">
            <div>
              <h3 class="sidebar-section-title px-3 text-[11px] font-bold text-sidebar-text uppercase tracking-wider mb-2.5">{{ section.title }}</h3>
              
              <div class="space-y-1">
                <ng-container *ngFor="let item of section.items">
                  <!-- Collapsible group -->
                  <div *ngIf="item.children; else flatLink">
                    <button type="button"
                            (click)="toggleGroup(item.label)"
                            [attr.title]="item.label"
                            [class.bg-sidebar-hover]="isGroupActive(item)"
                            [class.text-sidebar-text-active]="isGroupActive(item)"
                            class="sidebar-nav-item relative w-full flex items-center justify-between gap-3 px-3 h-10 rounded-lg text-sidebar-text hover:bg-sidebar-hover hover:text-sidebar-text-active transition-all duration-200 font-medium text-[14px] group"
                            [class.font-semibold]="isGroupActive(item)">
                      <!-- Active Indicator -->
                      <div *ngIf="isGroupActive(item)" class="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 bg-primary-500 rounded-r-md"></div>
                      
                      <span class="flex items-center gap-3 min-w-0 flex-1">
                        <app-sidebar-icon [icon]="item.icon" [customClass]="isGroupActive(item) ? 'w-5 h-5 text-primary-400 shrink-0' : 'w-5 h-5 text-sidebar-text group-hover:text-sidebar-text-active shrink-0'"></app-sidebar-icon>
                        <span class="sidebar-label truncate whitespace-nowrap">{{ item.label }}</span>
                      </span>
                      <app-sidebar-icon icon="chevron-right" customClass="sidebar-group-chevron w-4 h-4 shrink-0 transition-transform duration-200 text-sidebar-text"
                            [class.rotate-90]="isGroupExpanded(item.label)"></app-sidebar-icon>
                    </button>
                    
                    <!-- Children -->
                    <div *ngIf="isGroupExpanded(item.label)" class="sidebar-children ml-9 mt-1 space-y-1 py-1">
                      <ng-container *ngFor="let child of item.children">
                        <div *ngIf="child.isHeader" class="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-4 mb-2 -ml-3">
                          {{ child.label }}
                        </div>
                        <a *ngIf="!child.isHeader"
                           [routerLink]="child.path"
                           (click)="closeMobileSidebar()"
                           routerLinkActive="text-sidebar-text-active font-semibold bg-sidebar-hover"
                           [routerLinkActiveOptions]="{ exact: child.exact ?? false }"
                           class="flex items-center gap-3 py-2 rounded-lg text-sidebar-text hover:bg-sidebar-hover hover:text-sidebar-text-active transition-all duration-200 font-medium text-[13px] group"
                           [ngClass]="child.isIndented ? 'pl-7 pr-3' : 'px-3'">
                          <div *ngIf="child.isIndented" class="w-1.5 h-1.5 rounded-full bg-slate-300 group-hover:bg-primary-400 transition-colors shrink-0"></div>
                          <span class="truncate">{{ child.label }}</span>
                        </a>
                      </ng-container>
                    </div>
                  </div>

                  <!-- Flat link -->
                  <ng-template #flatLink>
                    <a [routerLink]="item.path"
                       (click)="closeMobileSidebar()"
                       routerLinkActive="active-menu-item"
                       #rla="routerLinkActive"
                       [attr.title]="item.label"
                       [class.bg-sidebar-hover]="rla.isActive"
                       [class.text-sidebar-text-active]="rla.isActive"
                       [class.font-semibold]="rla.isActive"
                       [routerLinkActiveOptions]="{ exact: item.exact ?? false }"
                       class="sidebar-nav-item relative flex items-center gap-3 px-3 h-10 rounded-lg text-sidebar-text hover:bg-sidebar-hover hover:text-sidebar-text-active transition-all duration-200 font-medium text-[14px] group">
                      
                      <!-- Active Indicator -->
                      <div *ngIf="rla.isActive" class="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 bg-primary-500 rounded-r-md"></div>
                      
                      <app-sidebar-icon [icon]="item.icon" [customClass]="rla.isActive ? 'w-5 h-5 text-primary-400 shrink-0' : 'w-5 h-5 text-sidebar-text group-hover:text-sidebar-text-active shrink-0'"></app-sidebar-icon>
                      <span class="sidebar-label truncate whitespace-nowrap">{{ item.label }}</span>
                    </a>
                  </ng-template>
                </ng-container>
              </div>
            </div>
          </ng-container>
        </nav>

        <!-- Sidebar Footer (Profile & Logout) -->
        <div class="p-4 border-t border-sidebar-hover space-y-3 shrink-0">
          <!-- Premium Profile Card -->
          <div class="sidebar-profile flex items-center gap-3 p-3 rounded-xl hover:bg-sidebar-hover transition-colors cursor-pointer group"
               [attr.title]="auth.currentUser()?.username || 'Profile'"
               (click)="goToProfile()">
            <div class="w-10 h-10 rounded-full bg-primary-900 text-primary-300 flex items-center justify-center font-bold shrink-0">
              {{ auth.currentUser()?.username?.[0]?.toUpperCase() }}
            </div>
            <div class="sidebar-user-meta flex-1 min-w-0">
              <h4 class="font-bold text-sm text-white truncate">{{ auth.currentUser()?.username }}</h4>
              <p class="text-[11px] text-sidebar-text font-medium uppercase tracking-wider truncate mt-0.5">{{ auth.currentUser()?.role }}</p>
            </div>
          </div>

          <!-- Logout Button -->
          <button (click)="logout()" 
                  title="Sign Out"
                  class="sidebar-signout w-full h-10 rounded-lg bg-transparent hover:bg-sidebar-hover text-sidebar-text hover:text-white transition-all duration-200 text-[13px] font-semibold flex items-center justify-center gap-2">
            <app-sidebar-icon icon="log-out" customClass="w-[18px] h-[18px] shrink-0"></app-sidebar-icon>
            <span class="sidebar-signout-label">Sign Out</span>
          </button>
        </div>
        </div>
      </aside>

      <!-- Main Workspace Area -->
      <div class="flex-1 flex flex-col min-w-0 h-screen transition-[padding] duration-300 ease-in-out"
           [class.md:pl-[280px]]="!sidebarCollapsed()"
           [class.md:pl-20]="sidebarCollapsed()">
        
        <!-- Sticky Header Wrapper -->
        <div class="app-header no-print shrink-0 relative z-[80] bg-white border-b border-gray-200 shadow-sm h-[72px] overflow-visible">
          <!-- Premium Header -->
          <header class="w-full h-full flex items-center justify-between px-6">
          
            <!-- Sidebar Toggle -->
            <button type="button"
                    (click)="toggleSidebar()"
                    class="p-2 rounded-lg bg-gray-50 text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition-colors mr-3 shrink-0"
                    [attr.title]="sidebarToggleTitle()"
                    [attr.aria-label]="sidebarToggleTitle()"
                    [attr.aria-expanded]="isDesktop() ? !sidebarCollapsed() : sidebarOpen()">
              <app-sidebar-icon [icon]="sidebarToggleIcon()" customClass="w-5 h-5"></app-sidebar-icon>
            </button>
            
            <!-- Left side header -->
            <div class="hidden md:flex items-center gap-6 flex-1">
              <!-- Dynamic Title -->
              <div class="flex flex-col border-r border-gray-200 pr-6 shrink-0">
                @if (isDesignerUser() || isDashboardView()) {
                  <h1 class="text-base font-bold text-gray-900 capitalize">{{ getGreeting() }}, {{ auth.currentUser()?.username }}</h1>
                  @if (isDesignerUser()) {
                    <p class="text-[11px] text-gray-500 mt-0.5">Here's what needs your attention today.</p>
                  } @else {
                    <p class="text-[11px] text-gray-500 mt-0.5 uppercase tracking-wider font-bold">{{ (auth.currentUser()?.role || '').replace('_', ' ') }} • Production Floor</p>
                  }
                } @else {
                  <span class="text-gray-900 text-base font-bold">{{ getPageTitle() }}</span>
                  <p class="text-[11px] text-gray-500 mt-0.5 uppercase tracking-wider font-bold">{{ brandTitle() }}</p>
                }
              </div>

              <!-- Search Bar -->
              <div class="relative w-full max-w-sm" #searchContainer>
                <span class="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 material-symbols-outlined text-[18px]">search</span>
                <input type="text" 
                       [(ngModel)]="globalSearchQuery"
                       (ngModelChange)="onGlobalSearchChange($event)"
                       (focus)="onSearchFocus()"
                       placeholder="Search everywhere..." 
                       class="w-full bg-gray-50 border border-gray-200 text-sm rounded-lg pl-9 pr-4 py-2 focus:outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500 transition-all placeholder:text-gray-400">
                
                <!-- Search Results Dropdown -->
                <div *ngIf="isSearchDropdownOpen" class="absolute top-full left-0 right-0 mt-2 bg-white rounded-xl shadow-xl border border-gray-100 overflow-hidden z-50 max-h-[400px] overflow-y-auto">
                  <div *ngIf="isSearchLoading" class="p-4 text-center text-sm text-gray-500">
                    <span class="w-5 h-5 rounded-full border-2 border-gray-200 border-t-primary-500 animate-spin inline-block mb-2"></span>
                    <p>Searching...</p>
                  </div>
                  
                  <div *ngIf="!isSearchLoading && globalSearchResults.length === 0 && globalSearchQuery.length >= 2" class="p-4 text-center text-sm text-gray-500">
                    No results found for "{{ globalSearchQuery }}"
                  </div>

                  <ng-container *ngIf="!isSearchLoading && globalSearchResults.length > 0">
                    <div *ngFor="let result of globalSearchResults" 
                         (click)="onSearchResultClick(result)"
                         class="p-3 border-b border-gray-50 hover:bg-gray-50 cursor-pointer transition-colors last:border-b-0 flex items-start gap-3">
                      <div class="mt-0.5 shrink-0">
                        <span *ngIf="result.type === 'JobCard'" class="material-symbols-outlined text-blue-500 text-[18px]">content_paste</span>
                        <span *ngIf="result.type === 'Customer'" class="material-symbols-outlined text-emerald-500 text-[18px]">person</span>
                        <span *ngIf="result.type === 'Inquiry'" class="material-symbols-outlined text-purple-500 text-[18px]">mail</span>
                      </div>
                      <div class="min-w-0 flex-1">
                        <div class="flex items-center justify-between gap-2">
                          <h4 class="text-sm font-semibold text-gray-900 truncate">{{ searchTitle(result) }}</h4>
                          <span *ngIf="result.status" class="text-[10px] uppercase font-bold text-gray-500 shrink-0">{{ result.status }}</span>
                        </div>
                        <p class="text-xs text-gray-500 truncate mt-0.5">{{ searchSubtitle(result) }}</p>
                      </div>
                    </div>
                  </ng-container>
                </div>
              </div>
            </div>

            <!-- Right side toolbar -->
            <div class="flex items-center gap-6">
              
              <div class="hidden lg:flex items-center gap-4 text-xs font-semibold text-gray-500 border-r border-gray-200 pr-6">
                <div class="flex items-center gap-1.5"><span class="material-symbols-outlined text-[16px]">calendar_today</span> {{ currentDate | date:'MMM dd, yyyy' }}</div>
              </div>

              <!-- Notifications -->
              <div *ngIf="isAdminUser()">
                <button type="button"
                        (click)="toggleNotifications()"
                        class="relative overflow-visible p-2 rounded-full hover:bg-gray-100 text-gray-500 hover:text-gray-900 transition-colors"
                        title="Notifications">
                  <app-sidebar-icon icon="bell" customClass="w-5 h-5"></app-sidebar-icon>
                  @if (notificationCount() > 0) {
                    <span class="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-white z-10">
                      {{ notificationCount() > 9 ? '9+' : notificationCount() }}
                    </span>
                  }
                </button>
              </div>

              <!-- Profile Info Mini -->
              <div class="flex items-center gap-3 cursor-pointer group" (click)="goToProfile()">
                <div class="w-9 h-9 rounded-full bg-primary-100 text-primary-700 flex items-center justify-center font-bold text-sm border border-primary-200">
                  {{ auth.currentUser()?.username?.[0]?.toUpperCase() }}
                </div>
              </div>
            </div>
          </header>
        </div>

        <!-- Sub-Route View Outlet -->
        <main class="flex-1 w-full p-6 md:p-8 overflow-y-auto relative">
          <router-outlet></router-outlet>
        </main>
      </div>

      @if (notificationsOpen()) {
        <div class="fixed inset-0 z-[60] flex justify-end" (click)="notificationsOpen.set(false)">
          <div class="absolute inset-0 bg-gray-900/40 backdrop-blur-sm"></div>
          <div class="relative w-full sm:w-[420px] md:w-1/2 max-w-xl h-full bg-white shadow-2xl flex flex-col"
               (click)="$event.stopPropagation()">
            <div class="px-5 py-4 border-b border-gray-100 flex items-center justify-between shrink-0">
              <span class="text-sm font-bold text-gray-900 uppercase tracking-wider">Notifications</span>
              <div class="flex items-center gap-2">
                @if (notificationCount() > 0) {
                  <button type="button"
                          (click)="adminNotificationService.markAllAsRead()"
                          class="text-xs font-semibold text-emerald-600 hover:text-emerald-800 px-2 py-1">
                    Mark all as read
                  </button>
                }
                <button type="button"
                        (click)="notificationsOpen.set(false)"
                        class="p-2 text-gray-500 hover:text-gray-900 rounded-full hover:bg-gray-100"
                        aria-label="Close">
                  <span class="material-symbols-outlined text-[20px]">close</span>
                </button>
              </div>
            </div>

            <div class="flex-1 overflow-y-auto bg-gray-50/60">
              @if (!notifications().length) {
                <div class="flex flex-col items-center justify-center h-full text-gray-400 px-6">
                  <span class="material-symbols-outlined text-4xl mb-3 text-gray-300">notifications_off</span>
                  <p class="text-sm font-medium text-gray-500">No notifications</p>
                </div>
              } @else {
                @for (n of notifications(); track n.id) {
                  <button type="button"
                          (click)="openNotification(n)"
                          class="w-full text-left px-5 py-3.5 border-b border-gray-100 hover:bg-white transition-colors flex gap-3"
                          [class.bg-emerald-50/70]="!n.is_read"
                          [class.bg-white]="n.is_read">
                    <span class="text-lg leading-none mt-0.5 shrink-0">{{ presentNotification(n).icon }}</span>
                    <div class="min-w-0 flex-1">
                      <div class="flex items-start justify-between gap-2">
                        <p class="text-sm font-bold text-gray-900">{{ presentNotification(n).title }}</p>
                        @if (!n.is_read) {
                          <span class="mt-1.5 w-2 h-2 rounded-full bg-emerald-500 shrink-0"></span>
                        }
                      </div>
                      <p class="text-[13px] text-gray-600 leading-snug mt-0.5">{{ presentNotification(n).message }}</p>
                      <p class="text-[11px] text-gray-400 mt-1.5">{{ relativeTime(n.created_at) }}</p>
                    </div>
                  </button>
                }
              }
            </div>

            <a routerLink="/notifications"
               (click)="notificationsOpen.set(false)"
               class="block px-5 py-3.5 text-center text-sm font-bold text-emerald-700 bg-white hover:bg-emerald-50 border-t border-gray-100 shrink-0">
              View All Notifications
            </a>
          </div>
        </div>
      }

      <!-- Backdrop for mobile sidebar -->
      <div *ngIf="sidebarOpen()" (click)="sidebarOpen.set(false)" 
           class="sidebar-backdrop no-print fixed inset-0 z-40 bg-gray-900/40 md:hidden backdrop-blur-sm transition-opacity">
      </div>
      
      <style>
        .custom-scrollbar::-webkit-scrollbar {
          display: none;
        }
        .custom-scrollbar {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
        @media (min-width: 768px) {
          aside.sidebar-collapsed .sidebar-label,
          aside.sidebar-collapsed .sidebar-section-title,
          aside.sidebar-collapsed .sidebar-brand-text,
          aside.sidebar-collapsed .sidebar-user-meta,
          aside.sidebar-collapsed .sidebar-signout-label,
          aside.sidebar-collapsed .sidebar-group-chevron,
          aside.sidebar-collapsed .sidebar-children {
            display: none;
          }
          aside.sidebar-collapsed .sidebar-logo,
          aside.sidebar-collapsed .sidebar-nav-item,
          aside.sidebar-collapsed .sidebar-signout {
            justify-content: center;
            padding-left: 0.5rem;
            padding-right: 0.5rem;
            gap: 0;
          }
          aside.sidebar-collapsed .sidebar-profile {
            justify-content: center;
            padding: 0.5rem;
          }
          aside.sidebar-collapsed nav {
            padding-left: 0.5rem;
            padding-right: 0.5rem;
          }
        }
      </style>
    </div>
  `
})
export class LayoutComponent implements OnInit, OnDestroy {
  readonly auth = inject(AuthService);
  readonly theme = inject(ThemeService);
  private readonly privacy = inject(CustomerPrivacyService);
  private readonly pageTitleService = inject(PageTitleService);
  private readonly router = inject(Router);
  private readonly designerDashboard = inject(DesignerDashboardService);
  readonly adminNotificationService = inject(AdminNotificationService);
  private routerSub?: Subscription;

  currentDate = new Date();
  notificationsOpen = signal(false);

  adminNotificationCount = this.adminNotificationService.unreadCount;
  adminNotifications = this.adminNotificationService.notifications;

  notificationCount = computed(() => {
    if (!this.isAdminUser()) return 0;
    const unreadFromList = this.adminNotifications().filter((n) => !n.is_read).length;
    return Math.max(this.adminNotificationCount(), unreadFromList);
  });
  notifications = computed(() => this.isAdminUser() ? this.adminNotifications() : []);

  isJobCardDetailView(): boolean {
    return this.router.url.match(/\/job-cards\/\d+(?:\/edit)?$/) !== null;
  }

  isProfileView(): boolean {
    return this.router.url.startsWith('/profile');
  }

  isDashboardView(): boolean {
    const url = this.router.url;
    return url === '/' || url === '/dashboard';
  }

  isDesignerDashboardView(): boolean {
    return (this.router.url === '/dashboard' || this.router.url === '/') && isDesignerRole(this.auth);
  }

  isDesignerUser(): boolean {
    return isDesignerRole(this.auth);
  }

  isAdminUser(): boolean {
    return isAdminRole(this.auth.currentUser());
  }

  searchTitle(result: GlobalSearchResult): string {
    if (result.type === 'Customer') {
      return this.privacy.label(result.title);
    }
    return result.title;
  }

  searchSubtitle(result: GlobalSearchResult): string {
    if (!this.privacy.hideCustomerNames()) {
      return result.subtitle;
    }
    if (result.type === 'Inquiry') {
      return this.privacy.label(result.subtitle);
    }
    if (result.type === 'JobCard') {
      const separator = ' - ';
      const index = result.subtitle.indexOf(separator);
      if (index === -1) {
        return result.subtitle;
      }
      return `${this.privacy.label(result.subtitle.slice(0, index))}${result.subtitle.slice(index)}`;
    }
    return result.subtitle;
  }

  getGreeting(): string {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  }

  sidebarOpen = signal<boolean>(false);
  sidebarCollapsed = signal<boolean>(false);
  expandedGroups = signal<Set<string>>(new Set());
  private readonly sidebarCollapsedKey = 'hl.sidebarCollapsed';

  // Global Search
  globalSearchQuery = '';
  isSearchDropdownOpen = false;
  isSearchLoading = false;
  globalSearchResults: GlobalSearchResult[] = [];
  private searchSubject = new Subject<string>();
  private globalSearchService = inject(GlobalSearchService);
  private readonly features = inject(FeatureService);

  menuSections = computed(() => {
    this.auth.permissions();
    this.auth.currentUser();
    this.features.flags();
    this.features.ready();
    return this.buildMenuSections();
  });

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent) {
    const target = event.target as HTMLElement;
    if (!target.closest('.relative.w-full.max-w-sm')) {
      this.isSearchDropdownOpen = false;
    }
  }

  ngOnInit() {
    this.privacy.load().subscribe();
    this.auth.refreshStoredProfile();
    this.restoreSidebarCollapsed();
    this.autoExpandActiveGroup(this.router.url);
    this.routerSub = this.router.events
      .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .subscribe(event => {
        this.autoExpandActiveGroup(event.urlAfterRedirects);
        this.closeMobileSidebar();
        this.notificationsOpen.set(false);
        this.isSearchDropdownOpen = false;
      });

    this.searchSubject.pipe(
      debounceTime(300),
      distinctUntilChanged()
    ).subscribe(query => {
      if (query.trim().length < 2) {
        this.globalSearchResults = [];
        this.isSearchLoading = false;
        return;
      }
      this.isSearchLoading = true;
      this.globalSearchService.search(query).subscribe({
        next: (res) => {
          this.globalSearchResults = res.results || [];
          this.isSearchLoading = false;
        },
        error: () => {
          this.globalSearchResults = [];
          this.isSearchLoading = false;
        }
      });
    });

    if (isDesignerRole(this.auth)) {
      this.designerDashboard.load();
    }
    if (this.isAdminUser()) {
      this.adminNotificationService.startPolling();
    }
  }

  onGlobalSearchChange(query: string) {
    this.searchSubject.next(query);
    this.isSearchDropdownOpen = query.trim().length >= 2;
  }

  onSearchFocus() {
    if (this.globalSearchQuery.trim().length >= 2) {
      this.isSearchDropdownOpen = true;
    }
  }

  onSearchResultClick(result: GlobalSearchResult) {
    this.router.navigateByUrl(result.route);
    this.isSearchDropdownOpen = false;
    // We intentionally do NOT clear this.globalSearchQuery to keep the search box active as requested by the user.
  }

  toggleNotifications(): void {
    const opening = !this.notificationsOpen();
    this.notificationsOpen.set(opening);
    if (opening && this.isAdminUser()) {
      this.adminNotificationService.markAllAsRead();
    }
  }

  presentNotification(notification: AdminNotification) {
    return presentAlertNotification(notification, (value) => this.privacy.label(value));
  }

  relativeTime(value?: string | null): string {
    return relativeTimeLabel(value);
  }

  openNotification(notification: AdminNotification): void {
    this.notificationsOpen.set(false);

    if (!notification.is_read) {
      this.adminNotificationService.markAsRead(notification.id);
    }

    if (notification.link_type === 'job_card' && notification.link_id) {
      this.router.navigate(['/job-cards', notification.link_id]);
      return;
    }
    if (notification.link_type === 'customer' && notification.link_id) {
      this.router.navigate(['/customers', notification.link_id]);
      return;
    }
    if (notification.link_type === 'sheet_stock') {
      this.router.navigate(['/sheet-inventory']);
      return;
    }
  }

  getPageTitle(): string {
    const url = this.router.url;
    if (url.startsWith('/inquiries') && isDesignerRole(this.auth)) {
      return '';
    }

    const customTitle = this.pageTitleService.title();
    if (customTitle) {
      return customTitle;
    }
    if (url.startsWith('/profile')) {
      return 'My Profile';
    }
    if (url.startsWith('/notifications')) {
      return 'Notifications';
    }

    for (const section of this.menuSections()) {
      for (const item of section.items) {
        if (item.path && url.startsWith(item.path)) return item.label;
        if (item.children) {
          for (const child of item.children) {
            if (child.path && url.startsWith(child.path)) return child.label;
          }
        }
      }
    }
    return 'LaserERP';
  }

  brandTitle(): string {
    if (this.features.isSupervisor()) {
      return 'LaserERP';
    }
    return this.auth.currentUser()?.organization_name || 'LaserERP';
  }

  brandSubtitle(): string {
    return this.features.isSupervisor() ? 'Platform Supervisor' : 'Enterprise';
  }

  brandLogo(): string {
    return this.features.isSupervisor()
      ? '/assets/images/laser-erp-logo.png'
      : '/assets/images/logo.png';
  }

  ngOnDestroy() {
    this.routerSub?.unsubscribe();
    this.adminNotificationService.stopPolling();
  }

  private procurementGroup(): MenuItem | null {
    const children: MenuItem[] = [
      {
        label: 'Purchase Orders',
        path: '/purchase-orders',
        icon: '📄',
        iconClass: '',
        exact: false,
        permission: 'purchase_orders.view',
        featureKey: 'PURCHASE_ORDERS',
      },
      {
        label: 'Unit Master',
        path: '/units',
        icon: '📏',
        iconClass: '',
        exact: false,
        permission: 'units.view',
      },
      {
        label: 'Vendor Master',
        path: '/vendors',
        icon: '🏭',
        iconClass: '',
        exact: false,
        permission: 'vendors.view',
        featureKey: 'VENDORS',
      },
      {
        label: 'Item Master',
        path: '/items',
        icon: '📦',
        iconClass: '',
        exact: false,
        permission: 'items.view',
      },
      {
        label: 'Vendor Item Prices',
        path: '/vendor-item-prices',
        icon: '💰',
        iconClass: '',
        exact: false,
        permission: 'vendor_item_prices.view',
      },
    ].filter(item => this.canShowMenuItem(item));

    if (!children.length) {
      return null;
    }

    return {
      label: 'Purchase Orders',
      icon: '🛒',
      iconClass: '',
      children,
    };
  }

  private isDispatchOnlyMenuUser(): boolean {
    if (isAdminRole(this.auth.currentUser())) {
      return false;
    }

    if (isDispatchSupervisorRole(this.auth.currentUser())) {
      return true;
    }

    const hasDispatch = this.auth.hasPermission('production.dispatch.view')
      || this.auth.hasPermission('production.dispatch.manage')
      || this.auth.hasPermission('production.dispatch.assign');
    if (!hasDispatch) {
      return false;
    }

    const workflowPermissions = [
      'production.pending.view',
      'production.pending.manage',
      'production.cutting.view',
      'production.cutting.manage',
      'production.bending.view',
      'production.bending.manage',
      'production.cutting_qc.view',
      'production.cutting_qc.manage',
      'production.bending_qc.view',
      'production.bending_qc.manage',
      'production.charges.view',
      'production.charges.manage',
      'production.invoicing.view',
      'production.invoicing.manage',
    ];

    return !workflowPermissions.some((code) => this.auth.hasPermission(code));
  }

  private dispatchQueueLabel(item: { label: string; assignLabel?: string; dispatchTab?: string }): string {
    if (item.dispatchTab !== 'ready_for_dispatch' || !item.assignLabel) {
      return item.label;
    }
    const isDispatchUser = this.auth.hasPermission('production.dispatch.view')
      || this.auth.hasPermission('production.dispatch.manage');
    return isDispatchUser ? item.label : item.assignLabel;
  }

  private mapWorkflowMenuItems(
    items: Array<{ label: string; assignLabel?: string; path: string; icon: string; permission: string | string[]; dispatchTab?: string }>
  ): MenuItem[] {
    return items
      .map((item) => ({
        label: this.dispatchQueueLabel(item),
        path: item.path,
        icon: item.icon,
        iconClass: '',
        exact: false,
        permission: item.permission,
        featureKey: this.featureKeyForPath(item.path),
      }))
      .filter((item) => this.canShowMenuItem(item));
  }

  private dispatchWorkflowGroup(): MenuItem | null {
    const children = this.mapWorkflowMenuItems(DISPATCH_PRODUCTION_MENU);

    if (!children.length) {
      return null;
    }

    return {
      label: 'Dispatch',
      icon: '🚚',
      iconClass: '',
      children,
    };
  }

  private productionWorkflowGroup(): MenuItem | null {
    if (this.isDispatchOnlyMenuUser()) {
      return this.dispatchWorkflowGroup();
    }

    const children: MenuItem[] = [
      { label: 'Cutting Operator', icon: '', iconClass: '', isHeader: true }
    ];

    for (const stage of PRODUCTION_STAGES.filter(s => !['completed', 'cutting', 'cutting-qc', 'bending', 'bending-qc', 'dispatch', 'invoicing', 'charges'].includes(s.key))) {
      const menuItem = {
        label: stage.title,
        path: stage.routePath,
        icon: stage.icon,
        iconClass: '',
        exact: false,
        permission: stage.viewPermission,
      };

      if (this.canShowMenuItem(menuItem)) {
        children.push(menuItem);
      }

      if (stage.key === 'pending') {
        children.push(
          ...CUTTING_PRODUCTION_MENU.map(item => ({
            label: item.label,
            path: item.path,
            icon: item.icon,
            iconClass: '',
            exact: false,
            permission: item.permission,
          })).filter(item => this.canShowMenuItem(item))
        );
        children.push(
          ...CUTTING_QC_PRODUCTION_MENU.map(item => ({
            label: item.label,
            path: item.path,
            icon: item.icon,
            iconClass: '',
            exact: false,
            permission: item.permission,
          })).filter(item => this.canShowMenuItem(item))
        );
      }
    }

    children.push(
      ...CHARGES_PRODUCTION_MENU.map(item => ({
        label: item.label,
        path: item.path,
        icon: item.icon,
        iconClass: '',
        exact: false,
        permission: item.permission,
      })).filter(item => this.canShowMenuItem(item))
    );

    children.push(
      ...INVOICING_PRODUCTION_MENU.map(item => ({
        label: item.label,
        path: item.path,
        icon: item.icon,
        iconClass: '',
        exact: false,
        permission: item.permission,
      })).filter(item => this.canShowMenuItem(item))
    );

    const bendingStage = PRODUCTION_STAGES.find(s => s.key === 'bending');
    if (bendingStage) {
      children.push({ label: 'Bending Operator', icon: '', iconClass: '', isHeader: true });
      const bendingPendingItem = {
        label: 'Pending Jobs',
        path: '/production/bending/pending',
        icon: bendingStage.icon,
        iconClass: '',
        exact: false,
        permission: bendingStage.viewPermission,
      };
      if (this.canShowMenuItem(bendingPendingItem)) {
        children.push(bendingPendingItem);
      }
      children.push(
        ...BENDING_PRODUCTION_MENU.map(item => ({
          label: item.label,
          path: item.path,
          icon: item.icon,
          iconClass: '',
          exact: false,
          permission: item.permission,
        })).filter(item => this.canShowMenuItem(item))
      );
    }

    const bendingQcStage = PRODUCTION_STAGES.find(s => s.key === 'bending-qc');
    if (bendingQcStage) {
      children.push(
        ...BENDING_QC_PRODUCTION_MENU.map(item => ({
          label: item.label,
          path: item.path,
          icon: item.icon,
          iconClass: '',
          exact: false,
          permission: item.permission,
        })).filter(item => this.canShowMenuItem(item))
      );
    }

    children.push(
      ...DISPATCH_PRODUCTION_MENU.map(item => ({
        label: this.dispatchQueueLabel(item),
        path: item.path,
        icon: item.icon,
        iconClass: '',
        exact: false,
        permission: item.permission,
      })).filter(item => this.canShowMenuItem(item))
    );

    const visibleChildren = this.withoutEmptyHeaders(children);
    if (!visibleChildren.some((item) => !item.isHeader)) {
      return null;
    }

    return {
      label: 'Production Workflow',
      icon: '📁',
      iconClass: '',
      children: visibleChildren,
    };
  }

  private buildMenuSections(): MenuSection[] {
    const flatItems: MenuItem[] = [
      { label: 'Dashboard', path: '/dashboard', icon: '📊', iconClass: '', exact: true },
      { label: 'Inquiries', path: '/inquiries', icon: '📩', iconClass: '', exact: false, permission: 'inquiries.view' },
      { label: 'Quotations', path: '/quotations', icon: '📄', iconClass: '', exact: false, permission: 'quotation.view' },
      { label: 'Customers', path: '/customers', icon: '👥', iconClass: '', exact: false, permission: 'customers.view' },
      { label: 'Job Cards', path: '/job-cards', icon: '📋', iconClass: '', exact: false, permission: JOB_CARD_REGISTER_PERMISSION },
      { label: 'Machines', path: '/machines', icon: '⚙️', iconClass: '', exact: false, permission: 'machines.view' },
      { label: 'Material Master', path: '/materials', icon: '🧱', iconClass: '', exact: false, permission: 'materials.view' },
      { label: 'Sheet Inventory', path: '/sheet-inventory', icon: '📦', iconClass: '', exact: false, permission: 'sheet_inventory.view' },
      { label: 'Customer Inventory', path: '/customer-inventory', icon: '🗃️', iconClass: '', exact: false, permission: 'customer_inventory.view' },
      { label: 'Profit Analysis', path: '/profit-analysis', icon: '💰', iconClass: '', exact: false, permission: 'production.view' },
      { label: 'User Management', path: '/users', icon: '👤', iconClass: '', exact: false, permission: 'users.view' },
      { label: 'Role Management', path: '/roles', icon: '🛡️', iconClass: '', exact: false, permission: 'roles.view' },
      { label: 'Permission Management', path: '/permissions', icon: '🔐', iconClass: '', exact: false, permission: 'permissions.view' },
      { label: 'Email Settings', path: '/email-settings', icon: '✉️', iconClass: '', exact: false, permission: 'email.settings.manage' },
      { label: 'Email History', path: '/email-history', icon: '📨', iconClass: '', exact: false, permission: 'email.history.view' },
    ];

    const mainItems: MenuItem[] = [];
    const prodItems: MenuItem[] = [];
    const adminItems: MenuItem[] = [];

    for (const item of flatItems) {
      if (['Dashboard', 'Inquiries', 'Quotations', 'Customers'].includes(item.label)) {
        if (this.canShowMenuItem(item)) mainItems.push(item);
      } else if (['Job Cards', 'Machines', 'Material Master', 'Sheet Inventory', 'Customer Inventory'].includes(item.label)) {
        if (this.canShowMenuItem(item)) prodItems.push(item);
      } else {
        if (this.canShowMenuItem(item)) adminItems.push(item);
      }
    }
    
    // Add production workflow group under PRODUCTION section
    const productionGroup = this.productionWorkflowGroup();
    if (productionGroup) {
      prodItems.push(productionGroup);
    }
    
    // Add procurement group under PRODUCTION section
    const procurementGroup = this.procurementGroup();
    if (procurementGroup) {
      prodItems.push(procurementGroup);
    }

    const sections: MenuSection[] = [];
    if (mainItems.length > 0) sections.push({ title: 'Main', items: mainItems });
    if (prodItems.length > 0) sections.push({ title: 'Production', items: prodItems });
    if (this.features.isSupervisor()) {
      adminItems.unshift(
        {
          label: 'Businesses',
          path: '/supervisor/businesses',
          icon: '🏢',
          iconClass: '',
          exact: true,
        },
        {
          label: 'Feature Control',
          path: '/supervisor/features',
          icon: '🛠️',
          iconClass: '',
          exact: true,
        },
      );
    }

    if (adminItems.length > 0) sections.push({ title: 'Administration', items: adminItems });

    return sections;
  }

  private featureKeyForPath(path: string): string | undefined {
    if (path.startsWith('/inquiries')) return 'INQUIRY';
    if (path.startsWith('/quotations')) return 'QUOTATION';
    if (path.startsWith('/job-cards')) return 'JOB_CARD';
    if (path.startsWith('/sheet-inventory')) return 'SHEET_INVENTORY';
    if (path.startsWith('/customer-inventory')) return 'CUSTOMER_INVENTORY';
    if (path.startsWith('/purchase-orders')) return 'PURCHASE_ORDERS';
    if (path.startsWith('/vendors')) return 'VENDORS';
    if (path.startsWith('/email-')) return 'EMAIL_NOTIFICATIONS';
    if (path.startsWith('/production/cutting-qc') || path.includes('/cutting-qc') || path.includes('cutting-quality')) return 'CUTTING_QC';
    if (path.startsWith('/production/bending-qc') || path.includes('/bending-qc') || path.includes('bending-quality')) return 'BENDING_QC';
    if (path.startsWith('/production/bending')) return 'BENDING_WORKFLOW';
    if (path.startsWith('/production/cutting') || path.startsWith('/production/pending')) return 'CUTTING_WORKFLOW';
    if (path.startsWith('/production/charges')) return 'CHARGES_WORKFLOW';
    if (path.startsWith('/production/invoicing')) return 'INVOICING_WORKFLOW';
    if (path.startsWith('/production/dispatch')) return 'DISPATCH_WORKFLOW';
    return undefined;
  }

  private withoutEmptyHeaders(items: MenuItem[]): MenuItem[] {
    return items.filter((item, index) => {
      if (!item.isHeader) return true;
      for (let next = index + 1; next < items.length; next += 1) {
        if (items[next].isHeader) return false;
        return true;
      }
      return false;
    });
  }

  private canShowMenuItem(item: MenuItem): boolean {
    const featureKey = item.featureKey || (item.path ? this.featureKeyForPath(item.path) : undefined);
    if (featureKey && !this.features.isEnabled(featureKey)) {
      return false;
    }

    if (!item.permission) {
      return this.auth.permissions().length > 0 || this.features.isSupervisor();
    }

    const codes = Array.isArray(item.permission) ? item.permission : [item.permission];
    return codes.some(code => this.auth.hasPermission(code));
  }

  toggleGroup(label: string) {
    if (this.sidebarCollapsed() && this.isDesktop()) {
      this.setSidebarCollapsed(false);
      const opened = new Set(this.expandedGroups());
      opened.add(label);
      this.expandedGroups.set(opened);
      return;
    }

    const next = new Set(this.expandedGroups());
    if (next.has(label)) {
      next.delete(label);
    } else {
      next.add(label);
    }
    this.expandedGroups.set(next);
  }

  isGroupExpanded(label: string): boolean {
    return this.expandedGroups().has(label);
  }

  isGroupActive(item: MenuItem): boolean {
    return item.children?.some(child => child.path && this.router.url.startsWith(child.path)) ?? false;
  }

  private autoExpandActiveGroup(url: string) {
    for (const section of this.menuSections()) {
      for (const item of section.items) {
        const isProductionRoute = url.startsWith('/production');
        if ((item.label === 'Production Workflow' || item.label === 'Dispatch') && isProductionRoute) {
          const next = new Set(this.expandedGroups());
          next.add(item.label);
          this.expandedGroups.set(next);
          return;
        }

        if (item.children?.some(child => child.path && url.startsWith(child.path))) {
          const next = new Set(this.expandedGroups());
          next.add(item.label);
          this.expandedGroups.set(next);
          return;
        }
      }
    }
  }

  closeMobileSidebar() {
    this.sidebarOpen.set(false);
  }

  isDesktop(): boolean {
    return typeof window !== 'undefined' && window.innerWidth >= 768;
  }

  sidebarToggleIcon(): string {
    if (!this.isDesktop()) return 'menu';
    return this.sidebarCollapsed() ? 'panel-left-open' : 'panel-left-close';
  }

  sidebarToggleTitle(): string {
    if (!this.isDesktop()) {
      return this.sidebarOpen() ? 'Close menu' : 'Open menu';
    }
    return this.sidebarCollapsed() ? 'Expand menu' : 'Collapse menu';
  }

  toggleSidebar() {
    if (this.isDesktop()) {
      this.toggleDesktopSidebar();
      return;
    }
    this.sidebarOpen.update((open) => !open);
  }

  toggleDesktopSidebar() {
    this.setSidebarCollapsed(!this.sidebarCollapsed());
  }

  private restoreSidebarCollapsed() {
    try {
      this.sidebarCollapsed.set(localStorage.getItem(this.sidebarCollapsedKey) === '1');
    } catch {
      this.sidebarCollapsed.set(false);
    }
  }

  private setSidebarCollapsed(collapsed: boolean) {
    this.sidebarCollapsed.set(collapsed);
    try {
      localStorage.setItem(this.sidebarCollapsedKey, collapsed ? '1' : '0');
    } catch {
      // ignore storage errors
    }
  }

  logout() {
    this.auth.logout().subscribe({
      next: () => this.router.navigate(['/login']),
      error: () => this.router.navigate(['/login']),
    });
  }

  goToProfile(): void {
    this.router.navigate(['/profile']);
    this.closeMobileSidebar();
  }
}
