import { periodoDelleFeste } from './feste';

describe('periodoDelleFeste', () => {
  it('comincia l\'8 dicembre', () => {
    expect(periodoDelleFeste('2026-12-07')).toBe(false);
    expect(periodoDelleFeste('2026-12-08')).toBe(true);
  });

  it('comprende Natale e Capodanno', () => {
    expect(periodoDelleFeste('2026-12-25')).toBe(true);
    expect(periodoDelleFeste('2026-12-31')).toBe(true);
    expect(periodoDelleFeste('2027-01-01')).toBe(true);
  });

  it('finisce il 6 gennaio', () => {
    expect(periodoDelleFeste('2027-01-06')).toBe(true);
    expect(periodoDelleFeste('2027-01-07')).toBe(false);
  });

  it('il resto dell\'anno è spento', () => {
    expect(periodoDelleFeste('2027-06-15')).toBe(false);
    expect(periodoDelleFeste('2027-11-30')).toBe(false);
  });
});
