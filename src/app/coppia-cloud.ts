import { Timestamp, arrayUnion, collection, deleteDoc, deleteField, doc, getDoc, getDocFromCache, onSnapshot, query, serverTimestamp,
         setDoc, updateDoc, where, writeBatch, type DocumentData, type DocumentReference, type QuerySnapshot, type Unsubscribe } from 'firebase/firestore';
import { auth, firestore as fs, onAuthStateChanged } from './firebase';
import { db } from './db';
import { Saldo, Spesa } from './models';
import { CHIAVI_LOCALI, nomePartner, nomeUtente, salvaNomePartner } from './utente';
import { Coppia, coppia } from './coppia';
import { SaldoCloud, SpesaCloud, VersoCloud, saldoDaCloud, saldoVersoCloud, spesaDaCloud, spesaVersoCloud } from './comune';

// Sincronizzazione delle spese in comune con Firestore. Struttura:
//   coppie/{id}            { membri: [uid, uid], nomi: { uid: nome } }
//   coppie/{id}/spese/{x}  SpesaCloud  (spese in comune, anche quelle pagate tutte da uno per l'altra persona)
//   coppie/{id}/saldi/{x}  SaldoCloud  (rimborsi)
//   inviti/{token}         { coppia, da, nome, scade }  (il token è l'id casuale del documento)
// Il telefono tiene una copia nel suo database (campo "cloud" = percorso del documento): così Home, Mese e Storico
// funzionano come prima, anche offline.

const errore = (cosa: string) => (e: unknown) => console.error(cosa, e);

let fermaCoppia: Unsubscribe | undefined;
let fermaSync: Unsubscribe[] = [];
let syncDi: string | undefined;
/** Gli aggiornamenti dal cloud vengono applicati uno alla volta, nell'ordine in cui arrivano. */
let coda: Promise<unknown> = Promise.resolve();

/** Segue l'account collegato, trova la sua coppia e, quando è completa, sincronizza. Chiamata una volta all'avvio di Firebase. */
export function avvia() {
  onAuthStateChanged(auth, u => {
    fermaCoppia?.();
    interrompiSync();
    if (!u) { coppia.set(null); return; }
    coppia.set(undefined);
    fermaCoppia = onSnapshot(query(collection(fs, 'coppie'), where('membri', 'array-contains', u.uid)), snap => {
      if (snap.empty && snap.metadata.fromCache) return;   // la risposta vera deve ancora arrivare
      const tutte: Coppia[] = snap.docs.map(d => ({ id: d.id, membri: d.get('membri') ?? [], nomi: d.get('nomi') ?? {} }));
      const c = tutte.find(x => x.membri.length === 2) ?? tutte[0] ?? null;
      coppia.set(c);
      if (c?.membri.length === 2) avviaSync(c, u.uid).catch(errore('Sincronizzazione non avviata'));
      else interrompiSync();
    }, errore('Lettura della coppia non riuscita'));
  });
}

function interrompiSync() {
  fermaSync.forEach(f => f());
  fermaSync = [];
  syncDi = undefined;
}

/** Dati della coppia attiva: il mio uid, quello dell'altra persona e l'id della coppia. */
function attiva() {
  const c = coppia(), me = auth.currentUser?.uid;
  const altro = c?.membri.find(m => m !== me);
  if (!c || !me || !altro) throw new Error('Spese in comune non condivise');
  return { id: c.id, me, altro };
}

async function avviaSync(c: Coppia, me: string) {
  if (syncDi === c.id) return;
  interrompiSync();
  syncDi = c.id;
  const altro = c.membri.find(m => m !== me)!;
  // Il nome dell'altra persona, se non era ancora stato scritto: il nome del suo account Google
  if (!nomePartner() && c.nomi[altro]) salvaNomePartner(c.nomi[altro].split(' ')[0]);
  // La prima volta su questo dispositivo: carica le spese in comune già registrate (tutto lo storico)
  if (localStorage.getItem(CHIAVI_LOCALI.storico) !== c.id) {
    await caricaStorico(c.id, me, altro);
    localStorage.setItem(CHIAVI_LOCALI.storico, c.id);
  }
  if (syncDi !== c.id) return;   // nel frattempo l'account è cambiato
  for (const coll of ['spese', 'saldi'] as const) {
    fermaSync.push(onSnapshot(collection(fs, 'coppie', c.id, coll), snap => {
      coda = coda.then(() => applica(c.id, coll, snap, me)).catch(errore('Aggiornamento dal cloud non riuscito'));
    }, errore('Sincronizzazione interrotta')));
  }
}

/**
 * Carica nel cloud le spese in comune e i rimborsi del telefono non ancora condivisi.
 * Prima li collega nel database del telefono, così quando tornano dal cloud non vengono duplicati.
 */
