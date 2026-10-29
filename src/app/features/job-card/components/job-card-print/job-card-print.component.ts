import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { JobCardDetail, machineDisplayName } from '../../models/job-card.model';
import { CustomerNamePipe } from '../../../../core/pipes/customer-name.pipe';

@Component({
  selector: 'app-job-card-print',
  standalone: true,
  imports: [CommonModule, CustomerNamePipe],
  templateUrl: './job-card-print.component.html',
  styleUrl: './job-card-print.component.scss',
})
export class JobCardPrintComponent {
  @Input({ required: true }) jobCard!: JobCardDetail;
  @Input() resolvedMachineName?: string;

  getProcessQty(particular: string, field: 'required_qty' | 'actual_qty' = 'required_qty'): number | string {
    const process = this.jobCard.processes?.find((p) => p.particular === particular);
    if (!process) return field === 'actual_qty' ? '' : 0;
    if (particular === 'Job Qty' && field === 'required_qty') {
      const base = Number(process.required_qty) || 0;
      const cycles = Math.max(1, Number(this.jobCard.cutting_repetition_cycles) || 1);
      if (cycles > 1 && base > 0) {
        return `${base * cycles} (${base} × ${cycles} cycles)`;
      }
      return base;
    }
    return process[field] ?? (field === 'actual_qty' ? '' : 0);
  }

  repetitionCycles(): number {
    return Math.max(1, Number(this.jobCard.cutting_repetition_cycles) || 1);
  }

  getProcessRemark(particular: string): string {
    return this.jobCard.processes?.find((p) => p.particular === particular)?.remark || '—';
  }

  displayDate(value?: string | null): string {
    if (!value) return '';
    const raw = String(value).trim();
    const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    if (iso) {
      return `${iso[3]} ${months[Number(iso[2]) - 1]} ${iso[1]}`;
    }
    const parsed = new Date(raw);
    if (Number.isNaN(parsed.getTime())) return raw;
    return `${String(parsed.getDate()).padStart(2, '0')} ${months[parsed.getMonth()]} ${parsed.getFullYear()}`;
  }

  yesNo(value: boolean | null | undefined): string {
    return value ? 'Yes' : 'No';
  }

  withMaterialDisplay(): string {
    // with_material = true means customer provided material → display as 'No' (company NOT providing)
    // with_material = false means company provides material → display as 'Yes'
    return this.jobCard.with_material ? 'No' : 'Yes';
  }


  thicknessDisplay(): string {
    const n = Number(this.jobCard.thickness_mm);
    if (!Number.isFinite(n)) return '—';
    return `${n.toFixed(2)} mm`;
  }

  machineDisplay(): string {
    if (this.resolvedMachineName) {
      return this.resolvedMachineName;
    }
    const label = machineDisplayName(this.jobCard);
    return label === 'Unassigned' ? '—' : label;
  }

  drawingCheckedName(): string {
    return this.personName(
      this.jobCard.programmerUser,
      this.jobCard.programmer_name,
    );
  }

  inspectedByName(): string {
    return this.personName(
      this.jobCard.qualityCheckInspector || this.jobCard.bendingQualityCheckInspector,
    );
  }

  approvedByName(): string {
    return this.personName(this.jobCard.assignedByUser);
  }

  private personName(
    user?: { full_name?: string; username?: string } | null,
    fallback?: string | null,
  ): string {
    return user?.full_name || user?.username || this.trimmed(fallback);
  }

  private trimmed(value?: string | null): string {
    return String(value || '').trim();
  }

  customerChallanDisplay(): string {
    return this.trimmed(this.jobCard.customer_challan_no) || this.trimmed(this.jobCard.challan_number);
  }

  billDisplay(): string {
    const customerChallan = this.customerChallanDisplay();
    const invoice = this.trimmed(this.jobCard.invoice_number);
    const bill = this.trimmed(this.jobCard.bill_number);
    const ourBill = this.trimmed(this.jobCard.our_bill_challan);
    const challan = this.trimmed(this.jobCard.challan_number);

    const parts: string[] = [];
    const pushUnique = (value: string) => {
      if (value && value !== customerChallan && !parts.includes(value)) {
        parts.push(value);
      }
    };

    pushUnique(invoice);
    pushUnique(bill);
    pushUnique(ourBill);
    pushUnique(challan);

    if (parts.length) return parts.join(' / ');
    return ourBill || challan || 'N/A';
  }

  billDateDisplay(): string {
    return this.displayDate(this.jobCard.bill_date || this.jobCard.billing_date || this.jobCard.invoice_date) || 'N/A';
  }
}
