import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { administrator, API, member } from '../../../testing/test-users';
import { ApiUser } from '../../core/auth/auth.models';
import { AuthService } from '../../core/auth/auth.service';
import { StoreLayout } from './store-layout';

@Component({ template: '' })
class Blank {}

describe('StoreLayout (public header and footer)', () => {
  let fixture: ComponentFixture<StoreLayout>;
  let http: HttpTestingController;
  let el: HTMLElement;
  let unreadCount = 0;

  /** Renders the layout; `sessionUser` is what GET /users/me returns (null = 401, a guest). */
  const setup = async (sessionUser: ApiUser | null) => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([{ path: '**', component: Blank }])],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(StoreLayout);
    el = fixture.nativeElement;
    fixture.detectChanges();

    const me = http.expectOne(`${API}/users/me`);
    if (sessionUser) me.flush(sessionUser);
    else me.flush({ title: 'Unauthorized' }, { status: 401, statusText: 'Unauthorized' });
    await fixture.whenStable();
    fixture.detectChanges();
    http.match(`${API}/account/notifications/unread-count`).forEach((r) => r.flush({ unreadCount }));
    await fixture.whenStable();
    fixture.detectChanges();
  };

  afterEach(() => {
    http.verify();
    unreadCount = 0;
  });

  it('shows Sign in to guests and no admin link', async () => {
    await setup(null);
    expect(el.querySelector('.browse-link')?.getAttribute('href')).toBe('/search');
    expect(el.querySelector('.account-link')?.textContent).toContain('Sign in');
    expect(el.querySelector('.admin-link')).toBeNull();
    expect(el.querySelector('.notifications-link')).toBeNull();
  });

  it('greets signed-in members and shows the notification count', async () => {
    unreadCount = 3;
    await setup(member);
    expect(el.querySelector('.account-link')?.textContent).toContain('Hi, Maria');
    expect(el.querySelector('.notifications-link')?.getAttribute('aria-label')).toBe('Notifications, 3 unread');
    expect(el.querySelector('.admin-link')).toBeNull();
  });

  it('shows the admin link only to administrators', async () => {
    await setup(administrator);
    expect(el.querySelector('.admin-link')?.getAttribute('href')).toBe('/admin');
  });

  it('signs out and returns to the home page', async () => {
    await setup(member);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate');
    el.querySelector<HTMLButtonElement>('.sign-out')!.click();
    http.expectOne(`${API}/auth/logout`).flush(null);
    await fixture.whenStable();
    expect(TestBed.inject(AuthService).currentUser()).toBeNull();
    expect(navigate).toHaveBeenCalledWith(['/'], { replaceUrl: true });
  });
});