async function caricaStorico(id: string, me: string, altro: string) {
  const [spese, saldi, categorie] = await Promise.all([
    db.spese.filter(s => !!s.condivisa && !s.cloud).toArray(), db.saldi.filter(r => !r.cloud).toArray(), db.categorie.toArray(),
  ]);
  if (!spese.length && !saldi.length) return;
  const nomi = new Map(categorie.map(c => [c.id, c.nome]));
  const scritture: { ref: DocumentReference; dati: SpesaCloud | SaldoCloud }[] = [];
  await db.transaction('rw', db.spese, db.saldi, async () => {
    for (const s of spese) {
      const ref = doc(collection(fs, 'coppie', id, 'spese'));
      scritture.push({ ref, dati: spesaVersoCloud(s, me, altro, nomi.get(s.categoria) ?? s.categoria) });
      await db.spese.update(s.id!, { cloud: ref.path });
    }
    for (const r of saldi) {
      const w = saldoVersoCloud(r, me, altro);
      const ref = doc(collection(fs, 'coppie', id, w.coll));
      scritture.push({ ref, dati: w.doc });
      await db.saldi.update(r.id!, { cloud: ref.path });
    }
  });
  // Al massimo 500 scritture per gruppo. Non si aspetta la conferma del server: offline partono appena torna la rete.
  for (let i = 0; i < scritture.length; i += 400) {
    const gruppo = writeBatch(fs);
    for (const w of scritture.slice(i, i + 400)) gruppo.set(w.ref, { ...w.dati, aggiornata: serverTimestamp() });
    gruppo.commit().catch(errore('Caricamento dello storico non riuscito'));
  }
}

/** Riporta nel database del telefono le modifiche arrivate dal cloud (o fatte da qui, che tornano subito anche offline). */
async function applica(id: string, coll: 'spese' | 'saldi', snap: QuerySnapshot<DocumentData>, me: string) {
  const categorie = await db.categorie.toArray();
  await db.transaction('rw', db.spese, db.saldi, async () => {
    for (const ch of snap.docChanges()) {
      const path = ch.doc.ref.path;
      // Una stessa voce può stare in tabelle diverse a seconda di chi ha pagato: la cerca in entrambe
      const [inSpese, inSaldi] = await Promise.all([db.spese.where('cloud').equals(path).toArray(), db.saldi.where('cloud').equals(path).toArray()]);
      if (ch.type === 'removed') {
        await db.spese.bulkDelete(inSpese.map(s => s.id!));
        await db.saldi.bulkDelete(inSaldi.map(r => r.id!));
        continue;
      }
      const r = coll === 'spese'
        ? spesaDaCloud(ch.doc.data() as SpesaCloud, me, categorie, path)
        : { tabella: 'saldi' as const, v: saldoDaCloud(ch.doc.data() as SaldoCloud, me, path) };
      if (r.tabella === 'spese') {
        await db.saldi.bulkDelete(inSaldi.map(x => x.id!));
        await db.spese.bulkDelete(inSpese.slice(1).map(x => x.id!));
        await db.spese.put(inSpese[0] ? { ...r.v, id: inSpese[0].id } : r.v);
      } else {
        await db.spese.bulkDelete(inSpese.map(x => x.id!));
        await db.saldi.bulkDelete(inSaldi.slice(1).map(x => x.id!));
        await db.saldi.put(inSaldi[0] ? { ...r.v, id: inSaldi[0].id } : r.v);
      }
    }
    // Con la risposta completa del server: toglie dal telefono ciò che nel cloud non c'è più (eliminato mentre l'app era chiusa)
    if (!snap.metadata.fromCache) {
      const prefisso = `coppie/${id}/${coll}/`;
      const presenti = new Set(snap.docs.map(d => d.ref.path));
      const via = (c?: string) => !!c && !presenti.has(c);
      await db.spese.where('cloud').startsWith(prefisso).filter(s => via(s.cloud)).delete();
      await db.saldi.where('cloud').startsWith(prefisso).filter(r => via(r.cloud)).delete();
    }
  });
}

/** Aggiunge o modifica una spesa in comune o un rimborso nel cloud. Restituisce la voce collegata al suo documento. */
export async function salva<T extends Spesa | Saldo>(v: T, tabella: 'spese' | 'saldi'): Promise<T> {
  const { id, me, altro } = attiva();
  let w: VersoCloud;
  if (tabella === 'spese') {
    const s = v as Spesa;
    w = { coll: 'spese', doc: spesaVersoCloud(s, me, altro, (await db.categorie.get(s.categoria))?.nome ?? s.categoria) };
  } else {
    w = saldoVersoCloud(v as Saldo, me, altro);
  }
  if (v.cloud?.startsWith(`coppie/${id}/`)) {
    // Modifica: cambia i dati comuni e la mia categoria; la categoria dell'altra persona e chi l'ha creata restano
    const { creataDa, categoriaNome, ...resto } = w.doc as SpesaCloud & SaldoCloud;
    setDoc(doc(fs, v.cloud), { ...resto, nota: resto.nota ?? deleteField(), aggiornata: serverTimestamp() }, { merge: true })
      .catch(errore('Modifica non salvata nel cloud'));
    return v;
  }
  const ref = doc(collection(fs, 'coppie', id, w.coll));
  // Già sul telefono ma non ancora condivisa: la collega prima, così quando torna dal cloud non viene duplicata
  if (v.id != null) {
    if (tabella === 'spese') await db.spese.update(v.id, { cloud: ref.path });
    else await db.saldi.update(v.id, { cloud: ref.path });
  }
  setDoc(ref, { ...w.doc, aggiornata: serverTimestamp() }).catch(errore('Spesa non salvata nel cloud'));
  return { ...v, cloud: ref.path };
}

