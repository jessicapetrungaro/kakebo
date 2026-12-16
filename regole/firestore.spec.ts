import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { Timestamp, arrayUnion, collection, deleteDoc, doc, getDoc, getDocs, query, serverTimestamp, setDoc, updateDoc,
         where, type Firestore } from 'firebase/firestore';

// Regole di firestore.rules. Le scritture ricalcano quelle dell'app (coppia-cloud.ts, dati-cloud.ts):
// alice invita, bob accetta, carla è un'estranea.

let env: RulesTestEnvironment;
const GIORNO = 24 * 3600 * 1000;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-quadra',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
});
afterAll(() => env?.cleanup());
beforeEach(() => env.clearFirestore());

/** Firestore visto da chi ha quell'uid (senza uid: nessun accesso). */
function db(uid?: string): Firestore {
  const ctx = uid ? env.authenticatedContext(uid) : env.unauthenticatedContext();
  return ctx.firestore() as unknown as Firestore;
}

/** Scrive i documenti senza passare dalle regole: lo stato di partenza del test. */
async function prepara(documenti: Record<string, object>) {
  await env.withSecurityRulesDisabled(async ctx => {
    const fs = ctx.firestore() as unknown as Firestore;
    for (const [percorso, dati] of Object.entries(documenti)) await setDoc(doc(fs, percorso), dati);
  });
}

const tra = (giorni: number) => Timestamp.fromMillis(Date.now() + giorni * GIORNO);
const spesa = { data: '2026-12-16', totale: 40, creataDa: 'alice' };

/** Coppia di alice ancora da sola, con un invito valido per bob. */
const conInvito = (scade = tra(7), coppiaInvito = 'c1') => prepara({
  'coppie/c1': { membri: ['alice'], nomi: { alice: 'Alice' } },
  'inviti/tok': { coppia: coppiaInvito, da: 'alice', nome: 'Alice', scade },
});

/** Coppia completa di alice e bob. */
const coppiaCompleta = () => prepara({
  'coppie/c1': { membri: ['alice', 'bob'], nomi: { alice: 'Alice', bob: 'Bob' } },
  'coppie/c1/spese/s1': spesa,
});

/** Come accettaInvito in coppia-cloud.ts. */
const accetta = (uid: string, token = 'tok') =>
  updateDoc(doc(db(uid), 'coppie/c1'), { membri: arrayUnion(uid), [`nomi.${uid}`]: uid, invito: token });

describe('dati personali (utenti/{uid})', () => {
  it('ognuno legge e scrive i propri, mesi compresi', async () => {
    await assertSucceeds(setDoc(doc(db('alice'), 'utenti/alice'), { categorie: {} }));
    await assertSucceeds(setDoc(doc(db('alice'), 'utenti/alice/mesi/2026-12'), { spese: {} }));
    await assertSucceeds(getDoc(doc(db('alice'), 'utenti/alice/mesi/2026-12')));
  });

  it('nessuno legge o scrive quelli di un altro', async () => {
    await prepara({ 'utenti/alice': { categorie: {} }, 'utenti/alice/mesi/2026-12': { spese: {} } });
    await assertFails(getDoc(doc(db('bob'), 'utenti/alice')));
    await assertFails(getDoc(doc(db('bob'), 'utenti/alice/mesi/2026-12')));
    await assertFails(setDoc(doc(db('bob'), 'utenti/alice/mesi/2026-12'), { spese: {} }));
    await assertFails(getDocs(collection(db('bob'), 'utenti/alice/mesi')));
  });

  it('senza accesso niente', async () => {
    await prepara({ 'utenti/alice': { categorie: {} } });
    await assertFails(getDoc(doc(db(), 'utenti/alice')));
    await assertFails(setDoc(doc(db(), 'utenti/alice'), { categorie: {} }));
  });
});

