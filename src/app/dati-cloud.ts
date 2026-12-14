import { FieldPath, collection, deleteField, doc, onSnapshot, serverTimestamp, writeBatch,
         type DocumentData, type DocumentReference, type Unsubscribe, type WriteBatch } from 'firebase/firestore';
import { auth, firestore as fs, onAuthStateChanged } from './firebase';
import { CATEGORIE_INIZIALI, Categoria, Mese, Saldo, Spesa } from './models';
import { DocMese, Istantanea, Preferenze, categoriaVersoDoc, leggiCategorie, leggiMesi, meseDella, nuovoId, saldoVersoDoc,
         spesaVersoDoc, unisci } from './personale';
import { categorie, datiMesi, datiUtente, modificheInAttesa, sincronizzato } from './dati';
import { condivisione, coppia } from './coppia';
import { saldoVersoCloud, spesaVersoCloud } from './comune';
import { Tema, applicaTema, colori, coloriDallAccount, modalita, modalitaValida, nomePartner, nomeUtente,
         preferenzeDellAccount, salvaModalita, salvaNomePartner, salvaNomeUtente, seguiPreferenze, faseFatta,
         tema } from './utente';

// Dati dell'account su Firestore (struttura in ./personale): li ascolta, li scrive e al primo accesso sposta
// sull'account i dati salvati sul telefono dalla versione precedente dell'app.
// Le scritture non aspettano il server: vanno nella cache di Firestore (persistente, vedi firebase.ts) e partono
// appena c'è rete. Le pagine leggono i segnali di ./dati, che si aggiornano subito anche offline.

const errore = (cosa: string) => (e: unknown) => console.error(cosa, e);

let uid: string | undefined;
let ferma: Unsubscribe[] = [];
/** Dove sta ogni voce: id → mese del documento che la contiene (serve quando una spesa cambia mese o si elimina). */
const posizione = { spese: new Map<string, string>(), saldi: new Map<string, string>() };

const rifUtente = (id: string) => doc(fs, 'utenti', id);
const rifMese = (id: string, k: string) => doc(fs, 'utenti', id, 'mesi', k);

function attivo(): string {
  if (!uid) throw new Error('Accedi per salvare i dati.');
  return uid;
}

/** Scritture raccolte in gruppi (al massimo 500 operazioni per gruppo) e inviate insieme. */
class Scritture {
  private gruppi: WriteBatch[] = [];
  private n = 0;
  private gruppo() {
    if (!this.gruppi.length || this.n >= 400) { this.gruppi.push(writeBatch(fs)); this.n = 0; }
    this.n++;
    return this.gruppi[this.gruppi.length - 1];
  }
  /** Scrive solo i campi indicati (ognuno sostituito per intero), lasciando il resto del documento com'è. */
  campi(ref: DocumentReference, dati: DocumentData, campi: FieldPath[]) { this.gruppo().set(ref, dati, { mergeFields: campi }); }
  togli(ref: DocumentReference, campo: FieldPath) { this.gruppo().update(ref, campo, deleteField()); }
  sostituisci(ref: DocumentReference, dati: DocumentData) { this.gruppo().set(ref, dati); }
  elimina(ref: DocumentReference) { this.gruppo().delete(ref); }
  /** Invia tutto. La promessa si risolve (true) quando il server ha confermato; offline resta in attesa. Non fallisce mai. */
  invia(cosa: string): Promise<boolean> {
    return Promise.all(this.gruppi.map(g => g.commit())).then(() => true, e => { console.error(cosa, e); return false; });
  }
}

// ---------- Ascolto ----------

/** Segue l'account collegato e ne ascolta i dati. Chiamata una volta all'avvio di Firebase. */
export function avvia() {
  onAuthStateChanged(auth, u => {
    if (u?.uid === uid) return;
    ferma.forEach(f => f());
    ferma = [];
    posizione.spese.clear();
    posizione.saldi.clear();
    datiMesi.set(null);
    datiUtente.set(null);
    sincronizzato.set(false);
    modificheInAttesa.set(false);
    uid = u?.uid;
    // Dopo aver cambiato uid: le preferenze tolte non si scrivono sull'account di prima
    if (u) preferenzeDellAccount(u.uid);
    if (u) ascolta(u.uid);
  });
}

