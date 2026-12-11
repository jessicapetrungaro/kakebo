import { messaggioErroreAccesso } from './account';

const errore = (code: string) => Object.assign(new Error(code), { code });

describe('messaggioErroreAccesso', () => {
  it('finestra chiusa dall\'utente: nessun messaggio', () => {
    expect(messaggioErroreAccesso(errore('auth/popup-closed-by-user'))).toBeNull();
    expect(messaggioErroreAccesso(errore('auth/cancelled-popup-request'))).toBeNull();
  });

  it('credenziali sbagliate: stesso messaggio per password errata ed email inesistente', () => {
    const atteso = 'Email o password non corretti. Se di solito entri con Google, usa Accedi con Google.';
    expect(messaggioErroreAccesso(errore('auth/invalid-credential'))).toBe(atteso);
    expect(messaggioErroreAccesso(errore('auth/wrong-password'))).toBe(atteso);
    expect(messaggioErroreAccesso(errore('auth/user-not-found'))).toBe(atteso);
  });

  it('email già usata: spiega come entrare', () => {
    expect(messaggioErroreAccesso(errore('auth/email-already-in-use'))).toContain('ha già un account Quadra');
  });

  it('password debole', () => {
    expect(messaggioErroreAccesso(errore('auth/weak-password'))).toContain('almeno 8 caratteri');
    expect(messaggioErroreAccesso(errore('auth/password-does-not-meet-requirements'))).toContain('almeno 8 caratteri');
  });

  it('account Google già usato altrove: non si collega', () => {
    expect(messaggioErroreAccesso(errore('auth/credential-already-in-use'))).toContain('già usato da un altro account');
  });

  it('offline', () => {
    expect(messaggioErroreAccesso(errore('auth/network-request-failed'))).toBe('Accesso non riuscito: sei offline?');
  });

  it('codice sconosciuto o errore senza codice: messaggio generico', () => {
    expect(messaggioErroreAccesso(errore('auth/qualcosa-di-nuovo'))).toBe('Accesso non riuscito, riprova.');
    expect(messaggioErroreAccesso(new Error('boh'))).toBe('Accesso non riuscito, riprova.');
  });
});
