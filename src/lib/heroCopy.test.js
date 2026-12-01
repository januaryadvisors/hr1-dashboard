import { describe, expect, it } from 'vitest';
import { heroCopy } from './heroCopy';

const base = { change: -576538, policyStart: '2025-07', latest: '2026-10' };

describe('heroCopy', () => {
  it('implies "now" when the period runs to the latest month', () => {
    const { phrase } = heroCopy({ ...base, from: '2023-05', to: '2026-10' });
    expect(phrase).toBe('fewer Texans on SNAP than in May 2023');
  });

  it('names the end month when the period stops earlier', () => {
    const { phrase } = heroCopy({ ...base, from: '2023-05', to: '2026-03' });
    expect(phrase).toBe('fewer Texans on SNAP in March 2026 than in May 2023');
  });

  it('notes the signing when the period starts on it', () => {
    const { phrase } = heroCopy({ ...base, from: '2025-07', to: '2026-10' });
    expect(phrase).toBe('fewer Texans on SNAP than in July 2025, when H.R. 1 was signed');
  });

  it('says "more" when enrollment rose', () => {
    const { phrase } = heroCopy({ ...base, change: 120000, from: '2024-01', to: '2024-12' });
    expect(phrase).toBe('more Texans on SNAP in December 2024 than in January 2024');
  });

  it('tells the story only when the period covers the signing and the November break', () => {
    expect(heroCopy({ ...base, from: '2025-07', to: '2026-10' }).body).toMatch(/^Losses began/);
    expect(heroCopy({ ...base, from: '2023-05', to: '2025-11' }).body).toMatch(/^Losses began/);
  });

  it('falls back to the dates alone for any other period', () => {
    const fallback =
      "H.R. 1 was signed in July 2025, and Texas's new SNAP rules took effect in November 2025.";
    expect(heroCopy({ ...base, from: '2023-05', to: '2025-06' }).body).toBe(fallback); // before signing
    expect(heroCopy({ ...base, from: '2025-07', to: '2025-10' }).body).toBe(fallback); // ends before the break
    expect(heroCopy({ ...base, from: '2026-01', to: '2026-10' }).body).toBe(fallback); // starts after signing
  });
});
