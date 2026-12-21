import { describe, expect, it } from 'vitest';
import { getContrastRatio, getWcagGrade } from '@/utils/contrast';

describe('contrast utility', () => {
  it('computes 21:1 for black vs white and classifies grades accurately', () => {
    const ratio = getContrastRatio('#000000', '#ffffff');
    expect(ratio).toBeCloseTo(21, 1);
    expect(getWcagGrade(ratio!)).toBe('AAA');

    const low = getContrastRatio('#777777', '#888888');
    expect(low).not.toBeNull();
    expect(getWcagGrade(low!)).toBe('Low');
  });

  it('returns null for non-hex strings', () => {
    expect(getContrastRatio('rgba(0,0,0,0.5)', '#ffffff')).toBeNull();
  });
});