function ascolta(id: string) {
  const server = { mesi: false, utente: false }, attesa = { mesi: false, utente: false };
  let avviata = false;
  const controlla = () => {
    modificheInAttesa.set(attesa.mesi || attesa.utente);
    if (avviata || !server.mesi || !server.utente) return;
    avviata = true;
    primoAllineamento(id).catch(errore('Controlli del primo accesso non riusciti')).finally(() => {
      if (uid !== id) return;
      sincronizzato.set(true);
      spostaInCoppia();
    });
  };

  // Su un dispositivo nuovo la cache è vuota: meglio aspettare il server che mostrare un'app vuota.
  // Se il server non risponde (offline), dopo qualche secondo si mostra quello che c'è.
  const daCache = { mesi: false, utente: false };
  setTimeout(() => {
    if (uid !== id) return;
    daCache.mesi = daCache.utente = true;
    ultimoUtente?.();
    ultimiMesi?.();
  }, 4000);
  let ultimoUtente: (() => void) | undefined, ultimiMesi: (() => void) | undefined;

  let testoUtente = '';
  ferma.push(onSnapshot(rifUtente(id), { includeMetadataChanges: true }, snap => {
    if (uid !== id) return;
    attesa.utente = snap.metadata.hasPendingWrites;
    if (!snap.metadata.fromCache) server.utente = true;
    const applica = () => {
      const d = snap.data() ?? {};
      const testo = JSON.stringify([d['categorie'] ?? null, d['preferenze'] ?? null]);
      if (testo === testoUtente && datiUtente()) return;
      testoUtente = testo;
      datiUtente.set({ categorie: leggiCategorie(d['categorie']), ...(d['preferenze'] ? { preferenze: d['preferenze'] } : {}) });
    };
    ultimoUtente = applica;
    if (server.utente || snap.exists() || daCache.utente || datiUtente()) applica();
    controlla();
  }, errore('Lettura dei dati dell\'account non riuscita')));

  ferma.push(onSnapshot(collection(fs, 'utenti', id, 'mesi'), { includeMetadataChanges: true }, snap => {
    if (uid !== id) return;
    attesa.mesi = snap.metadata.hasPendingWrites;
    if (!snap.metadata.fromCache) server.mesi = true;
    const applica = () => {
      const letti = leggiMesi(snap.docs.map(d => ({ id: d.id, dati: d.data() as DocMese })));
      posizione.spese = new Map(letti.spese.map(s => [s.id!, meseDella(s)]));
      posizione.saldi = new Map(letti.saldi.map(r => [r.id!, meseDella(r)]));
      datiMesi.set({ ...letti, documenti: snap.docs.map(d => d.id) });
      if (sincronizzato()) spostaInCoppia();
    };
    ultimiMesi = applica;
    // Cambiano solo i metadati (per esempio il server ha confermato una scrittura): i dati sono gli stessi
    const nuovi = snap.docChanges().length > 0 || !datiMesi();
    if (nuovi && (server.mesi || !snap.empty || daCache.mesi || datiMesi())) applica();
    controlla();
  }, errore('Lettura dei mesi non riuscita')));
}

/**
 * Dopo la prima risposta del server: sposta sull'account i dati rimasti sul telefono dalla versione precedente,
 * dà le categorie iniziali a un account nuovo e allinea le preferenze.
 */
async function primoAllineamento(id: string) {
  const { spostaDalTelefono } = await import('./migrazione');
  await spostaDalTelefono(scriviUnione);
  if (uid !== id) return;
  if (!datiUtente()?.categorie.length) salvaCategorie(CATEGORIE_INIZIALI);
  allineaPreferenze(id);
}

/** Scrive sull'account ciò che arriva dal telefono, senza doppioni (vedi unisci). Si risolve quando il server ha confermato. */
async function scriviUnione(telefono: Istantanea): Promise<{ ok: boolean; arrivati: number }> {
  const id = attivo(), d = datiMesi(), u = datiUtente();
  if (!d || !u) return { ok: false, arrivati: 0 };
  const nuovi = unisci(telefono, { spese: d.spese, saldi: d.saldi, mesi: d.mesi, categorie: u.categorie });
  const s = new Scritture();
  scriviVoci(s, id, 'spese', nuovi.spese);
  scriviVoci(s, id, 'saldi', nuovi.saldi);
  for (const m of nuovi.mesi) scriviMese(s, id, m);
  if (nuovi.categorie.length) scriviCategorie(s, id, nuovi.categorie);
  const ok = await s.invia('Spostamento dei dati sull\'account non riuscito');
  return { ok, arrivati: nuovi.spese.length + nuovi.saldi.length + nuovi.mesi.length };
}

// ---------- Preferenze ----------

const preferenzeLocali = (): Preferenze => ({ nome: nomeUtente(), partner: nomePartner(), tema: tema(), colori: colori(),
                                               ...(modalita() ? { modalita: modalita()! } : {}),
                                               ...(faseFatta('natale') ? { feste: faseFatta('natale') } : {}),
                                               ...(faseFatta('capodanno') ? { capodanno: faseFatta('capodanno') } : {}) });
/** Per confrontare due preferenze senza badare all'ordine dei campi (Firestore li restituisce in ordine alfabetico). */
const testoPreferenze = (p?: Preferenze) => JSON.stringify([p?.nome ?? '', p?.partner ?? '', p?.tema ?? '', p?.colori ?? '', p?.modalita ?? '', p?.feste ?? '', p?.capodanno ?? '']);

