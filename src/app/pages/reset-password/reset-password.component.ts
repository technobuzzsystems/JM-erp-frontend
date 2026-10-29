import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { NotificationService } from '../../core/services/notification.service';

@Component({
  selector: 'app-reset-password',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="min-h-screen w-full flex items-center justify-center bg-[#FAFAFA] font-sans text-gray-500 relative overflow-hidden font-[Inter]">
      <!-- Animated Background Elements -->
      <div class="absolute inset-0 bg-[#FAFAFA]"></div>
      <div class="absolute top-[-10%] right-[-10%] w-[60%] h-[60%] rounded-full bg-gradient-to-br from-[#10B981]/10 via-[#34D399]/5 to-transparent blur-[100px] pointer-events-none animate-blob"></div>
      <div class="absolute bottom-[-10%] left-[-10%] w-[50%] h-[50%] rounded-full bg-gradient-to-tr from-[#059669]/10 via-[#10B981]/5 to-transparent blur-[100px] pointer-events-none animate-blob animation-delay-2000"></div>
      <div class="absolute top-[20%] left-[20%] w-[40%] h-[40%] rounded-full bg-gradient-to-r from-emerald-200/10 to-teal-200/10 blur-[100px] pointer-events-none animate-blob animation-delay-4000"></div>
      
      <!-- Subtle manufacturing background pattern (grid) -->
      <div class="absolute inset-0 opacity-[0.03] pointer-events-none" style="background-image: linear-gradient(#10B981 1px, transparent 1px), linear-gradient(90deg, #10B981 1px, transparent 1px); background-size: 40px 40px;"></div>

      <!-- Main Container -->
      <div class="w-full max-w-[460px] mx-4 relative z-20">
        
        <!-- Card -->
        <div class="bg-white/95 backdrop-blur-2xl rounded-[24px] shadow-[0_20px_60px_-15px_rgba(16,185,129,0.15)] border border-white/60 p-8 sm:p-12 animate-fade-in-up">
          
          <!-- Top Branding -->
          <div class="flex flex-col items-center mb-8">
            <div class="relative w-16 h-16 rounded-2xl bg-gradient-to-br from-[#10B981] to-[#059669] flex items-center justify-center text-white shadow-[0_12px_30px_rgba(16,185,129,0.3)] mb-6 animate-float border border-white/20 z-10">
              <svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"></path></svg>
              <!-- Subtle glow behind logo -->
              <div class="absolute inset-0 rounded-2xl bg-[#10B981] blur-md -z-10 opacity-50"></div>
            </div>
            
            <h1 class="text-3xl font-bold bg-gradient-to-r from-gray-900 to-gray-700 bg-clip-text text-transparent tracking-tight text-center">Reset Password</h1>
            <p class="text-[11px] font-bold text-[#10B981] uppercase tracking-[0.25em] mt-2 text-center">Hindustan Laser ERP</p>
            <p class="text-sm text-gray-500 mt-3 text-center font-medium">Create a strong new password for your account</p>
          </div>

          <!-- Invalid/Missing Token State -->
          @if (!token) {
            <div class="text-center py-6 space-y-4">
              <div class="w-12 h-12 bg-amber-50 rounded-full flex items-center justify-center mx-auto text-amber-500 border border-amber-200">
                <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path></svg>
              </div>
              <p class="text-gray-700 font-medium">Invalid or missing password reset link.</p>
              <p class="text-xs text-gray-400">Please request a new reset link from the login page.</p>
              <a routerLink="/login" class="inline-flex items-center gap-2 text-sm font-semibold text-[#10B981] hover:text-[#059669] transition-colors mt-2">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 19l-7-7m0 0l7-7m-7 7h18"></path></svg>
                Return to Sign In
              </a>
            </div>
          } @else if (resetSuccess()) {
            <!-- Success State -->
            <div class="text-center py-6 space-y-4 animate-fade-in">
              <div class="w-12 h-12 bg-emerald-50 rounded-full flex items-center justify-center mx-auto text-[#10B981] border border-emerald-200">
                <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path></svg>
              </div>
              <h3 class="text-lg font-bold text-gray-900">Password Changed!</h3>
              <p class="text-sm text-gray-600">Your password has been successfully updated. You can now sign in with your new credentials.</p>
              <a routerLink="/login" class="inline-flex items-center justify-center w-full h-[50px] rounded-[12px] bg-gradient-to-r from-[#10B981] to-[#059669] text-white font-semibold text-base shadow-[0_8px_24px_rgba(16,185,129,0.3)] hover:-translate-y-0.5 transition-all mt-4">
                Sign In Now
              </a>
            </div>
          } @else {
            <!-- Reset Form -->
            <form (ngSubmit)="onSubmit()" class="space-y-6">
              
              <!-- New Password Field -->
              <div class="relative group">
                <div class="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-gray-400 group-focus-within:text-[#10B981] transition-colors z-10">
                  <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"></path></svg>
                </div>
                <input [type]="showPassword() ? 'text' : 'password'"
                       [(ngModel)]="newPassword"
                       name="newPassword"
                       required
                       minlength="6"
                       placeholder=" "
                       class="block w-full h-[56px] pl-12 pr-12 rounded-[12px] border border-gray-200 bg-white text-gray-900 focus:outline-none focus:border-[#10B981] focus:ring-4 focus:ring-[#10B981]/15 hover:border-gray-300 hover:bg-gray-50/50 transition-all peer relative z-0 text-base shadow-sm">
                <label class="absolute left-11 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none transition-all peer-focus:-translate-y-[38px] peer-focus:text-xs peer-focus:text-[#10B981] peer-focus:font-semibold peer-[:not(:placeholder-shown)]:-translate-y-[38px] peer-[:not(:placeholder-shown)]:text-xs peer-[:not(:placeholder-shown)]:font-semibold px-1.5 bg-white z-10 rounded-sm">
                  New Password
                </label>
                <button type="button"
                        class="absolute inset-y-0 right-0 pr-4 flex items-center text-gray-400 hover:text-[#10B981] transition-colors z-10"
                        (click)="togglePasswordVisibility()"
                        tabindex="-1">
                   @if (showPassword()) {
                      <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"></path></svg>
                   } @else {
                      <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21"></path></svg>
                   }
                </button>
              </div>

              <!-- Confirm Password Field -->
              <div class="relative group">
                <div class="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-gray-400 group-focus-within:text-[#10B981] transition-colors z-10">
                  <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"></path></svg>
                </div>
                <input [type]="showConfirmPassword() ? 'text' : 'password'"
                       [(ngModel)]="confirmPassword"
                       name="confirmPassword"
                       required
                       minlength="6"
                       placeholder=" "
                       class="block w-full h-[56px] pl-12 pr-12 rounded-[12px] border border-gray-200 bg-white text-gray-900 focus:outline-none focus:border-[#10B981] focus:ring-4 focus:ring-[#10B981]/15 hover:border-gray-300 hover:bg-gray-50/50 transition-all peer relative z-0 text-base shadow-sm">
                <label class="absolute left-11 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none transition-all peer-focus:-translate-y-[38px] peer-focus:text-xs peer-focus:text-[#10B981] peer-focus:font-semibold peer-[:not(:placeholder-shown)]:-translate-y-[38px] peer-[:not(:placeholder-shown)]:text-xs peer-[:not(:placeholder-shown)]:font-semibold px-1.5 bg-white z-10 rounded-sm">
                  Confirm New Password
                </label>
                <button type="button"
                        class="absolute inset-y-0 right-0 pr-4 flex items-center text-gray-400 hover:text-[#10B981] transition-colors z-10"
                        (click)="toggleConfirmPasswordVisibility()"
                        tabindex="-1">
                   @if (showConfirmPassword()) {
                      <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"></path></svg>
                   } @else {
                      <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21"></path></svg>
                   }
                </button>
              </div>

              <!-- Submit Button -->
              <button type="submit"
                      [disabled]="loading()"
                      class="w-full h-[56px] rounded-[12px] bg-gradient-to-r from-[#10B981] to-[#059669] text-white font-semibold text-lg flex items-center justify-center gap-2 hover:shadow-[0_8px_24px_rgba(16,185,129,0.3)] hover:-translate-y-0.5 active:translate-y-0 transition-all duration-300 disabled:opacity-70 disabled:cursor-not-allowed mt-2 group relative overflow-hidden">
                <div class="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300 ease-out"></div>
                <span *ngIf="loading()" class="w-5 h-5 rounded-full border-2 border-white/30 border-t-white animate-spin relative z-10"></span>
                <span *ngIf="!loading()" class="relative z-10">Update Password</span>
                <svg *ngIf="!loading()" class="w-5 h-5 group-hover:translate-x-1 transition-transform relative z-10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M14 5l7 7m0 0l-7 7m7-7H3"></path></svg>
              </button>

              <div class="text-center pt-2">
                <a routerLink="/login" class="text-sm font-semibold text-gray-500 hover:text-gray-900 transition-colors inline-flex items-center gap-1.5">
                  <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 19l-7-7m0 0l7-7m-7 7h18"></path></svg>
                  Back to Sign In
                </a>
              </div>
            </form>
          }
        </div>

        <!-- Footer Information -->
        <div class="mt-8 flex flex-col items-center justify-center gap-2.5 text-xs text-gray-400 animate-fade-in font-medium">
          <div class="flex items-center gap-1.5">
            <svg class="w-4 h-4 text-[#10B981]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"></path></svg>
            Powered by Technobuzz Systems
          </div>
          <div>&copy; 2026 Technobuzz Systems. All rights reserved.</div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    input:-webkit-autofill,
    input:-webkit-autofill:hover, 
    input:-webkit-autofill:focus, 
    input:-webkit-autofill:active {
        -webkit-box-shadow: 0 0 0 50px white inset !important;
        -webkit-text-fill-color: #111827 !important;
        transition: background-color 5000s ease-in-out 0s;
    }

    @keyframes fade-in {
      from { opacity: 0; transform: translateY(10px); }
      to { opacity: 1; transform: translateY(0); }
    }
    .animate-fade-in {
      animation: fade-in 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards;
    }
    
    @keyframes fade-in-up {
      from { opacity: 0; transform: translateY(30px); }
      to { opacity: 1; transform: translateY(0); }
    }
    .animate-fade-in-up {
      opacity: 0;
      animation: fade-in-up 0.8s cubic-bezier(0.16, 1, 0.3, 1) forwards;
    }

    @keyframes float {
      0%, 100% { transform: translateY(0px); }
      50% { transform: translateY(-10px); }
    }
    .animate-float {
      animation: float 6s ease-in-out infinite;
    }

    @keyframes blob {
      0% { transform: translate(0px, 0px) scale(1); }
      33% { transform: translate(30px, -50px) scale(1.1); }
      66% { transform: translate(-20px, 20px) scale(0.9); }
      100% { transform: translate(0px, 0px) scale(1); }
    }
    .animate-blob {
      animation: blob 15s infinite alternate ease-in-out;
    }
    .animation-delay-2000 {
      animation-delay: 2s;
    }
    .animation-delay-4000 {
      animation-delay: 4s;
    }
  `]
})
export class ResetPasswordComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(ApiService);
  private readonly notification = inject(NotificationService);

  token = '';
  newPassword = '';
  confirmPassword = '';
  showPassword = signal(false);
  showConfirmPassword = signal(false);
  loading = signal(false);
  resetSuccess = signal(false);

  ngOnInit(): void {
    this.route.queryParams.subscribe(params => {
      this.token = params['token'] || '';
    });
  }

  togglePasswordVisibility(): void {
    this.showPassword.update(v => !v);
  }

  toggleConfirmPasswordVisibility(): void {
    this.showConfirmPassword.update(v => !v);
  }

  onSubmit(): void {
    if (!this.token) {
      this.notification.error('Invalid or missing password reset token.');
      return;
    }

    if (!this.newPassword || this.newPassword.length < 6) {
      this.notification.error('Password must be at least 6 characters long.');
      return;
    }

    if (this.newPassword !== this.confirmPassword) {
      this.notification.error('Passwords do not match.');
      return;
    }

    this.loading.set(true);
    this.api.post<any>('auth/reset-password', {
      token: this.token,
      newPassword: this.newPassword
    }).subscribe({
      next: (res: any) => {
        this.loading.set(false);
        this.resetSuccess.set(true);
        this.notification.success(res?.message || 'Password has been reset successfully.');
      },
      error: (err: any) => {
        this.loading.set(false);
        this.notification.error(err?.error?.error || 'Password reset link is invalid or has expired.');
      }
    });
  }
}
