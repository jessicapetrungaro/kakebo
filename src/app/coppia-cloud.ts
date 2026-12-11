import { Timestamp, arrayUnion, collection, deleteDoc, deleteField, doc, getDoc, getDocFromCache, onSnapshot, query, serverTimestamp,
         setDoc, updateDoc, where, type DocumentData, type QuerySnapshot, type Unsubscribe } from 'firebase/firestore';
import { auth, firestore as fs, onAuthStateChanged } from './firebase';
import { Saldo, Spesa } from './models';
import { nomePartner, nomeUtente, salvaNomePartner } from './utente';
import { Coppia, coppia } from './coppia';
import { categorie, datiComuni } from './dati';
import { eliminaVoci, spostaInCoppia, sullAccount } from './dati-cloud';
import { SaldoCloud, SpesaCloud, VersoCloud, saldoVersoCloud, spesaVersoCloud } from './comune';
import { Novita, aggiungiNovita, apriRegistro, eNovita, registroDi, togliNovita } from './novita-insieme';

// Sincronizzazione delle spese in comune con Firestore. Struttura:
//   coppie/{id}            { membri: [uid, uid], nomi: { uid: nome } }
//   coppie/{id}/spese/{x}  SpesaCloud  (spese in comune, anche quelle pagate tutte da uno per l'altra persona)
//   coppie/{id}/saldi/{x}  SaldoCloud  (rimborsi)
//   inviti/{token}         { coppia, da, nome, scade }  (il token è l'id casuale del documento)
// I documenti arrivano nel segnale datiComuni (./dati), che li mostra dal mio punto di vista insieme alle spese
// dell'account. Firestore tiene una cache sul telefono: funziona anche offline.

const errore = (cosa: string) => (e: unknown) => console.error(cosa, e);

let fermaCoppia: Unsubscribe | undefined;
let fermaSync: Unsubscribe[] = [];
let syncDi: string | undefined;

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
      if (c?.membri.length === 2) avviaSync(c, u.uid);
      else interrompiSync();
    }, errore('Lettura della coppia non riuscita'));
  });
}

function interrompiSync() {
  fermaSync.forEach(f => f());
  fermaSync = [];
  syncDi = undefined;
  datiComuni.set({ spese: [], saldi: [] });
}

/** Dati della coppia attiva: il mio uid, quello dell'altra persona e l'id della coppia. */
function attiva() {
  const c = coppia(), me = auth.currentUser?.uid;
  const altro = c?.membri.find(m => m !== me);
  if (!c || !me || !altro) throw new Error('Spese in comune non condivise');
  return { id: c.id, me, altro };
}

function avviaSync(c: Coppia, me: string) {
  if (syncDi === c.id) return;
  interrompiSync();
  syncDi = c.id;
  const altro = c.membri.find(m => m !== me)!;
  // Il nome dell'altra persona, se non era ancora stato scritto: il nome del suo account Google
  if (!nomePartner() && c.nomi[altro]) salvaNomePartner(c.nomi[altro].split(' ')[0]);
  // Primo caricamento dal server di ogni collezione su questo telefono (registro delle novità non ancora partito):
  // fa da punto di partenza, niente risulta nuovo
  const primo = { spese: !registroDi(c.id), saldi: !registroDi(c.id) };
  for (const coll of ['spese', 'saldi'] as const) {
    fermaSync.push(onSnapshot(collection(fs, 'coppie', c.id, coll), snap => {
      if (syncDi !== c.id) return;
      const docs = snap.docs.map(d => ({ path: d.ref.path, d: d.data() as SpesaCloud & SaldoCloud }));
      datiComuni.update(x => ({ ...x, [coll]: docs }));
      segnaNovita(coll, snap, me, primo[coll]);
      if (!snap.metadata.fromCache && primo[coll]) {
        primo[coll] = false;
        if (!primo.spese && !primo.saldi) apriRegistro(c.id);
      }
    }, errore('Sincronizzazione interrotta')));
  }
  // Spese in comune registrate quando la coppia non era ancora collegata: ora vanno nella coppia
  spostaInCoppia();
}

/** Registra le voci aggiunte dall'altra persona (vedi novita-insieme.ts) e toglie quelle eliminate. */
function segnaNovita(coll: 'spese' | 'saldi', snap: QuerySnapshot, me: string, primoCaricamento: boolean) {
  const nuove: Novita[] = [];
  for (const ch of snap.docChanges()) {
    const path = ch.doc.ref.path;
    if (ch.type === 'removed') { togliNovita(path); continue; }
    const d = ch.doc.data() as SpesaCloud & SaldoCloud;
    const cambio = { tipo: ch.type, creataDa: d.creataDa, inAttesa: ch.doc.metadata.hasPendingWrites };
    if (eNovita(cambio, me, snap.metadata.fromCache, primoCaricamento)) nuove.push({ path, coll, d });
  }
  if (nuove.length) aggiungiNovita(nuove);
}

/** Aggiunge o modifica una spesa in comune o un rimborso nella coppia. Restituisce la voce collegata al suo documento. */
export async function salva<T extends Spesa | Saldo>(v: T, tabella: 'spese' | 'saldi'): Promise<T> {
  const { id, me, altro } = attiva();
  let w: VersoCloud;
  if (tabella === 'spese') {
    const s = v as Spesa;
    w = { coll: 'spese', doc: spesaVersoCloud(s, me, altro, categorie().find(c => c.id === s.categoria)?.nome ?? s.categoria) };
  } else {
    w = saldoVersoCloud(v as Saldo, me, altro);
  }
  if (v.cloud?.startsWith(`coppie/${id}/`)) {
    // Modifica: cambia i dati comuni e la mia categoria; la categoria dell'altra persona, chi l'ha creata e quando
    // restano (così la voce non cambia posto nella lista)
    const { creataDa, categoriaNome, creata, ...resto } = w.doc as SpesaCloud & SaldoCloud;
    setDoc(doc(fs, v.cloud), { ...resto, nota: resto.nota ?? deleteField(), appunti: resto.appunti ?? deleteField(), aggiornata: serverTimestamp() }, { merge: true })
      .catch(errore('Modifica non salvata nel cloud'));
    return v;
  }
  // Nuova, o rimasta sull'account da prima che la coppia fosse collegata: va nella coppia con lo stesso id
  const ref = v.id ? doc(fs, 'coppie', id, w.coll, v.id) : doc(collection(fs, 'coppie', id, w.coll));
  setDoc(ref, { ...w.doc, aggiornata: serverTimestamp() }).catch(errore('Spesa non salvata nel cloud'));
  if (v.id && sullAccount(tabella, v.id)) eliminaVoci(tabella, [v]);
  return { ...v, id: ref.id, cloud: ref.path };
}

/** Elimina dalla coppia (e quindi per entrambi). Restituisce la funzione per annullare, che rimette il documento com'era. */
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
