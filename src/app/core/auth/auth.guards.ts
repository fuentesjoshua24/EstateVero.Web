import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

/** Requires a signed-in user. Unauthenticated users go to /login with a returnUrl. */
export const authGuard: CanActivateFn = async (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  try {
    return (await auth.ensureSession())
      ? true
      : router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
  } catch {
    return router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url, apiUnavailable: 'true' } });
  }
};

/**
 * Requires the Admin role. Use after authGuard. Members go to the home page. UI-only protection: the API returns
 * 403 for the same endpoints regardless.
 */
export const adminGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  try {
    await auth.ensureSession();
  } catch {
    return router.createUrlTree(['/login'], { queryParams: { apiUnavailable: 'true' } });
  }
  return auth.isAdmin() ? true : router.createUrlTree(['/']);
};

/** Keeps signed-in users away from the login page. */
export const guestGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  try {
    return (await auth.ensureSession()) ? router.createUrlTree(['/account']) : true;
  } catch {
    return true;
  }
};