describe('coppia (coppie/{id})', () => {
  it('chi invita la crea con sé come unico membro', async () => {
    await assertSucceeds(setDoc(doc(db('alice'), 'coppie/c1'),
      { membri: ['alice'], nomi: { alice: 'Alice' }, creata: serverTimestamp() }));
  });

  it('non si crea con dentro qualcun altro', async () => {
    await assertFails(setDoc(doc(db('alice'), 'coppie/c1'), { membri: ['alice', 'bob'] }));
    await assertFails(setDoc(doc(db('alice'), 'coppie/c1'), { membri: ['bob'] }));
    await assertFails(setDoc(doc(db(), 'coppie/c1'), { membri: [] }));
  });

  it('i membri la leggono e la trovano con la query dell\'app, gli estranei no', async () => {
    await coppiaCompleta();
    await assertSucceeds(getDoc(doc(db('bob'), 'coppie/c1')));
    await assertSucceeds(getDocs(query(collection(db('bob'), 'coppie'), where('membri', 'array-contains', 'bob'))));
    await assertFails(getDoc(doc(db('carla'), 'coppie/c1')));
    // Elencare tutte le coppie, o quelle di un altro, non si può
    await assertFails(getDocs(collection(db('carla'), 'coppie')));
    await assertFails(getDocs(query(collection(db('carla'), 'coppie'), where('membri', 'array-contains', 'alice'))));
  });

  it('i membri cambiano i nomi ma non chi ne fa parte', async () => {
    await coppiaCompleta();
    await assertSucceeds(updateDoc(doc(db('bob'), 'coppie/c1'), { 'nomi.bob': 'Roberto' }));
    await assertFails(updateDoc(doc(db('bob'), 'coppie/c1'), { membri: ['bob'] }));
    await assertFails(updateDoc(doc(db('bob'), 'coppie/c1'), { membri: ['alice', 'bob', 'carla'] }));
    await assertFails(updateDoc(doc(db('carla'), 'coppie/c1'), { 'nomi.carla': 'Carla' }));
  });

  it('si elimina solo quando è rimasta con un membro, e solo da lui', async () => {
    await prepara({ 'coppie/c1': { membri: ['alice'] }, 'coppie/c2': { membri: ['alice', 'bob'] } });
    await assertFails(deleteDoc(doc(db('carla'), 'coppie/c1')));
    await assertFails(deleteDoc(doc(db('alice'), 'coppie/c2')));
    await assertSucceeds(deleteDoc(doc(db('alice'), 'coppie/c1')));
  });
});

describe('entrare in una coppia con un invito', () => {
  it('con un invito valido si entra come secondo membro', async () => {
    await conInvito();
    await assertSucceeds(accetta('bob'));
  });

  it('con un invito scaduto no', async () => {
    await conInvito(tra(-1));
    await assertFails(accetta('bob'));
  });

  it('con un invito di un\'altra coppia o inesistente no', async () => {
    await conInvito(tra(7), 'c9');
    await assertFails(accetta('bob'));
    await assertFails(accetta('bob', 'inventato'));
  });

  it('nella coppia già completa non entra nessun altro, neanche con un invito', async () => {
    await prepara({
      'coppie/c1': { membri: ['alice', 'bob'], nomi: {} },
      'inviti/tok': { coppia: 'c1', da: 'alice', nome: 'Alice', scade: tra(7) },
    });
    await assertFails(accetta('carla'));
  });

  it('entrando non si tocca altro, non si aggiunge qualcun altro e non si tolgono membri', async () => {
    await conInvito();
    await assertFails(updateDoc(doc(db('bob'), 'coppie/c1'),
      { membri: arrayUnion('bob'), invito: 'tok', creata: Timestamp.now() }));
    await assertFails(updateDoc(doc(db('bob'), 'coppie/c1'), { membri: ['alice', 'carla'], invito: 'tok' }));
    await assertFails(updateDoc(doc(db('bob'), 'coppie/c1'), { membri: ['bob'], invito: 'tok' }));
    await assertFails(updateDoc(doc(db('bob'), 'coppie/c1'), { membri: ['alice', 'bob', 'carla'], invito: 'tok' }));
  });

  it('il giro completo dell\'app: invito, lettura, ingresso, invito eliminato, spese condivise', async () => {
    const a = db('alice'), b = db('bob');
    await assertSucceeds(setDoc(doc(a, 'coppie/c1'), { membri: ['alice'], nomi: { alice: 'Alice' }, creata: serverTimestamp() }));
    await assertSucceeds(setDoc(doc(a, 'inviti/tok'), { coppia: 'c1', da: 'alice', nome: 'Alice', scade: tra(7) }));
    // Prima di entrare bob non vede le spese
    await assertFails(getDocs(collection(b, 'coppie/c1/spese')));
    await assertSucceeds(getDoc(doc(b, 'inviti/tok')));
    await assertSucceeds(accetta('bob'));
    await assertSucceeds(deleteDoc(doc(b, 'inviti/tok')));
    await assertSucceeds(setDoc(doc(b, 'coppie/c1/spese/s1'), { ...spesa, creataDa: 'bob' }));
    await assertSucceeds(getDocs(collection(a, 'coppie/c1/spese')));
  });
});

