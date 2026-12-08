import { ChangeDetectionStrategy, Component, inject, input, linkedSignal, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { apiErrorMessage } from '../../core/http/api-error';
import { MESSAGE_MAX_LENGTH } from '../../core/inquiries/inquiries.models';
import { InquiriesService } from '../../core/inquiries/inquiries.service';
import { PublicListing } from '../../core/listings/public-listings.models';

/** Inquiry form on the property page, for signed-in members who do not own the listing. */
@Component({
  selector: 'app-contact-seller',
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    @if (sent()) { <p class="alert alert-success" role="status">Your inquiry was sent. Replies appear in your inquiries.</p> }
    @if (inquiryId(); as id) {
      <a class="btn btn-secondary btn-block" [routerLink]="['/account/inquiries', id]">View your conversation</a>
    } @else if (user(); as u) {
      @if (!u.emailVerified) {
        <p>To send an inquiry, first verify your email in <a routerLink="/account">your profile</a>.</p>
      } @else {
        <form [formGroup]="form" (ngSubmit)="send()" novalidate>
          <div class="form-field">
            <label for="inquiry">Message to the seller</label>
            <textarea id="inquiry" formControlName="message" [attr.maxlength]="maxLength" placeholder="Ask about the property or a visit"></textarea>
            @if (form.controls.message.touched && form.controls.message.invalid) { <p class="field-error" role="alert">Write a message.</p> }
          </div>
          @if (u.phoneNumber) {
            <label class="checkbox-field"><input type="checkbox" formControlName="sharePhone" /> Show my mobile number to this seller</label>
          }
          @if (error()) { <p class="alert" role="alert">{{ error() }}</p> }
          <button class="btn btn-secondary btn-block" type="submit" [disabled]="busy()">{{ busy() ? 'Sending…' : 'Send inquiry' }}</button>
          <p class="hint">The seller sees your name, not your email address.</p>
        </form>
      }
    }
  `,
  styles: `
    :host { display: grid; gap: 10px; }
    form { display: grid; gap: 10px; }
    p { margin: 0; }
    textarea { min-height: 110px; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ContactSeller {
  private readonly inquiries = inject(InquiriesService);

  readonly listing = input.required<PublicListing>();
  readonly user = inject(AuthService).currentUser;
  readonly maxLength = MESSAGE_MAX_LENGTH;
  readonly inquiryId = linkedSignal(() => this.listing().inquiryId);
  readonly sent = signal(false);
  readonly busy = signal(false);
  readonly error = signal('');

  readonly form = new FormGroup({
    message: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(/\S/), Validators.maxLength(MESSAGE_MAX_LENGTH)] }),
    sharePhone: new FormControl(false, { nonNullable: true }),
  });

  async send(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const { message, sharePhone } = this.form.getRawValue();
      this.inquiryId.set((await this.inquiries.send(this.listing().id, message.trim(), sharePhone)).id);
      this.sent.set(true);
    } catch (error: unknown) {
      this.error.set(apiErrorMessage(error, 'Unable to send your inquiry.'));
    } finally {
      this.busy.set(false);
    }
  }
}