/** Al primo allineamento vince l'account (le preferenze vuote non coprono quelle del telefono); poi ogni modifica va sull'account. */
function allineaPreferenze(id: string) {
  const p = datiUtente()?.preferenze;
  if (p) {
    if (p.nome) salvaNomeUtente(p.nome);
    if (p.partner) salvaNomePartner(p.partner);
    if (p.tema === 'auto' || p.tema === 'chiaro' || p.tema === 'scuro') applicaTema(p.tema as Tema);
    coloriDallAccount(p.colori, { feste: p.feste, capodanno: p.capodanno }, new Date().toLocaleDateString('sv-SE'));
    // Chi l'ha già scelta su un altro telefono non se la vede richiedere
    if (modalitaValida(p.modalita)) salvaModalita(p.modalita);
  }
  let scritte = testoPreferenze(p);
  const scrivi = () => {
    if (uid !== id) return;
    const ora = preferenzeLocali(), testo = testoPreferenze(ora);
    if (testo === scritte) return;
    scritte = testo;
    const s = new Scritture();
    s.campi(rifUtente(id), { preferenze: ora, aggiornato: serverTimestamp() }, [new FieldPath('preferenze'), new FieldPath('aggiornato')]);
    s.invia('Preferenze non salvate sull\'account');
  };
  seguiPreferenze(scrivi);
  scrivi();
}

// ---------- Scritture ----------

function scriviVoci<T extends Spesa | Saldo>(s: Scritture, id: string, tabella: 'spese' | 'saldi', voci: T[]): T[] {
  const ora = Date.now();
  return voci.map((v, i) => {
    const vid = v.id || nuovoId(), k = meseDella(v), prima = posizione[tabella].get(vid);
    const creata = v.creata ?? ora + i;
    const dati = tabella === 'spese' ? spesaVersoDoc({ ...(v as Spesa), creata }) : saldoVersoDoc({ ...(v as Saldo), creata });
    s.campi(rifMese(id, k), { [tabella]: { [vid]: dati } }, [new FieldPath(tabella, vid)]);
    // Cambiata la data in un altro mese: la toglie dal documento di prima
    if (prima && prima !== k) s.togli(rifMese(id, prima), new FieldPath(tabella, vid));
    posizione[tabella].set(vid, k);
    return { ...v, id: vid, creata };
  });
}

function scriviMese(s: Scritture, id: string, m: Mese) {
  const { chiave, entrate, speseFisse, risparmio } = m;
  s.campi(rifMese(id, chiave), { impostazioni: { entrate, speseFisse, risparmio } }, [new FieldPath('impostazioni')]);
}

function scriviCategorie(s: Scritture, id: string, c: Categoria[]) {
  s.campi(rifUtente(id), { categorie: Object.fromEntries(c.map(x => [x.id, categoriaVersoDoc(x)])) },
          c.map(x => new FieldPath('categorie', x.id)));
}

export function salvaVoci<T extends Spesa | Saldo>(tabella: 'spese' | 'saldi', voci: T[]): T[] {
  const s = new Scritture();
  const salvate = scriviVoci(s, attivo(), tabella, voci);
  s.invia(tabella === 'spese' ? 'Spesa non salvata sull\'account' : 'Rimborso non salvato sull\'account');
  return salvate;
}

/** Elimina spese o rimborsi dell'account. Restituisce la funzione per rimetterli (stessi id). */
export function eliminaVoci(tabella: 'spese' | 'saldi', voci: (Spesa | Saldo)[]): () => void {
  const id = attivo(), s = new Scritture();
  const via = voci.filter(v => v.id && !v.cloud);
  for (const v of via) {
    s.togli(rifMese(id, posizione[tabella].get(v.id!) ?? meseDella(v)), new FieldPath(tabella, v.id!));
    posizione[tabella].delete(v.id!);
  }
  if (via.length) s.invia('Eliminazione non salvata sull\'account');
  return () => { if (via.length) salvaVoci(tabella, via); };
}

/** C'è sull'account una voce con questo id (cioè non è ancora nella coppia)? */
export const sullAccount = (tabella: 'spese' | 'saldi', id: string) => posizione[tabella].has(id);

export function salvaMese(m: Mese) {
  const s = new Scritture();
  scriviMese(s, attivo(), m);
  s.invia('Impostazioni del mese non salvate sull\'account');
}

export function salvaCategorie(c: Categoria[]) {
  if (!c.length) return;
  const s = new Scritture();
  scriviCategorie(s, attivo(), c);
  s.invia('Categorie non salvate sull\'account');
}

