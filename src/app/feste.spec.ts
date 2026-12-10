import { altezzePalline, giorniAllaFineFeste, periodoDelleFeste, stagioneFeste } from './feste';

describe('giorniAllaFineFeste', () => {
  it('conta i giorni fino al 6 gennaio, anche a cavallo dell\'anno', () => {
    expect(giorniAllaFineFeste('2026-12-08')).toBe(29);
    expect(giorniAllaFineFeste('2026-12-31')).toBe(6);
    expect(giorniAllaFineFeste('2027-01-05')).toBe(1);
    expect(giorniAllaFineFeste('2027-01-06')).toBe(0);
  });

  it('fuori dalle feste non conta', () => {
    expect(giorniAllaFineFeste('2027-01-07')).toBeNull();
  });
});

describe('stagioneFeste', () => {
  it('dicembre e gennaio sono la stessa stagione', () => {
    expect(stagioneFeste('2026-12-08')).toBe('2026');
    expect(stagioneFeste('2026-12-31')).toBe('2026');
    expect(stagioneFeste('2027-01-06')).toBe('2026');
  });

  it('fuori dalle feste non c\'è stagione', () => {
    expect(stagioneFeste('2026-12-07')).toBeNull();
    expect(stagioneFeste('2027-01-07')).toBeNull();
    expect(stagioneFeste('2027-07-20')).toBeNull();
  });
});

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

describe('altezzePalline', () => {
  it('chi deve pende più in basso', () => {
    expect(altezzePalline(12.5)).toEqual({ mia: -1, sua: 1 });
    expect(altezzePalline(-3)).toEqual({ mia: 1, sua: -1 });
  });

  it('con il saldo a zero stanno alla stessa altezza', () => {
    expect(altezzePalline(0)).toEqual({ mia: 0, sua: 0 });
  });
});