/** Elimina dal cloud (e quindi da entrambi i telefoni). Restituisce la funzione per annullare, che rimette il documento com'era. */
export async function elimina(v: Spesa | Saldo): Promise<() => void> {
  const ref = doc(fs, v.cloud!);
  let dati: DocumentData | undefined;
  try { dati = (await getDocFromCache(ref)).data(); } catch { /* non in cache: niente annulla */ }
  deleteDoc(ref).catch(errore('Eliminazione non salvata nel cloud'));
  return () => { if (dati) setDoc(ref, dati).catch(errore('Annullamento non salvato nel cloud')); };
}

// ---------- Inviti ----------

/** Le operazioni sugli inviti hanno bisogno del server: offline non aspetta all'infinito. */
function conRete<T>(p: Promise<T>): Promise<T> {
  if (!navigator.onLine) return Promise.reject(new Error('Serve la connessione a internet.'));
  return Promise.race([p, new Promise<T>((_, no) => setTimeout(() => no(new Error('Connessione troppo lenta, riprova.')), 15000))]);
}

function utente() {
  const u = auth.currentUser;
  if (!u) throw new Error('Accedi con Google per continuare.');
  return { uid: u.uid, nome: nomeUtente() || u.displayName || '' };
}

/** Crea un invito (e la coppia, se non c'è ancora) e restituisce il link da mandare all'altra persona. Vale 7 giorni. */
export async function creaInvito(): Promise<string> {
  const u = utente();
  let c = coppia();
  if (c?.membri.length === 2) throw new Error('Il tuo account è già collegato con un\'altra persona.');
  if (!c) {
    const ref = doc(collection(fs, 'coppie'));
    await conRete(setDoc(ref, { membri: [u.uid], nomi: { [u.uid]: u.nome }, creata: serverTimestamp() }));
    c = { id: ref.id, membri: [u.uid], nomi: { [u.uid]: u.nome } };
  }
  const invito = doc(collection(fs, 'inviti'));
  await conRete(setDoc(invito, { coppia: c.id, da: u.uid, nome: u.nome, scade: Timestamp.fromMillis(Date.now() + 7 * 24 * 3600 * 1000) }));
  return new URL('?invito=' + invito.id, document.baseURI).href;
}

/** Chi ha mandato l'invito; null se non esiste più o è scaduto. */
export async function leggiInvito(token: string): Promise<{ nome: string; da: string; coppia: string } | null> {
  const d = await conRete(getDoc(doc(fs, 'inviti', token)));
  if (!d.exists() || (d.get('scade') as Timestamp).toMillis() < Date.now()) return null;
  return { nome: d.get('nome') ?? '', da: d.get('da'), coppia: d.get('coppia') };
}

/** Entra nella coppia di chi ha mandato l'invito. */
export async function accettaInvito(token: string) {
  const u = utente();
  const inv = await leggiInvito(token);
  if (!inv) throw new Error('Questo invito non è più valido: chiedine uno nuovo.');
  if (inv.da === u.uid) throw new Error('Questo è il tuo invito: mandalo all\'altra persona.');
  const prima = coppia();
  if (prima?.membri.length === 2 && prima.id !== inv.coppia) throw new Error('Il tuo account è già collegato con un\'altra persona.');
  try {
    await conRete(updateDoc(doc(fs, 'coppie', inv.coppia), { membri: arrayUnion(u.uid), [`nomi.${u.uid}`]: u.nome, invito: token }));
  } catch (e) {
    if ((e as { code?: string }).code === 'permission-denied') throw new Error('Questo invito è già stato usato.');
    throw e;
  }
  deleteDoc(doc(fs, 'inviti', token)).catch(errore('Invito non eliminato'));
  // Una coppia creata da me per invitare, rimasta senza nessuno: non serve più
  if (prima && prima.id !== inv.coppia && prima.membri.length === 1) deleteDoc(doc(fs, 'coppie', prima.id)).catch(errore('Coppia vuota non eliminata'));
  if (!nomePartner() && inv.nome) salvaNomePartner(inv.nome.split(' ')[0]);
}