export function eliminaCategoria(cid: string) {
  const s = new Scritture();
  s.togli(rifUtente(attivo()), new FieldPath('categorie', cid));
  s.invia('Categoria non eliminata sull\'account');
}

/** I dati dell'account (senza le spese in comune condivise, che stanno nella coppia). */
function istantanea(): Istantanea {
  const d = datiMesi();
  return { spese: d?.spese ?? [], saldi: d?.saldi ?? [], mesi: d?.mesi ?? [], categorie: categorie() };
}

/**
 * Elimina tutti i dati dell'account (mesi, categorie, preferenze) e la coppia, se l'altra persona non c'è ancora.
 * Le spese in comune di una coppia completa restano all'altra persona. Si risolve quando il server ha confermato:
 * serve la rete, e dopo un po' senza risposta si rinuncia (le scritture partiranno comunque appena possibile).
 */
export async function eliminaDatiAccount() {
  const id = attivo(), s = new Scritture();
  for (const k of datiMesi()?.documenti ?? []) s.elimina(rifMese(id, k));
  s.elimina(rifUtente(id));
  const c = coppia();
  if (c && c.membri.length === 1 && c.membri[0] === id) s.elimina(doc(fs, 'coppie', c.id));
  const tempo = new Promise<boolean>(ok => setTimeout(() => ok(false), 20000));
  if (!(await Promise.race([s.invia('Eliminazione dei dati dell\'account non riuscita'), tempo]))) {
    throw new Error('Eliminazione non riuscita: controlla la connessione e riprova.');
  }
}

/**
 * Sostituisce i dati dell'account (ripristino dopo un annulla, o importazione di un backup).
 * Le spese in comune già condivise nella coppia restano dove sono e non vengono importate di nuovo.
 */
export function ripristina(nuovi: Istantanea): Istantanea {
  const id = attivo(), copia = istantanea(), s = new Scritture();
  const docs = new Map<string, DocMese>();
  const del = (k: string) => docs.get(k) ?? (docs.set(k, {}), docs.get(k)!);
  const ora = Date.now();
  nuovi.spese.filter(v => !v.cloud).forEach((v, i) => {
    (del(meseDella(v)).spese ??= {})[v.id || nuovoId()] = spesaVersoDoc({ ...v, creata: v.creata ?? ora + i });
  });
  nuovi.saldi.filter(v => !v.cloud).forEach((v, i) => {
    (del(meseDella(v)).saldi ??= {})[v.id || nuovoId()] = saldoVersoDoc({ ...v, creata: v.creata ?? ora + i });
  });
  for (const { chiave, entrate, speseFisse, risparmio } of nuovi.mesi) del(chiave).impostazioni = { entrate, speseFisse, risparmio };
  // I mesi che restano vengono riscritti per intero, gli altri eliminati
  for (const k of datiMesi()?.documenti ?? []) if (!docs.has(k)) s.elimina(rifMese(id, k));
  for (const [k, d] of docs) s.sostituisci(rifMese(id, k), d);
  s.campi(rifUtente(id), { categorie: Object.fromEntries(nuovi.categorie.map(c => [c.id, categoriaVersoDoc(c)])) },
          [new FieldPath('categorie')]);
  s.invia('Ripristino non salvato sull\'account');
  return copia;
}

// ---------- Spese in comune rimaste sull'account ----------

/**
 * Spese in comune e rimborsi registrati quando la coppia non era ancora collegata stanno sull'account:
 * appena la condivisione è attiva li sposta nella coppia, con lo stesso id (così due dispositivi che li spostano
 * insieme scrivono lo stesso documento invece di crearne due), e li toglie dall'account nello stesso gruppo di scritture.
 */
export function spostaInCoppia() {
  const c = coppia(), me = uid, d = datiMesi();
  if (!sincronizzato() || !condivisione() || !c || !me || !d) return;
  const altro = c.membri.find(m => m !== me);
  const spese = d.spese.filter(x => x.condivisa);
  if (!altro || (!spese.length && !d.saldi.length)) return;
  const nomi = new Map(categorie().map(x => [x.id, x.nome]));
  const s = new Scritture();
  for (const x of spese) {
    s.sostituisci(doc(fs, 'coppie', c.id, 'spese', x.id!),
                  { ...spesaVersoCloud(x, me, altro, nomi.get(x.categoria) ?? x.categoria), aggiornata: serverTimestamp() });
    s.togli(rifMese(me, meseDella(x)), new FieldPath('spese', x.id!));
  }
  for (const r of d.saldi) {
    const w = saldoVersoCloud(r, me, altro);
    s.sostituisci(doc(fs, 'coppie', c.id, w.coll, r.id!), { ...w.doc, aggiornata: serverTimestamp() });
    s.togli(rifMese(me, meseDella(r)), new FieldPath('saldi', r.id!));
  }
  s.invia('Spostamento delle spese in comune nella coppia non riuscito');
}

