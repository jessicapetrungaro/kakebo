import { computed, signal } from '@angular/core';
import { account } from './account';

// Profilo admin: chi vede il pannello Prove in Impostazioni (vedi prove.component.ts).
// Il pannello agisce solo su questo telefono e sui propri dati, quindi basta un controllo nell'app.

/** uid degli account admin (Firebase console → Authentication, oppure il pannello Prove in locale lo mostra). */
const UID_ADMIN: readonly string[] = ['37miAq8iRwUh9GZDczyAVnG6rIi2'];

/** Admin: uno degli account qui sopra, oppure chiunque in locale (localhost). */
export const admin = computed(() => location.hostname === 'localhost' || UID_ADMIN.includes(account()?.uid ?? ''));

/** Mostra di nuovo la scelta della modalità senza cancellare quella salvata (vedi app.ts). */
export const rivediModalita = signal(false);
