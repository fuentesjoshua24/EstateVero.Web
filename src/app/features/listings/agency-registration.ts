import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { apiErrorMessage } from '../../core/http/api-error';
import { SellerStatus } from '../../core/listings/listings.models';
import { ListingsService } from '../../core/listings/listings.service';

/** A broker's agency and its private registration document (REQUIREMENTS §10.5). Optional: needed only for the agency badge. */
@Component({
  selector: 'app-agency-registration',
  template: `
    @let license = status().license;
    <article class="panel">
      <div class="panel-header">
        <div>
          <h2>Agency registration</h2>
          <p>Optional, for the Verified agency badge. A photo or scan of your agency's DTI or SEC registration. Only EstateVero administrators can see it.</p>
        </div>
        @if (license?.agencyStatus === 'Verified') { <span class="badge badge-success">Agency verified</span> }
        @else if (license?.agencyStatus === 'Rejected') { <span class="badge badge-danger">Not accepted</span> }
        @else if (status().agencyRegistrationUploaded) { <span class="badge badge-warning">Waiting for review</span> }
      </div>
      <div class="panel-body form-stack">
        @if (!license?.agencyName) {
          <p class="hint">Save the name of your agency above first.</p>
        } @else {
          @if (license?.agencyStatus === 'Rejected' && license?.agencyRejectionReason) { <p class="alert">Reason: {{ license?.agencyRejectionReason }}</p> }
          @if (error()) { <p class="alert" role="alert">{{ error() }}</p> }
          @if (done()) { <p class="alert alert-success" role="status">Registration uploaded. Our team will check it.</p> }
          <div class="form-field">
            <label for="agency-file">{{ status().agencyRegistrationUploaded ? 'Replace the document' : 'Registration of ' + license?.agencyName }}</label>
            <input id="agency-file" #picker type="file" accept="image/jpeg,image/png,image/webp" (change)="file.set(picker.files?.[0] ?? null)" />
            <small class="hint">JPEG, PNG or WebP. A new document or agency name is checked again.</small>
          </div>
          <div>
            <button class="btn btn-secondary" type="button" [disabled]="busy() || !file()" (click)="upload(picker)">{{ busy() ? 'Uploading…' : 'Upload registration' }}</button>
          </div>
        }
      </div>
    </article>
  `,
  styles: `
    :host { display: block; margin-top: 20px; }
    .badge { white-space: nowrap; }
    p.hint { margin: 0; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AgencyRegistration {
  private readonly listings = inject(ListingsService);

  readonly status = input.required<SellerStatus>();
  readonly uploaded = output<SellerStatus>();

  readonly file = signal<File | null>(null);
  readonly busy = signal(false);
  readonly done = signal(false);
  readonly error = signal('');

  async upload(picker: HTMLInputElement): Promise<void> {
    const file = this.file();
    if (!file || this.busy()) return;
    this.busy.set(true);
    this.done.set(false);
    this.error.set('');
    try {
      const status = await this.listings.uploadAgencyRegistration(file);
      picker.value = '';
      this.file.set(null);
      this.done.set(true);
      this.uploaded.emit(status);
    } catch (error: unknown) {
      this.error.set(apiErrorMessage(error, 'Unable to upload the registration.'));
    } finally {
      this.busy.set(false);
    }
  }
}
