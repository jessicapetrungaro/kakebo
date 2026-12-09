import { tabValido, vociDelMenu } from './menu';

const ids = (m: Parameters<typeof vociDelMenu>[0]) => vociDelMenu(m).map(v => v.id);

describe('Voci del menu in base alla modalità', () => {
  it('Insieme e Mese: tutte le voci, come prima', () => {
    expect(ids('completa')).toEqual(['home', 'mese', 'insieme', 'storico', 'impostazioni']);
  });

  it('modalità non ancora scelta: il menu completo', () => {
    expect(ids(null)).toEqual(ids('completa'));
  });

  it('Solo Insieme: Insieme, il suo Storico e Impostazioni, e si apre su Insieme', () => {
    expect(ids('insieme')).toEqual(['insieme', 'storico', 'impostazioni']);
  });

  it('Solo Mese: niente Insieme', () => {
    expect(ids('mese')).toEqual(['home', 'mese', 'storico', 'impostazioni']);
  });

  it('cambiando modalità il tab resta se esiste ancora, altrimenti va sulla prima voce', () => {
    expect(tabValido('impostazioni', vociDelMenu('insieme'))).toBe('impostazioni');
    expect(tabValido('home', vociDelMenu('insieme'))).toBe('insieme');
    expect(tabValido('insieme', vociDelMenu('mese'))).toBe('home');
    expect(tabValido('aggiungi', vociDelMenu('mese'))).toBe('aggiungi');
  });
});