describe('spese in comune e rimborsi (coppie/{id}/spese, saldi)', () => {
  it('tutti e due leggono, aggiungono, modificano ed eliminano', async () => {
    await coppiaCompleta();
    for (const uid of ['alice', 'bob']) {
      const fs = db(uid);
      await assertSucceeds(getDocs(collection(fs, 'coppie/c1/spese')));
      await assertSucceeds(setDoc(doc(fs, `coppie/c1/saldi/r-${uid}`), { importo: 10, creataDa: uid }));
      await assertSucceeds(setDoc(doc(fs, 'coppie/c1/spese/s1'), { totale: 50 }, { merge: true }));
    }
    await assertSucceeds(deleteDoc(doc(db('bob'), 'coppie/c1/spese/s1')));
  });

  it('chi ha creato la coppia da solo ci scrive già (spese spostate prima che l\'altra persona entri)', async () => {
    await prepara({ 'coppie/c1': { membri: ['alice'] } });
    await assertSucceeds(setDoc(doc(db('alice'), 'coppie/c1/spese/s1'), spesa));
  });

  it('gli estranei e chi non ha fatto l\'accesso non vedono e non toccano niente', async () => {
    await coppiaCompleta();
    for (const fs of [db('carla'), db()]) {
      await assertFails(getDoc(doc(fs, 'coppie/c1/spese/s1')));
      await assertFails(getDocs(collection(fs, 'coppie/c1/saldi')));
      await assertFails(setDoc(doc(fs, 'coppie/c1/spese/s2'), spesa));
      await assertFails(deleteDoc(doc(fs, 'coppie/c1/spese/s1')));
    }
  });

  it('in una coppia che non esiste non si scrive', async () => {
    await assertFails(setDoc(doc(db('alice'), 'coppie/nessuna/spese/s1'), spesa));
  });
});

describe('inviti (inviti/{token})', () => {
  it('un membro crea l\'invito a nome suo per la propria coppia', async () => {
    await prepara({ 'coppie/c1': { membri: ['alice'] } });
    await assertSucceeds(setDoc(doc(db('alice'), 'inviti/tok'), { coppia: 'c1', da: 'alice', nome: 'Alice', scade: tra(7) }));
  });

  it('non si crea a nome di un altro né per una coppia di altri', async () => {
    await prepara({ 'coppie/c1': { membri: ['alice'] } });
    await assertFails(setDoc(doc(db('alice'), 'inviti/tok'), { coppia: 'c1', da: 'bob', scade: tra(7) }));
    await assertFails(setDoc(doc(db('carla'), 'inviti/tok'), { coppia: 'c1', da: 'carla', scade: tra(7) }));
  });

  it('chi ha il link lo legge; elencarli non si può; senza accesso niente', async () => {
    await conInvito();
    await assertSucceeds(getDoc(doc(db('bob'), 'inviti/tok')));
    await assertFails(getDocs(collection(db('bob'), 'inviti')));
    await assertFails(getDocs(query(collection(db('bob'), 'inviti'), where('da', '==', 'alice'))));
    await assertFails(getDoc(doc(db(), 'inviti/tok')));
  });

  it('non si modifica (per esempio per allungare la scadenza)', async () => {
    await conInvito();
    await assertFails(updateDoc(doc(db('alice'), 'inviti/tok'), { scade: tra(365) }));
    await assertFails(updateDoc(doc(db('bob'), 'inviti/tok'), { coppia: 'c9' }));
  });

  it('lo eliminano chi l\'ha mandato e i membri della coppia, non gli estranei', async () => {
    await conInvito();
    await assertFails(deleteDoc(doc(db('carla'), 'inviti/tok')));
    await assertSucceeds(deleteDoc(doc(db('alice'), 'inviti/tok')));
  });
});
