import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { AdminAccessService } from '../../../core/admin/admin-access.service';
import { AuditLogEntry } from '../../../core/admin/admin.models';
import { apiErrorMessage } from '../../../core/http/api-error';

const PAGE_SIZE = 50;

/** Action codes written by the API (AuditActions). */
export const AUDIT_ACTIONS: readonly { code: string; label: string }[] = [
  { code: 'user.status', label: 'Account status changed' },
  { code: 'user.roles', label: 'Roles changed' },
  { code: 'user.email-verified', label: 'Email verified by an administrator' },
  { code: 'user.reset-link', label: 'Reset link issued' },
  { code: 'user.bootstrap', label: 'Super administrator bootstrap' },
  { code: 'role.create', label: 'Role created' },
  { code: 'role.update', label: 'Role changed' },
  { code: 'role.delete', label: 'Role deleted' },
  { code: 'user.invitation', label: 'Administrator invited' },
  { code: 'setting.update', label: 'Setting changed' },
  { code: 'category.change', label: 'Category changed' },
  { code: 'amenity.change', label: 'Amenity changed' },
  { code: 'listing.moderation', label: 'Listing reviewed' },
  { code: 'license.review', label: 'Agent license reviewed' },
  { code: 'report.review', label: 'Report closed' },
  { code: 'pricing.change', label: 'Price or promotion changed' },
  { code: 'advertisement.change', label: 'Advertisement changed' },
];

export function auditActionLabel(code: string): string {
  return AUDIT_ACTIONS.find((a) => a.code === code)?.label ?? code;
}

/** Read-only audit trail of administrative actions (AUDIT_VIEW), newest first. */
@Component({
  selector: 'app-admin-audit-log',
  imports: [DatePipe, ReactiveFormsModule],
  templateUrl: './admin-audit-log.html',
  styleUrl: './admin-audit-log.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminAuditLog implements OnInit {
  private readonly admin = inject(AdminAccessService);

  readonly actions = AUDIT_ACTIONS;
  readonly actionLabel = auditActionLabel;
  readonly entries = signal<AuditLogEntry[]>([]);
  readonly page = signal(1);
  readonly totalCount = signal(0);
  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.totalCount() / PAGE_SIZE)));
  readonly loading = signal(false);
  readonly error = signal('');

  readonly filters = new FormGroup({
    action: new FormControl('', { nonNullable: true }),
    entityType: new FormControl('', { nonNullable: true }),
  });

  ngOnInit(): void {
    void this.load(1);
  }

  async load(page: number): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      const result = await firstValueFrom(this.admin.auditLog(page, PAGE_SIZE, this.filters.getRawValue()));
      this.entries.set(result.items);
      this.totalCount.set(result.totalCount);
      this.page.set(result.page);
    } catch (error: unknown) {
      this.error.set(apiErrorMessage(error, 'Unable to load the audit log.', { 403: 'You do not have access to the audit log.' }));
    } finally {
      this.loading.set(false);
    }
  }
}
