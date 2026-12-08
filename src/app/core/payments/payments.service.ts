import { DOCUMENT } from '@angular/common';
import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  AdminPaymentPage,
  AdminPromotionPackage,
  AdminSubscriptionPlan,
  AdminVerificationService,
  Checkout,
  MyBadges,
  MySubscription,
  PagedItems,
  Payment,
  PaymentStatus,
  PricingChange,
  PromotionOffer,
  SavePromotionPackage,
  SaveSubscriptionPlan,
  SaveVerificationService,
} from './payments.models';

/** Promotions, plans, badges and payments. The API sets every price, and only the payment provider's answer to the API makes something paid. */
@Injectable({ providedIn: 'root' })
export class PaymentsService {
  private readonly http = inject(HttpClient);
  private readonly document = inject(DOCUMENT);
  private readonly api = `${environment.apiUrl.replace(/\/$/, '')}/api`;
  private readonly payments = `${this.api}/account/payments`;
  private readonly mySubscription = `${this.api}/account/subscription`;
  private readonly packagesUrl = `${this.api}/admin/promotion-packages`;
  private readonly plansUrl = `${this.api}/admin/subscription-plans`;

  offer(listingId: string): Promise<PromotionOffer> {
    return firstValueFrom(this.http.get<PromotionOffer>(`${this.api}/account/listings/${listingId}/promotion`));
  }

  buy(listingId: string, packageId: string, idempotencyKey: string): Promise<Checkout> {
    return firstValueFrom(this.http.post<Checkout>(`${this.api}/account/listings/${listingId}/promotion`, { packageId, idempotencyKey }));
  }

  /** Promotes with a credit of the member's plan. `creditsLeft` is what the member saw, so a repeat never uses a second one. */
  useCredit(listingId: string, creditsLeft: number): Promise<PromotionOffer> {
    return firstValueFrom(this.http.post<PromotionOffer>(`${this.api}/account/listings/${listingId}/promotion/credit`, { creditsLeft }));
  }

  subscription(): Promise<MySubscription> {
    return firstValueFrom(this.http.get<MySubscription>(this.mySubscription));
  }

  subscribe(planId: string, idempotencyKey: string): Promise<Checkout> {
    return firstValueFrom(this.http.post<Checkout>(this.mySubscription, { planId, idempotencyKey }));
  }

  badges(): Promise<MyBadges> {
    return firstValueFrom(this.http.get<MyBadges>(`${this.api}/account/badges`));
  }

  buyBadge(serviceId: string, idempotencyKey: string): Promise<Checkout> {
    return firstValueFrom(this.http.post<Checkout>(`${this.api}/account/badges`, { serviceId, idempotencyKey }));
  }

  /** Leaves the site for the payment provider's page. */
  openCheckout(url: string): void {
    this.document.location.assign(url);
  }

  list(page: number): Promise<PagedItems<Payment>> {
    return firstValueFrom(this.http.get<PagedItems<Payment>>(this.payments, { params: { page } }));
  }

  get(id: string): Promise<Payment> {
    return firstValueFrom(this.http.get<Payment>(`${this.payments}/${id}`));
  }

  /** Asks the payment provider now. */
  refresh(id: string): Promise<Payment> {
    return firstValueFrom(this.http.post<Payment>(`${this.payments}/${id}/refresh`, null));
  }

  // ---- Administrators ----

  packages(): Promise<AdminPromotionPackage[]> {
    return firstValueFrom(this.http.get<AdminPromotionPackage[]>(this.packagesUrl));
  }

  savePackage(id: string | null, body: SavePromotionPackage): Promise<AdminPromotionPackage> {
    return firstValueFrom(
      id ? this.http.put<AdminPromotionPackage>(`${this.packagesUrl}/${id}`, body) : this.http.post<AdminPromotionPackage>(this.packagesUrl, body),
    );
  }

  deletePackage(id: string): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`${this.packagesUrl}/${id}`));
  }

  plans(): Promise<AdminSubscriptionPlan[]> {
    return firstValueFrom(this.http.get<AdminSubscriptionPlan[]>(this.plansUrl));
  }

  savePlan(id: string | null, body: SaveSubscriptionPlan): Promise<AdminSubscriptionPlan> {
    return firstValueFrom(
      id ? this.http.put<AdminSubscriptionPlan>(`${this.plansUrl}/${id}`, body) : this.http.post<AdminSubscriptionPlan>(this.plansUrl, body),
    );
  }

  deletePlan(id: string): Promise<void> {
    return firstValueFrom(this.http.delete<void>(`${this.plansUrl}/${id}`));
  }

  verificationServices(): Promise<AdminVerificationService[]> {
    return firstValueFrom(this.http.get<AdminVerificationService[]>(`${this.api}/admin/verification-services`));
  }

  saveVerificationService(id: string, body: SaveVerificationService): Promise<AdminVerificationService> {
    return firstValueFrom(this.http.put<AdminVerificationService>(`${this.api}/admin/verification-services/${id}`, body));
  }

  pricingHistory(page: number): Promise<PagedItems<PricingChange>> {
    return firstValueFrom(this.http.get<PagedItems<PricingChange>>(`${this.api}/admin/pricing-history`, { params: { page } }));
  }

  adminPayments(page: number, status: PaymentStatus | null, q: string): Promise<AdminPaymentPage> {
    let params = new HttpParams().set('page', page);
    if (status) params = params.set('status', status);
    if (q) params = params.set('q', q);
    return firstValueFrom(this.http.get<AdminPaymentPage>(`${this.api}/admin/payments`, { params }));
  }
}
