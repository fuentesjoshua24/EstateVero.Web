import { ChangeDetectionStrategy, Component, effect, inject, input, output, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { apiErrorMessage } from '../../core/http/api-error';
import { Inquiry, Lead, LEAD_NOTE_MAX_LENGTH, LEAD_STAGE_LABELS, LeadStage, LeadStages } from '../../core/inquiries/inquiries.models';
import { InquiriesService } from '../../core/inquiries/inquiries.service';

/** The seller's private record of one buyer (REQUIREMENTS §10.6). Without lead tools in the plan, what was saved stays readable. */
@Component({
  selector: 'app-lead-panel',
  imports: [DatePipe, ReactiveFormsModule, RouterLink],
  template: `
    <section class="panel panel-body" aria-labelledby="lead-title">
      <h2 id="lead-title">Lead</h2>
      <p class="hint">Only you see this.</p>
      @if (lead().canEdit) {
        <form [formGroup]="form" (submit)="$event.preventDefault(); save()" novalidate>
          <div class="row">
            <div class="form-field">
              <label for="lead-stage">Stage</label>
              <select id="lead-stage" formControlName="stage">@for (s of stages; track s) { <option [value]="s">{{ labels[s] }}</option> }</select>
            </div>
            <div class="form-field">
              <label for="lead-date">Follow up on (optional)</label>
              <input id="lead-date" type="date" formControlName="followUpOn" />
            </div>
          </div>
          <div class="form-field">
            <label for="lead-note">Note (optional)</label>
            <textarea id="lead-note" formControlName="note" rows="3" [attr.maxlength]="noteMax"></textarea>
          </div>
          @if (error()) { <p class="alert" role="alert">{{ error() }}</p> }
          <div class="actions">
            <button class="btn btn-secondary" type="submit" [disabled]="busy()">{{ busy() ? 'Saving…' : 'Save lead' }}</button>
            @if (done()) { <span role="status">Saved.</span> }
          </div>
        </form>
      } @else {
        @if (lead().stage !== 'New' || lead().note || lead().followUpOn) {
          <p>{{ labels[lead().stage] }}@if (lead().followUpOn) { · Follow up on {{ lead().followUpOn | date: 'MMM d, y' }} }</p>
          @if (lead().note) { <p class="note">{{ lead().note }}</p> }
        }
        <p>Stages, notes and follow-up dates are not in your plan. <a routerLink="/account/subscription">See the plans</a></p>
      }
    </section>
  `,
  styles: `
    :host { display: block; margin-bottom: 20px; }
    h2 { margin: 0; color: var(--color-heading); font-size: 14px; }
    .hint { margin: 2px 0 12px; }
    p { font-size: 14px; }
    p:last-child { margin-bottom: 0; }
    .note { white-space: pre-line; overflow-wrap: anywhere; }
    form { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; }
    .row { display: flex; flex-wrap: wrap; gap: 12px; }
    .row .form-field { flex: 1 1 180px; min-width: 0; }
    .alert { margin: 0; }
    .actions { display: flex; align-items: center; gap: 12px; font-size: 14px; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LeadPanel {
  private readonly inquiries = inject(InquiriesService);

  readonly inquiryId = input.required<string>();
  readonly lead = input.required<Lead>();
  readonly saved = output<Inquiry>();

  readonly stages = LeadStages;
  readonly labels = LEAD_STAGE_LABELS;
  readonly noteMax = LEAD_NOTE_MAX_LENGTH;
  readonly busy = signal(false);
  readonly done = signal(false);
  readonly error = signal('');
  readonly form = new FormGroup({
    stage: new FormControl<LeadStage>('New', { nonNullable: true }),
    followUpOn: new FormControl('', { nonNullable: true }),
    note: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(LEAD_NOTE_MAX_LENGTH)] }),
  });

  constructor() {
    effect(() => {
      const { stage, note, followUpOn } = this.lead();
      // A reply reloads the conversation: keep what the seller is still writing here.
      if (!this.form.dirty) this.form.reset({ stage, note: note ?? '', followUpOn: followUpOn ?? '' }, { emitEvent: false });
    });
    this.form.valueChanges.subscribe(() => this.done.set(false));
  }

  async save(): Promise<void> {
    if (this.busy() || this.form.invalid) return;
    const { stage, note, followUpOn } = this.form.getRawValue();
    this.busy.set(true);
    this.error.set('');
    try {
      const inquiry = await this.inquiries.saveLead(this.inquiryId(), { stage, note: note.trim() || null, followUpOn: followUpOn || null });
      this.form.markAsPristine();
      this.done.set(true);
      this.saved.emit(inquiry);
    } catch (error: unknown) {
      this.error.set(apiErrorMessage(error, 'The lead could not be saved.'));
    } finally {
      this.busy.set(false);
    }
  }
}
