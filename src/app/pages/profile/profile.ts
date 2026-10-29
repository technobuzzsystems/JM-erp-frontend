import { Component, OnInit, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService, UserProfile } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import { LucideUser, LucideLock, LucideEye, LucideEyeOff } from '@lucide/angular';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule, FormsModule, LucideUser, LucideLock, LucideEye, LucideEyeOff],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="max-w-5xl mx-auto space-y-6 pb-12">
      <!-- Top header / Back button -->
      <div class="flex items-center justify-between mb-4 mt-2">
        <button type="button" (click)="goBack()"
                class="text-sm font-medium text-gray-500 hover:text-gray-900 flex items-center gap-1.5 transition-colors">
          ← Back
        </button>
      </div>

      @if (loading()) {
        <div class="py-16 text-center text-gray-500 text-sm font-medium">Loading profile...</div>
      } @else if (profile()) {
        
        <!-- Profile Hero Card -->
        <div class="bg-white rounded-[12px] border border-gray-200 shadow-sm p-6">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            
            <div class="flex items-center gap-5">
              <div class="w-16 h-16 rounded-2xl bg-primary-50 text-primary-600 flex items-center justify-center font-bold text-2xl border border-primary-100/50 shadow-sm shrink-0">
                {{ profile()?.username?.[0]?.toUpperCase() }}
              </div>
              <div>
                <h2 class="text-[22px] font-extrabold tracking-tight text-gray-900 leading-none mb-1">
                  {{ profile()?.full_name || profile()?.username }}
                </h2>
                <p class="text-[11px] font-bold tracking-widest text-primary-600 uppercase leading-none mb-3">
                  {{ profile()?.role }}
                </p>
                <div class="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs font-medium text-gray-500">
                  <span class="text-gray-600">{{ profile()?.email }}</span>
                  
                  <span class="w-1 h-1 rounded-full bg-gray-300"></span>
                  
                  <span class="flex items-center gap-1.5">
                    <span class="w-2 h-2 rounded-full" 
                          [class.bg-primary-500]="profile()?.status === 'Active'" 
                          [class.bg-gray-400]="profile()?.status !== 'Active'"></span>
                    <span [class.text-primary-700]="profile()?.status === 'Active'">
                      {{ profile()?.status || 'Active' }}
                    </span>
                  </span>
                  
                  <span class="w-1 h-1 rounded-full bg-gray-300"></span>
                  
                  <span>Member since {{ formatDate(profile()?.created_at) }}</span>
                </div>
              </div>
            </div>

            <div class="shrink-0">
              @if (!editMode()) {
                <button type="button" (click)="startEdit()"
                        class="px-4 py-2 rounded-xl text-sm font-semibold border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 hover:text-gray-900 transition-all flex items-center gap-2 shadow-sm w-full sm:w-auto justify-center">
                  ✎ Edit Profile
                </button>
              }
            </div>

          </div>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          
          <!-- Account Information Card -->
          <section class="bg-white rounded-[12px] border border-gray-200 shadow-sm p-6">
            <div class="flex items-center gap-2 mb-6">
              <svg lucideUser class="w-4 h-4 text-gray-400"></svg>
              <h3 class="font-bold text-xs text-gray-500 uppercase tracking-wider">Account Information</h3>
            </div>

            @if (!editMode()) {
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-y-6 gap-x-4">
                <div>
                  <span class="text-[11px] font-semibold text-gray-400 uppercase tracking-wider block mb-1">User Code</span>
                  <span class="text-sm font-semibold font-mono text-primary-600">{{ profile()?.user_code }}</span>
                </div>
                <div>
                  <span class="text-[11px] font-semibold text-gray-400 uppercase tracking-wider block mb-1">Username</span>
                  <span class="text-sm font-semibold text-gray-900">{{ profile()?.username }}</span>
                </div>
                <div>
                  <span class="text-[11px] font-semibold text-gray-400 uppercase tracking-wider block mb-1">Full Name</span>
                  <span class="text-sm font-semibold text-gray-900">{{ profile()?.full_name || profile()?.username }}</span>
                </div>
                <div>
                  <span class="text-[11px] font-semibold text-gray-400 uppercase tracking-wider block mb-1">Email</span>
                  <span class="text-sm font-medium text-gray-700">{{ profile()?.email }}</span>
                </div>
                <div>
                  <span class="text-[11px] font-semibold text-gray-400 uppercase tracking-wider block mb-1">Role</span>
                  <span class="text-sm font-medium text-gray-700 uppercase">{{ profile()?.role }}</span>
                </div>
                <div>
                  <span class="text-[11px] font-semibold text-gray-400 uppercase tracking-wider block mb-1">Status</span>
                  <span class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-bold"
                        [class.bg-primary-50]="profile()?.status === 'Active'"
                        [class.text-primary-700]="profile()?.status === 'Active'"
                        [class.bg-gray-50]="profile()?.status !== 'Active'"
                        [class.text-gray-600]="profile()?.status !== 'Active'">
                    {{ profile()?.status || 'Active' }}
                  </span>
                </div>
                <div>
                  <span class="text-[11px] font-semibold text-gray-400 uppercase tracking-wider block mb-1">Member Since</span>
                  <span class="text-sm font-medium text-gray-700">{{ formatDate(profile()?.created_at) }}</span>
                </div>
              </div>
            } @else {
              <form (ngSubmit)="saveProfile()" class="space-y-4">
                <div class="grid grid-cols-1 gap-4">
                  <div>
                    <label class="block text-[11px] font-semibold text-gray-400 uppercase tracking-wider mb-1.5">Full Name <span class="text-rose-500">*</span></label>
                    <input type="text" [(ngModel)]="editFullName" name="fullName" required
                           class="w-full px-3 py-2 rounded-lg bg-white border border-gray-200 text-sm outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500 transition-all" />
                  </div>
                  <div>
                    <label class="block text-[11px] font-semibold text-gray-400 uppercase tracking-wider mb-1.5">Email <span class="text-rose-500">*</span></label>
                    <input type="email" [(ngModel)]="editEmail" name="email" required
                           class="w-full px-3 py-2 rounded-lg bg-white border border-gray-200 text-sm outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500 transition-all" />
                  </div>
                </div>
                <div class="rounded-lg bg-gray-50 border border-gray-200 p-3 text-xs text-gray-500">
                  Username and role can only be changed by an administrator.
                </div>
                <div class="flex gap-3 pt-2">
                  <button type="button" (click)="cancelEdit()"
                          class="flex-1 py-2.5 rounded-xl border border-gray-200 hover:bg-gray-50 text-sm font-semibold text-gray-600 transition-colors">
                    Cancel
                  </button>
                  <button type="submit" [disabled]="savingProfile()"
                          class="flex-1 py-2.5 rounded-xl bg-primary-600 hover:bg-primary-500 text-white text-sm font-semibold disabled:opacity-50 transition-colors shadow-sm">
                    Save Changes
                  </button>
                </div>
              </form>
            }
          </section>

          <!-- Account Security Card -->
          <section class="bg-white rounded-[12px] border border-gray-200 shadow-sm p-6">
            <div class="flex items-center gap-2 mb-6">
              <svg lucideLock class="w-4 h-4 text-gray-400"></svg>
              <h3 class="font-bold text-xs text-gray-500 uppercase tracking-wider">Account Security</h3>
            </div>

            <form (ngSubmit)="changePassword()" class="space-y-4">
              <div>
                <label class="block text-[11px] font-semibold text-gray-400 uppercase tracking-wider mb-1.5">Change Password</label>
                <p class="text-xs text-gray-500 mb-3">Enter your current password first, then choose a new password.</p>
              </div>

              <div>
                <label class="block text-xs font-medium text-gray-600 mb-1.5">Current Password <span class="text-rose-500">*</span></label>
                <div class="relative">
                  <input [type]="showOldPassword() ? 'text' : 'password'" [(ngModel)]="oldPassword" name="oldPassword" required autocomplete="current-password"
                         class="w-full pl-3 pr-10 py-2 rounded-lg bg-white border border-gray-200 text-sm outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500 transition-all font-mono" />
                  <button type="button" (click)="showOldPassword.set(!showOldPassword())"
                          class="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors">
                    <svg lucideEye *ngIf="!showOldPassword()" class="w-4 h-4"></svg>
                    <svg lucideEyeOff *ngIf="showOldPassword()" class="w-4 h-4"></svg>
                  </button>
                </div>
              </div>

              <div>
                <label class="block text-xs font-medium text-gray-600 mb-1.5">New Password <span class="text-rose-500">*</span></label>
                <div class="relative">
                  <input [type]="showNewPassword() ? 'text' : 'password'" [(ngModel)]="newPassword" name="newPassword" required autocomplete="new-password"
                         class="w-full pl-3 pr-10 py-2 rounded-lg bg-white border border-gray-200 text-sm outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500 transition-all font-mono" />
                  <button type="button" (click)="showNewPassword.set(!showNewPassword())"
                          class="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors">
                    <svg lucideEye *ngIf="!showNewPassword()" class="w-4 h-4"></svg>
                    <svg lucideEyeOff *ngIf="showNewPassword()" class="w-4 h-4"></svg>
                  </button>
                </div>
                <p class="text-[11px] text-gray-400 mt-1.5">Use at least 6 characters.</p>
              </div>

              <div>
                <label class="block text-xs font-medium text-gray-600 mb-1.5">Confirm New Password <span class="text-rose-500">*</span></label>
                <div class="relative">
                  <input [type]="showConfirmPassword() ? 'text' : 'password'" [(ngModel)]="confirmPassword" name="confirmPassword" required autocomplete="new-password"
                         class="w-full pl-3 pr-10 py-2 rounded-lg bg-white border border-gray-200 text-sm outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500 transition-all font-mono" />
                  <button type="button" (click)="showConfirmPassword.set(!showConfirmPassword())"
                          class="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors">
                    <svg lucideEye *ngIf="!showConfirmPassword()" class="w-4 h-4"></svg>
                    <svg lucideEyeOff *ngIf="showConfirmPassword()" class="w-4 h-4"></svg>
                  </button>
                </div>
              </div>

              <div class="pt-3">
                <button type="submit" [disabled]="changingPassword()"
                        class="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-primary-600 hover:bg-primary-500 text-white text-sm font-semibold disabled:opacity-50 transition-colors shadow-sm">
                  Update Password
                </button>
              </div>
            </form>
          </section>

        </div>
      }
    </div>
  `,
})
export class ProfileComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly notification = inject(NotificationService);

  profile = signal<UserProfile | null>(null);
  loading = signal(true);
  editMode = signal(false);
  savingProfile = signal(false);
  changingPassword = signal(false);

  showOldPassword = signal(false);
  showNewPassword = signal(false);
  showConfirmPassword = signal(false);

  editFullName = '';
  editEmail = '';
  oldPassword = '';
  newPassword = '';
  confirmPassword = '';

  ngOnInit(): void {
    this.loadProfile();
  }

  goBack(): void {
    this.router.navigate(['/dashboard']);
  }

  startEdit(): void {
    const p = this.profile();
    if (!p) return;
    this.editFullName = p.full_name || p.username;
    this.editEmail = p.email;
    this.editMode.set(true);
  }

  cancelEdit(): void {
    this.editMode.set(false);
  }

  saveProfile(): void {
    if (!this.editFullName.trim() || !this.editEmail.trim()) {
      this.notification.error('Full name and email are required.');
      return;
    }

    this.savingProfile.set(true);
    this.auth.updateProfile({
      full_name: this.editFullName.trim(),
      email: this.editEmail.trim(),
    }).subscribe({
      next: (res) => {
        this.profile.set(res.user);
        this.editMode.set(false);
        this.savingProfile.set(false);
        this.notification.success('Profile updated successfully.');
      },
      error: (err) => {
        this.savingProfile.set(false);
        this.notification.error(err?.error?.error || 'Failed to update profile.');
      },
    });
  }

  changePassword(): void {
    if (!this.oldPassword || !this.newPassword || !this.confirmPassword) {
      this.notification.error('Please fill in all password fields.');
      return;
    }
    if (this.newPassword.length < 6) {
      this.notification.error('New password must be at least 6 characters.');
      return;
    }
    if (this.newPassword !== this.confirmPassword) {
      this.notification.error('New password and confirmation do not match.');
      return;
    }

    this.changingPassword.set(true);
    this.auth.changePassword({
      oldPassword: this.oldPassword,
      newPassword: this.newPassword,
    }).subscribe({
      next: () => {
        this.changingPassword.set(false);
        this.oldPassword = '';
        this.newPassword = '';
        this.confirmPassword = '';
        
        // Reset password visibility toggles on successful password change
        this.showOldPassword.set(false);
        this.showNewPassword.set(false);
        this.showConfirmPassword.set(false);

        this.notification.success('Password changed successfully.');
      },
      error: (err) => {
        this.changingPassword.set(false);
        this.notification.error(err?.error?.error || 'Failed to change password.');
      },
    });
  }

  formatDate(value?: string): string {
    if (!value) return 'N/A';
    return new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  private loadProfile(): void {
    this.loading.set(true);
    this.auth.getProfile().subscribe({
      next: (profile) => {
        this.profile.set(profile);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.notification.error('Failed to load profile.');
      },
    });
  }
}
