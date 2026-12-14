import { modalitaDalleRisposte, passiIntro } from './intro';

describe('Modalità dalle domande iniziali', () => {
  it('chi non divide spese con nessuno usa solo il Mese, qualunque sia la seconda risposta', () => {
    expect(modalitaDalleRisposte(false, true)).toBe('mese');
    expect(modalitaDalleRisposte(false, false)).toBe('mese');
  });

  it('chi divide le spese: con il budget Insieme e Mese, senza solo Insieme', () => {
    expect(modalitaDalleRisposte(true, true)).toBe('completa');
    expect(modalitaDalleRisposte(true, false)).toBe('insieme');
  });
});

const scene = (m: Parameters<typeof passiIntro>[0]) => passiIntro(m).map(p => p.scena);

describe('Passi della guida in base alla modalità', () => {
  it('Solo Insieme: solo spese in comune, niente budget', () => {
    expect(scene('insieme')).toEqual(['comune', 'saldo', 'salda', 'invito']);
    expect(passiIntro('insieme')[0].titolo).toBe('Segna le spese in comune');
  });

  it('Solo Mese: niente Insieme', () => {
    const s = scene('mese');
    expect(s).toEqual(['mese', 'giorno', 'aggiungi', 'storico']);
    expect(s.some(x => ['comune', 'saldo', 'salda', 'invito'].includes(x))).toBe(false);
  });

  it('Insieme e Mese: budget e spese in comune', () => {
    expect(scene('completa')).toEqual(['mese', 'giorno', 'comune', 'saldo', 'invito']);
    expect(passiIntro('completa')[2].titolo).toBe('Personale o in comune');
  });

  it('non cambia i passi delle altre modalità', () => {
    passiIntro('insieme');
    expect(passiIntro('completa')[2].titolo).toBe('Personale o in comune');
  });
});
