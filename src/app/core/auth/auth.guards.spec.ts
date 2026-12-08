import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, provideRouter, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { adminGuard, authGuard, guestGuard } from './auth.guards';
import { administrator, member } from '../../../testing/test-users';
import { ApiUser } from './auth.models';
import { AuthService } from './auth.service';

describe('auth guards', () => {
  let user: ApiUser | null;

  beforeEach(() => {
    user = null;
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const auth = TestBed.inject(AuthService);
    vi.spyOn(auth, 'ensureSession').mockImplementation(() => {
      auth.currentUser.set(user);
      return Promise.resolve(user);
    });
  });

  afterEach(() => vi.restoreAllMocks());

  const run = (guard: typeof authGuard, url = '/admin/users') =>
    TestBed.runInInjectionContext(() =>
      guard({ data: {} } as unknown as ActivatedRouteSnapshot, { url } as RouterStateSnapshot),
    ) as Promise<boolean | UrlTree>;

  const serialize = (result: boolean | UrlTree) =>
    result instanceof UrlTree ? TestBed.inject(Router).serializeUrl(result) : result;

  it('sends anonymous users to login with a returnUrl', async () => {
    expect(serialize(await run(authGuard))).toBe('/login?returnUrl=%2Fadmin%2Fusers');
  });

  it('lets signed-in members through the auth guard', async () => {
    user = member;
    expect(await run(authGuard)).toBe(true);
  });

  it('lets administrators into the admin area', async () => {
    user = administrator;
    expect(await run(adminGuard)).toBe(true);
  });

  it('sends members away from the admin area to the home page', async () => {
    user = member;
    expect(serialize(await run(adminGuard))).toBe('/');
  });

  it('keeps signed-in users away from the login page', async () => {
    user = member;
    expect(serialize(await run(guestGuard))).toBe('/account');
    user = null;
    expect(await run(guestGuard)).toBe(true);
  });
});
