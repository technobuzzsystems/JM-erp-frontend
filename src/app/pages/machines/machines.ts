import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import { extractListItems } from '../../core/utils/api-response.helper';
import { CustomerNamePipe } from '../../core/pipes/customer-name.pipe';

export interface AssignedJobSummary {
  id: number;
  job_number: string;
  status: string;
  customer_name: string;
  material: string;
  priority: string;
  created_at?: string;
}

export interface MachineItem {
  id: number;
  machine_code?: string;
  name: string;
  type: string;
  capacity?: string;
  running_hours: number;
  status: 'Active' | 'Under Maintenance' | 'Idle' | string;
  active_jobs_count?: number;
  in_progress_count?: number;
  pending_count?: number;
  running_job_number?: string;
  assigned_jobs?: AssignedJobSummary[];
}

@Component({
  selector: 'app-machines',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, CustomerNamePipe],
  template: `
    <div class="space-y-6 max-w-7xl mx-auto">
      
      <!-- Top Header -->
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 class="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">Industrial Machine Assets</h2>
          <p class="text-xs sm:text-sm text-slate-500 mt-1">Track shopfloor machine status, running logs, active queue, and assigned jobs.</p>
        </div>
        <button *ngIf="canCreate()"
                (click)="showCreateModal.set(true)" 
                class="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 font-semibold text-xs text-white shadow-sm hover:shadow transition-all flex items-center justify-center gap-2 cursor-pointer">
          <span class="material-symbols-outlined text-[18px]">add</span>
          <span>Register Machine</span>
        </button>
      </div>

      <!-- Machines Grid -->
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        @for (m of machines(); track m.id) {
          <div class="p-5 rounded-2xl bg-white border border-slate-200/80 shadow-xs hover:shadow-md transition-all flex flex-col justify-between space-y-4">
            <div>
              <div class="flex justify-between items-start mb-3 gap-2">
                <div>
                  <h3 class="font-bold text-base text-slate-900">{{ m.name }}</h3>
                  <span *ngIf="m.machine_code" class="text-[11px] text-slate-400 font-medium">{{ m.machine_code }}</span>
                </div>
                <div class="flex items-center gap-1.5 shrink-0">
                  <button *ngIf="(m.active_jobs_count || 0) > 0"
                          (click)="viewAssignedJobs(m)"
                          type="button"
                          title="Click to view assigned jobs"
                          class="px-2.5 py-1 text-[10px] font-bold rounded-lg bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100 hover:border-blue-300 transition-colors flex items-center gap-1 cursor-pointer">
                    <span class="material-symbols-outlined text-[13px]">tune</span>
                    <span>{{ m.active_jobs_count }} Jobs</span>
                  </button>
                  <span class="px-2.5 py-1 text-[10px] font-bold uppercase rounded-lg border shrink-0"
                        [ngClass]="{
                          'bg-emerald-50 text-emerald-700 border-emerald-200': m.status === 'Active',
                          'bg-amber-50 text-amber-700 border-amber-200': m.status === 'Under Maintenance',
                          'bg-slate-100 text-slate-600 border-slate-200': m.status === 'Idle'
                        }">
                    {{ m.status }}
                  </span>
                </div>
              </div>
              
              <div class="space-y-2.5 text-xs text-slate-600 bg-slate-50/60 p-3.5 rounded-xl border border-slate-100">
                <div class="flex justify-between items-center">
                  <span class="text-slate-400">Machine Type:</span>
                  <span class="font-semibold text-slate-800">{{ m.type }}</span>
                </div>
                <div class="flex justify-between items-center">
                  <span class="text-slate-400">Capacity Rating:</span>
                  <span class="font-semibold text-slate-800">{{ m.capacity || 'N/A' }}</span>
                </div>
                
                <!-- Assigned Load (Interactive) -->
                <div class="flex justify-between items-center pt-1 border-t border-slate-200/60">
                  <span class="text-slate-500 font-medium">Assigned Load:</span>
                  @if ((m.active_jobs_count || 0) > 0) {
                    <button type="button"
                            (click)="viewAssignedJobs(m)"
                            class="inline-flex items-center gap-1 font-bold text-blue-700 hover:text-blue-900 hover:underline cursor-pointer group">
                      <span>{{ m.active_jobs_count }} {{ m.active_jobs_count === 1 ? 'Job' : 'Jobs' }}</span>
                      <span class="text-[10px] text-slate-400 font-normal">
                        ({{ m.in_progress_count || 0 }} in-progress, {{ m.pending_count || 0 }} queued)
                      </span>
                      <span class="material-symbols-outlined text-[14px] text-blue-600 group-hover:translate-x-0.5 transition-transform">open_in_new</span>
                    </button>
                  } @else {
                    <span class="font-semibold text-slate-400">0 Jobs (Idle)</span>
                  }
                </div>

                <div class="flex justify-between items-center">
                  <span class="text-slate-400">Accumulated Log:</span>
                  <span class="font-semibold text-slate-800">{{ m.running_hours }} hours</span>
                </div>
              </div>
            </div>

            <div class="pt-3 border-t border-slate-100 flex items-center gap-2">
              <button (click)="toggleStatus(m)" 
                      class="flex-1 py-2 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors cursor-pointer">
                Toggle Maintenance
              </button>

              <button *ngIf="(m.active_jobs_count || 0) > 0"
                      (click)="viewAssignedJobs(m)"
                      title="View Assigned Job Numbers"
                      class="py-2 px-3 rounded-xl border border-blue-200 bg-blue-50/60 hover:bg-blue-100 text-xs font-bold text-blue-700 transition-colors flex items-center justify-center gap-1.5 cursor-pointer">
                <span class="material-symbols-outlined text-[16px]">receipt_long</span>
                <span>View Jobs</span>
              </button>
              
              <button *ngIf="canDelete()"
                      (click)="confirmDelete(m)"
                      title="Delete Machine"
                      class="p-2 rounded-xl border border-rose-200 bg-rose-50/50 hover:bg-rose-100/80 text-rose-600 hover:text-rose-700 transition-colors flex items-center justify-center cursor-pointer">
                <span class="material-symbols-outlined text-[18px]">delete</span>
              </button>
            </div>
          </div>
        } @empty {
          <div class="col-span-full py-12 text-center bg-white border border-slate-200/80 rounded-2xl p-8">
            <div class="w-12 h-12 rounded-full bg-slate-100 text-slate-400 mx-auto flex items-center justify-center mb-3">
              <span class="material-symbols-outlined text-2xl">precision_manufacturing</span>
            </div>
            <h4 class="text-sm font-bold text-slate-800">No Machines Registered</h4>
            <p class="text-xs text-slate-500 mt-1 max-w-sm mx-auto">Get started by registering your laser cutting or bending machines.</p>
          </div>
        }
      </div>

      <!-- Assigned Jobs Modal -->
      <div *ngIf="selectedMachineForJobs()" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-fade-in">
        <div class="w-full max-w-3xl max-h-[85vh] rounded-2xl bg-white border border-slate-200 shadow-2xl flex flex-col overflow-hidden">
          
          <!-- Modal Header -->
          <div class="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/80">
            <div class="flex items-center gap-3">
              <div class="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center border border-blue-200">
                <span class="material-symbols-outlined text-[22px]">
                  {{ selectedMachineForJobs()?.type === 'Laser' ? 'precision_manufacturing' : 'hardware' }}
                </span>
              </div>
              <div>
                <div class="flex items-center gap-2">
                  <h3 class="font-bold text-base text-slate-900">{{ selectedMachineForJobs()?.name }}</h3>
                  <span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-100 text-blue-800 border border-blue-200">
                    {{ selectedMachineForJobs()?.assigned_jobs?.length || selectedMachineForJobs()?.active_jobs_count || 0 }} Active Jobs
                  </span>
                </div>
                <p class="text-xs text-slate-500 mt-0.5">
                  {{ selectedMachineForJobs()?.machine_code || 'ID: ' + selectedMachineForJobs()?.id }} • 
                  {{ selectedMachineForJobs()?.capacity || 'Standard Capacity' }} • 
                  {{ selectedMachineForJobs()?.type }}
                </p>
              </div>
            </div>

            <button type="button" 
                    (click)="selectedMachineForJobs.set(null)" 
                    class="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 rounded-xl transition-colors cursor-pointer">
              <span class="material-symbols-outlined text-[20px]">close</span>
            </button>
          </div>

          <!-- Modal Content: Jobs Table -->
          <div class="p-6 overflow-y-auto flex-1 space-y-4">
            @if (selectedMachineForJobs()?.assigned_jobs && (selectedMachineForJobs()?.assigned_jobs?.length || 0) > 0) {
              <div class="rounded-xl border border-slate-200/80 overflow-hidden shadow-2xs">
                <table class="w-full text-left text-xs">
                  <thead class="bg-slate-50/90 text-slate-500 font-semibold border-b border-slate-200/80">
                    <tr>
                      <th class="py-3 px-4">Job Number</th>
                      <th class="py-3 px-4">Customer</th>
                      <th class="py-3 px-4">Material / Spec</th>
                      <th class="py-3 px-4">Current Status</th>
                      <th class="py-3 px-4">Priority</th>
                      <th class="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-slate-100 text-slate-700">
                    @for (job of selectedMachineForJobs()?.assigned_jobs; track job.id) {
                      <tr class="hover:bg-blue-50/40 transition-colors">
                        <td class="py-3 px-4 font-bold">
                          <button type="button"
                                  (click)="openJobCard(job.id)"
                                  class="text-blue-700 hover:text-blue-900 hover:underline flex items-center gap-1.5 cursor-pointer">
                            <span class="material-symbols-outlined text-[15px] text-blue-600">receipt_long</span>
                            <span>{{ job.job_number }}</span>
                          </button>
                        </td>
                        <td class="py-3 px-4 font-medium text-slate-800">
                          {{ job.customer_name | customerName }}
                        </td>
                        <td class="py-3 px-4 text-slate-600">
                          {{ job.material }}
                        </td>
                        <td class="py-3 px-4">
                          <span class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border"
                                [ngClass]="{
                                  'bg-emerald-50 text-emerald-700 border-emerald-200': job.status === 'Cutting' || job.status === 'Bending',
                                  'bg-amber-50 text-amber-700 border-amber-200': job.status === 'Pending',
                                  'bg-blue-50 text-blue-700 border-blue-200': job.status === 'In Progress'
                                }">
                            <span class="w-1.5 h-1.5 rounded-full mr-1"
                                  [ngClass]="{
                                    'bg-emerald-500 animate-pulse': job.status === 'Cutting' || job.status === 'Bending',
                                    'bg-amber-400': job.status === 'Pending',
                                    'bg-blue-500': job.status === 'In Progress'
                                  }"></span>
                            {{ job.status }}
                          </span>
                        </td>
                        <td class="py-3 px-4">
                          <span class="text-[11px] font-medium"
                                [ngClass]="{
                                  'text-rose-600 font-bold': job.priority === 'Urgent',
                                  'text-amber-600 font-semibold': job.priority === 'High',
                                  'text-slate-500': job.priority === 'Normal' || !job.priority
                                }">
                            {{ job.priority || 'Normal' }}
                          </span>
                        </td>
                        <td class="py-3 px-4 text-right">
                          <button type="button"
                                  (click)="openJobCard(job.id)"
                                  class="px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 hover:border-blue-300 rounded-lg text-slate-700 hover:text-blue-700 font-semibold text-[11px] inline-flex items-center gap-1 shadow-2xs transition-all cursor-pointer">
                            <span>Open</span>
                            <span class="material-symbols-outlined text-[13px]">arrow_forward</span>
                          </button>
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            } @else {
              <div class="py-12 text-center bg-slate-50 rounded-xl border border-slate-200/60 p-6">
                <div class="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 mx-auto flex items-center justify-center mb-2">
                  <span class="material-symbols-outlined text-2xl">check_circle</span>
                </div>
                <h4 class="text-sm font-bold text-slate-800">Machine is Idle</h4>
                <p class="text-xs text-slate-500 mt-1">No active or queued cutting/bending jobs currently assigned to this machine asset.</p>
              </div>
            }
          </div>

          <!-- Modal Footer -->
          <div class="px-6 py-3.5 bg-slate-50/80 border-t border-slate-100 flex items-center justify-between">
            <span class="text-xs text-slate-500">
              Showing {{ selectedMachineForJobs()?.assigned_jobs?.length || 0 }} assigned job records
            </span>
            <div class="flex items-center gap-2.5">
              <button type="button" 
                      (click)="selectedMachineForJobs.set(null)"
                      class="px-4 py-2 border border-slate-200 bg-white hover:bg-slate-100 rounded-xl text-xs font-semibold text-slate-700 transition-colors cursor-pointer">
                Close
              </button>
              <button type="button"
                      (click)="goToJobCards()"
                      class="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-xs transition-all flex items-center gap-1.5 cursor-pointer">
                <span>View Job Cards Register</span>
                <span class="material-symbols-outlined text-[15px]">east</span>
              </button>
            </div>
          </div>

        </div>
      </div>

      <!-- Create Machine Modal -->
      <div *ngIf="showCreateModal()" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-fade-in">
        <div class="w-full max-w-md p-6 rounded-2xl bg-white border border-slate-200 shadow-xl space-y-4">
          <div class="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 class="font-bold text-base text-slate-900">Register Machine</h3>
            <button type="button" (click)="showCreateModal.set(false)" class="text-slate-400 hover:text-slate-600 cursor-pointer">
              <span class="material-symbols-outlined text-[20px]">close</span>
            </button>
          </div>
          
          <form (ngSubmit)="onCreateMachine()" class="space-y-4 text-xs">
            <div>
              <label class="block text-slate-600 font-medium mb-1">Machine Name *</label>
              <input type="text" [(ngModel)]="newName" name="newName" required placeholder="e.g. Laser Cutter 1"
                     class="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none text-slate-800 transition-all">
            </div>

            <div>
              <label class="block text-slate-600 font-medium mb-1">Machine Type *</label>
              <select [(ngModel)]="newType" name="newType" required 
                      class="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none text-slate-800 transition-all cursor-pointer">
                <option value="Laser">Laser Cutter</option>
                <option value="Waterjet">Waterjet Cutter</option>
                <option value="Bending">Bending Press Brake</option>
              </select>
            </div>

            <div>
              <label class="block text-slate-600 font-medium mb-1">Capacity Rating (e.g. 3kW, 100 Ton)</label>
              <input type="text" [(ngModel)]="newCapacity" name="newCapacity" placeholder="e.g. 3kW / 6kW"
                     class="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none text-slate-800 transition-all">
            </div>

            <div>
              <label class="block text-slate-600 font-medium mb-1">Initial Running Hours (Optional)</label>
              <input type="number" step="0.1" min="0" [(ngModel)]="newHours" name="newHours" placeholder="0"
                     class="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none text-slate-800 transition-all">
            </div>

            <div class="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
              <button type="button" (click)="showCreateModal.set(false)" 
                      class="px-4 py-2 border border-slate-200 rounded-xl hover:bg-slate-50 font-semibold text-slate-600 cursor-pointer">
                Cancel
              </button>
              <button type="submit" 
                      [disabled]="isSubmitting()"
                      class="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 rounded-xl font-bold text-white shadow-sm cursor-pointer">
                {{ isSubmitting() ? 'Saving...' : 'Save Machine' }}
              </button>
            </div>
          </form>
        </div>
      </div>

      <!-- Delete Confirmation Modal -->
      <div *ngIf="machineToDelete()" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-fade-in">
        <div class="w-full max-w-sm p-6 rounded-2xl bg-white border border-slate-200 shadow-xl space-y-4">
          <div class="w-12 h-12 rounded-full bg-rose-50 border border-rose-100 text-rose-600 flex items-center justify-center mx-auto">
            <span class="material-symbols-outlined text-2xl">delete_forever</span>
          </div>

          <div class="text-center space-y-1">
            <h3 class="font-bold text-base text-slate-900">Delete Machine Asset?</h3>
            <p class="text-xs text-slate-500 leading-relaxed">
              Are you sure you want to delete <strong class="text-slate-800">{{ machineToDelete()?.name }}</strong>? This action cannot be undone.
            </p>
          </div>

          <div class="flex justify-center gap-3 pt-2">
            <button type="button" 
                    (click)="machineToDelete.set(null)"
                    [disabled]="isDeleting()"
                    class="flex-1 px-4 py-2.5 border border-slate-200 rounded-xl hover:bg-slate-50 font-semibold text-xs text-slate-600 cursor-pointer">
              Cancel
            </button>
            <button type="button" 
                    (click)="onDeleteMachine()"
                    [disabled]="isDeleting()"
                    class="flex-1 px-4 py-2.5 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 rounded-xl font-bold text-xs text-white shadow-sm cursor-pointer">
              {{ isDeleting() ? 'Deleting...' : 'Delete' }}
            </button>
          </div>
        </div>
      </div>

    </div>
  `
})
export class MachinesComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly notification = inject(NotificationService);

  machines = signal<MachineItem[]>([]);
  showCreateModal = signal<boolean>(false);
  machineToDelete = signal<MachineItem | null>(null);
  selectedMachineForJobs = signal<MachineItem | null>(null);
  isSubmitting = signal<boolean>(false);
  isDeleting = signal<boolean>(false);

  // Form
  newName = '';
  newType = 'Laser';
  newCapacity = '';
  newHours: number | null = null;

  ngOnInit() {
    this.loadMachines();
  }

  isAdmin(): boolean {
    const user = this.auth.currentUser();
    return user?.role?.toLowerCase() === 'admin' || user?.role_code?.toLowerCase() === 'admin';
  }

  canCreate(): boolean {
    return this.auth.hasPermission('machines.create') || this.isAdmin();
  }

  canDelete(): boolean {
    return this.auth.hasPermission('machines.delete') || this.auth.hasPermission('machines.edit') || this.isAdmin();
  }

  loadMachines() {
    this.api.get<{ machines?: MachineItem[] } | MachineItem[]>('machines').subscribe({
      next: res => this.machines.set(extractListItems(res)),
      error: err => console.error(err)
    });
  }

  viewAssignedJobs(machine: MachineItem) {
    this.selectedMachineForJobs.set(machine);
  }

  openJobCard(jobId: number) {
    if (!jobId) return;
    this.selectedMachineForJobs.set(null);
    if (this.auth.hasPermission('jobcards.create')) {
      this.router.navigate(['/job-cards', jobId]);
      return;
    }
    this.router.navigate(['/production/job-cards', jobId, 'view']);
  }

  goToJobCards() {
    this.selectedMachineForJobs.set(null);
    this.router.navigate(['/job-cards']);
  }

  toggleStatus(machine: MachineItem) {
    const nextStatus = machine.status === 'Active' ? 'Under Maintenance' : 'Active';
    this.api.put<any>(`machines/${machine.id}`, { status: nextStatus }).subscribe({
      next: () => {
        this.notification.success(`Machine status updated to ${nextStatus}.`);
        this.loadMachines();
      },
      error: () => this.notification.error('Failed to change status.')
    });
  }

  confirmDelete(machine: MachineItem) {
    this.machineToDelete.set(machine);
  }

  onDeleteMachine() {
    const machine = this.machineToDelete();
    if (!machine) return;

    this.isDeleting.set(true);
    this.api.delete<any>(`machines/${machine.id}`).subscribe({
      next: () => {
        this.notification.success(`Machine "${machine.name}" deleted successfully.`);
        this.machineToDelete.set(null);
        this.isDeleting.set(false);
        this.loadMachines();
      },
      error: (err) => {
        this.isDeleting.set(false);
        this.notification.error(err?.error?.error || 'Failed to delete machine.');
      }
    });
  }

  onCreateMachine() {
    if (!this.newName.trim()) {
      this.notification.error('Machine name is required.');
      return;
    }

    this.isSubmitting.set(true);
    const parsedHours = (this.newHours !== null && this.newHours !== undefined && this.newHours !== ('' as any) && !isNaN(Number(this.newHours))) 
      ? Number(this.newHours) 
      : 0;

    const payload = {
      name: this.newName.trim(),
      type: this.newType,
      capacity: this.newCapacity.trim(),
      running_hours: parsedHours,
      status: 'Active'
    };

    this.api.post<any>('machines', payload).subscribe({
      next: () => {
        this.notification.success('Machine registered successfully!');
        this.isSubmitting.set(false);
        this.showCreateModal.set(false);
        this.loadMachines();
        this.newName = '';
        this.newCapacity = '';
        this.newHours = null;
      },
      error: (err) => {
        this.isSubmitting.set(false);
        this.notification.error(err?.error?.error || 'Failed to register machine.');
      }
    });
  }
}
