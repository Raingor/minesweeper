import { expect, it } from 'vitest';
import { utc8Date } from './daily';

it('changes daily boards at UTC+8 midnight, independent of browser timezone', () => {
  expect(utc8Date(new Date('2026-12-15T15:59:59.999Z'))).toBe('2026-12-15');
  expect(utc8Date(new Date('2026-12-15T16:00:00.000Z'))).toBe('2026-12-16');
  expect(utc8Date(new Date('2026-12-31T16:00:00.000Z'))).toBe('2027-01-01');
});
