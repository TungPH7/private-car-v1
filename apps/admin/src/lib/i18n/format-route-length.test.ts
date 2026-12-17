import { describe, expect, it } from 'vitest';

import { formatDistance, formatDuration } from './format-route-length';

describe('formatDistance', () => {
  it('writes kilometres the Vietnamese way, with a dot between thousands', () => {
    expect(formatDistance(1_250, 'vi')).toBe('1.250 km');
  });

  it('writes kilometres the English way, with a comma between thousands', () => {
    expect(formatDistance(1_250, 'en')).toBe('1,250 km');
  });
});

describe('formatDuration', () => {
  it('writes whole hours alone', () => {
    expect(formatDuration(180, 'vi')).toBe('3 giờ');
    expect(formatDuration(180, 'en')).toBe('3 hours');
  });

  it('writes hours and minutes', () => {
    expect(formatDuration(150, 'vi')).toBe('2 giờ 30 phút');
    expect(formatDuration(150, 'en')).toBe('2 hours 30 minutes');
  });

  it('writes minutes alone under an hour', () => {
    expect(formatDuration(45, 'vi')).toBe('45 phút');
    expect(formatDuration(45, 'en')).toBe('45 minutes');
  });

  it('writes one hour in the singular in English', () => {
    expect(formatDuration(60, 'en')).toBe('1 hour');
  });
});
