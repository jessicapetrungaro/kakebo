import { salutoPerOra } from './periodo.service';

describe('Saluto', () => {
  it('cambia con l\'ora del giorno', () => {
    expect(salutoPerOra(0)).toBe('Buona notte');
    expect(salutoPerOra(4)).toBe('Buona notte');
    expect(salutoPerOra(5)).toBe('Buongiorno');
    expect(salutoPerOra(12)).toBe('Buongiorno');
    expect(salutoPerOra(13)).toBe('Buon pomeriggio');
    expect(salutoPerOra(17)).toBe('Buon pomeriggio');
    expect(salutoPerOra(18)).toBe('Buonasera');
    expect(salutoPerOra(23)).toBe('Buonasera');
  });
});
