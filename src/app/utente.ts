import { signal } from '@angular/core';

// Preferenze salvate sul dispositivo (localStorage) e stato condiviso tra le pagine.
export const CHIAVI_LOCALI = { nome: 'kakebo-nome', vista: 'kakebo-periodo', tema: 'kakebo-tema' } as const;

/** Da aggiornare a ogni pubblicazione: compare in Impostazioni → Info. */
export const VERSIONE_APP = '1.3.0';

// ---------- Nome ----------
export const nomeUtente = signal(localStorage.getItem(CHIAVI_LOCALI.nome) ?? '');

export function salvaNomeUtente(nome: string) {
  if (nome) localStorage.setItem(CHIAVI_LOCALI.nome, nome);
  else localStorage.removeItem(CHIAVI_LOCALI.nome);
  nomeUtente.set(nome);
}

// ---------- Tema ----------
export type Tema = 'auto' | 'chiaro' | 'scuro';
const temaSalvato = localStorage.getItem(CHIAVI_LOCALI.tema);
export const tema = signal<Tema>(temaSalvato === 'chiaro' || temaSalvato === 'scuro' ? temaSalvato : 'auto');

/** Applica il tema al documento: lo stile usa color-scheme + light-dark(). */
export function applicaTema(t: Tema) {
  tema.set(t);
  localStorage.setItem(CHIAVI_LOCALI.tema, t);
  document.documentElement.dataset['tema'] = t;
  const scuro = t === 'scuro' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', scuro ? '#0e0e10' : '#fafaf8');
}