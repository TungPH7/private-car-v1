import { describe, expect, it } from 'vitest';

import { type Permission } from '@/features/auth/model/auth';

import { hasModule, hasPermission } from './permission';

const permissions: Permission[] = [
  { name: 'route:manage', path: '/api/v1/admin/routes/{routeId}', method: 'PUT', module: 'route' },
];

// Pure-unit smoke test: proves Vitest runs framework-free unit tests (no DOM).
describe('permission helpers', () => {
  it('hasPermission matches on method + path', () => {
    expect(hasPermission(permissions, 'PUT', '/api/v1/admin/routes/{routeId}')).toBe(true);
    expect(hasPermission(permissions, 'DELETE', '/api/v1/admin/routes/{routeId}')).toBe(false);
    expect(hasPermission(permissions, 'PUT', '/api/v1/admin/tours/{tourId}')).toBe(false);
  });

  it('hasModule matches on module', () => {
    expect(hasModule(permissions, 'route')).toBe(true);
    expect(hasModule(permissions, 'tour')).toBe(false);
  });

  it('an empty permission list denies everything', () => {
    expect(hasPermission([], 'PUT', '/api/v1/admin/routes/{routeId}')).toBe(false);
    expect(hasModule([], 'route')).toBe(false);
  });
});
