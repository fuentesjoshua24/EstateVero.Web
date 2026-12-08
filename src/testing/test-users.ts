import { ApiUser } from '../app/core/auth/auth.models';

/** Shared fixtures for unit tests (not shown in the app). */
export const member: ApiUser = {
  id: 'member-1',
  email: 'member@example.test',
  firstName: 'Maria',
  lastName: 'Santos',
  phoneNumber: '+639171234567',
  marketingOptIn: false,
  roles: ['Member'],
  isAdmin: false,
  status: 'Active',
  suspendedUntil: null,
  emailVerified: false,
  createdAt: '2026-01-15T10:00:00Z',
};

export const administrator: ApiUser = {
  id: 'admin-1',
  email: 'admin@example.test',
  firstName: 'Ana',
  lastName: 'Reyes',
  phoneNumber: null,
  marketingOptIn: false,
  roles: ['Admin', 'Member'],
  isAdmin: true,
  status: 'Active',
  suspendedUntil: null,
  emailVerified: true,
  createdAt: '2026-01-01T10:00:00Z',
};

export const API = 'http://localhost:5100/api';
