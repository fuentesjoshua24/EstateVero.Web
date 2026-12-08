import { administrator, member } from '../../../testing/test-users';
import { formatPhone, fullName, isAdmin, isPhilippineMobile, primaryRoleLabel } from './auth.models';

describe('auth models', () => {
  it.each(['09171234567', '0917 123 4567', '0917-123-4567', '+639171234567', '+63 917 123 4567', '639171234567', '(0917) 123-4567'])(
    'accepts the Philippine mobile number %s (same rule as the API)',
    (value) => expect(isPhilippineMobile(value)).toBe(true),
  );

  it.each(['9171234567', '0917123456', '091712345678', '08171234567', '+15551234567', '0917abc4567'])(
    'rejects %s',
    (value) => expect(isPhilippineMobile(value)).toBe(false),
  );

  it('formats stored numbers in the local style', () => {
    expect(formatPhone('+639171234567')).toBe('0917 123 4567');
    expect(formatPhone(null)).toBe('');
  });

  it('builds names and role labels', () => {
    expect(fullName(member)).toBe('Maria Santos');
    expect(primaryRoleLabel(member)).toBe('Member');
    expect(primaryRoleLabel(administrator)).toBe('Administrator');
  });

  it('treats only accounts with the Admin role as administrators', () => {
    expect(isAdmin(member)).toBe(false);
    expect(isAdmin(administrator)).toBe(true);
    expect(isAdmin(null)).toBe(false);
  });
});
