import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { apiErrorMessage } from '../../core/http/api-error';
import {
  AGENT_ROLE_LABELS,
  AgentRole,
  AgentRoles,
  MissingCodes,
  PROFILE_TYPE_LABELS,
  SellerProfileType,
  SellerProfileTypes,
  SellerStatus,
} from '../../core/listings/listings.models';
import { ListingsService } from '../../core/listings/listings.service';
import { philippineMobile } from '../../shared/validators/phone.validators';
import { AccountNav } from '../account/account-nav';
import { AgencyRegistration } from './agency-registration';

const text = (max: number, required = true) =>
  new FormControl('', { nonNullable: true, validators: required ? [Validators.required, Validators.maxLength(max), Validators.pattern(/\S/)] : [Validators.maxLength(max)] });

/**
 * Seller verification (REQUIREMENTS §6.1). At /sell ("Post a property") it is the gate: members who can already post
 * go straight to a new listing; the rest see only what is missing, complete it once, then continue. At
 * /account/seller-profile the same form edits the saved profile. The API enforces the gate on its own.
 */
@Component({
  selector: 'app-seller-profile',
  imports: [ReactiveFormsModule, RouterLink, AccountNav, AgencyRegistration],
  templateUrl: './seller-profile.html',
  styleUrl: './listings.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SellerProfilePage implements OnInit {
  private readonly listings = inject(ListingsService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  /** /sell: continue to a new listing once the gate passes. */
  readonly postFlow = inject(ActivatedRoute).snapshot.data['postFlow'] === true;

  readonly profileTypes = SellerProfileTypes;
  readonly profileTypeLabels = PROFILE_TYPE_LABELS;
  readonly agentRoles = AgentRoles;
  readonly agentRoleLabels = AGENT_ROLE_LABELS;
  readonly codes = MissingCodes;

  readonly status = signal<SellerStatus | null>(null);
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly uploading = signal(false);
  readonly error = signal('');
  readonly uploadError = signal('');
  readonly saved = signal('');
  readonly prcFile = signal<File | null>(null);

  readonly form = new FormGroup({
    legalName: text(150),
    displayName: text(80),
    mobileNumber: new FormControl('', { nonNullable: true, validators: [Validators.required, philippineMobile] }),
    profileType: new FormControl<SellerProfileType>('Owner', { nonNullable: true }),
    city: text(100),
    province: text(100),
    acceptSellerTerms: new FormControl(false, { nonNullable: true, validators: [Validators.requiredTrue] }),
    acceptPrivacy: new FormControl(false, { nonNullable: true, validators: [Validators.requiredTrue] }),
    agentRole: new FormControl<AgentRole>('LicensedBroker', { nonNullable: true }),
    licenseNumber: text(30, false),
    licenseExpiresOn: new FormControl('', { nonNullable: true }),
    supervisingBrokerName: text(150, false),
    supervisingBrokerLicenseNumber: text(30, false),
    agencyName: text(150, false),
  });

  readonly profileType = signal<SellerProfileType>('Owner');
  readonly agentRole = signal<AgentRole>('LicensedBroker');
  readonly isAgent = computed(() => this.profileType() === 'Agent');
  readonly isSalesperson = computed(() => this.isAgent() && this.agentRole() === 'AccreditedSalesperson');
  readonly needsEmail = computed(() => this.status()?.missing.some((m) => m.code === MissingCodes.emailVerification) ?? false);
  readonly needsPrcId = computed(() => this.status()?.missing.some((m) => m.code === MissingCodes.prcId) ?? false);
  readonly profileSaved = computed(() => this.status()?.profile != null);

  constructor() {
    this.form.controls.profileType.valueChanges.subscribe((v) => this.profileType.set(v));
    this.form.controls.agentRole.valueChanges.subscribe((v) => this.agentRole.set(v));
  }

  async ngOnInit(): Promise<void> {
    try {
      const status = await this.listings.sellerStatus();
      if (this.postFlow && status.canPost) {
        await this.router.navigate(['/account/listings/new'], { replaceUrl: true });
        return;
      }
      this.status.set(status);
      this.fill(status);
    } catch (error: unknown) {
      this.error.set(apiErrorMessage(error, 'Unable to load your seller profile.'));
    } finally {
      this.loading.set(false);
    }
  }

  async save(): Promise<void> {
    this.form.markAllAsTouched();
    this.saved.set('');
    this.error.set('');
    if (this.form.invalid || !this.agentFieldsValid()) {
      this.error.set('Check the highlighted fields.');
      return;
    }
    const v = this.form.getRawValue();
    const agent = v.profileType === 'Agent';
    const salesperson = agent && v.agentRole === 'AccreditedSalesperson';
    this.saving.set(true);
    try {
      const status = await this.listings.saveSellerProfile({
        legalName: v.legalName.trim(),
        displayName: v.displayName.trim(),
        mobileNumber: v.mobileNumber.trim(),
        profileType: v.profileType,
        city: v.city.trim(),
        province: v.province.trim(),
        acceptSellerTerms: v.acceptSellerTerms,
        acceptPrivacy: v.acceptPrivacy,
        agentRole: agent ? v.agentRole : null,
        licenseNumber: agent ? v.licenseNumber.trim() : null,
        licenseExpiresOn: agent ? v.licenseExpiresOn : null,
        supervisingBrokerName: salesperson ? v.supervisingBrokerName.trim() : null,
        supervisingBrokerLicenseNumber: salesperson ? v.supervisingBrokerLicenseNumber.trim() : null,
        agencyName: agent && v.agencyName.trim() ? v.agencyName.trim() : null,
      });
      this.status.set(status);
      if (this.postFlow && status.canPost) {
        await this.router.navigate(['/account/listings/new'], { replaceUrl: true });
        return;
      }
      this.saved.set(status.canPost ? 'Seller profile saved. You can post a property.' : 'Seller profile saved.');
    } catch (error: unknown) {
      this.error.set(apiErrorMessage(error, 'Unable to save your seller profile.'));
    } finally {
      this.saving.set(false);
    }
  }

  chooseFile(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.prcFile.set(input.files?.[0] ?? null);
    this.uploadError.set('');
  }

  async uploadPrcId(): Promise<void> {
    const file = this.prcFile();
    if (!file) {
      this.uploadError.set('Choose a photo of the front of your PRC ID.');
      return;
    }
    this.uploading.set(true);
    this.uploadError.set('');
    try {
      const status = await this.listings.uploadPrcId(file);
      this.status.set(status);
      this.prcFile.set(null);
      if (this.postFlow && status.canPost) {
        await this.router.navigate(['/account/listings/new'], { replaceUrl: true });
        return;
      }
      this.saved.set('PRC ID uploaded. Only EstateVero administrators can see it.');
    } catch (error: unknown) {
      this.uploadError.set(apiErrorMessage(error, 'Unable to upload the PRC ID.'));
    } finally {
      this.uploading.set(false);
    }
  }

  invalid(name: keyof SellerProfilePage['form']['controls']): boolean {
    const control = this.form.controls[name];
    return control.touched && control.invalid;
  }

  /** Level 2 fields are required only for agents (the API checks the same rules). */
  agentFieldsValid(): boolean {
    if (!this.isAgent()) return true;
    const v = this.form.getRawValue();
    if (!v.licenseNumber.trim() || !v.licenseExpiresOn) return false;
    return !this.isSalesperson() || (!!v.supervisingBrokerName.trim() && !!v.supervisingBrokerLicenseNumber.trim());
  }

  agentMissing(name: 'licenseNumber' | 'licenseExpiresOn' | 'supervisingBrokerName' | 'supervisingBrokerLicenseNumber'): boolean {
    const control = this.form.controls[name];
    return control.touched && !String(control.value).trim();
  }

  private fill(status: SellerStatus): void {
    const user = this.auth.currentUser();
    const p = status.profile;
    const l = status.license;
    this.form.patchValue({
      legalName: p?.legalName ?? (user ? `${user.firstName} ${user.lastName}` : ''),
      displayName: p?.displayName ?? (user ? `${user.firstName} ${user.lastName}` : ''),
      mobileNumber: p?.mobileNumber ?? user?.phoneNumber ?? '',
      profileType: p?.profileType ?? 'Owner',
      city: p?.city ?? '',
      province: p?.province ?? '',
      acceptSellerTerms: p !== null,
      acceptPrivacy: p !== null,
      agentRole: l?.role ?? 'LicensedBroker',
      licenseNumber: l?.licenseNumber ?? '',
      licenseExpiresOn: l?.expiresOn ?? '',
      supervisingBrokerName: l?.supervisingBrokerName ?? '',
      supervisingBrokerLicenseNumber: l?.supervisingBrokerLicenseNumber ?? '',
      agencyName: l?.agencyName ?? '',
    });
  }
}
