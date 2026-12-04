import { Signal, effect, signal, untracked } from '@angular/core';

/**
 * Segue un numero animandone i cambi (effetto contatore, ease-out).
 * Va creato in un contesto di injection (es. inizializzatore di campo di un componente).
 * Con "riduci movimento" attivo salta direttamente al valore finale.
 */
export function numeroAnimato(sorgente: Signal<number>, durata = 650): Signal<number> {
  const valore = signal(0);
  const ridotto = matchMedia('(prefers-reduced-motion: reduce)').matches;

  effect(onCleanup => {
    const arrivo = sorgente();
    const partenza = untracked(valore);
    if (ridotto || partenza === arrivo) { valore.set(arrivo); return; }

    const t0 = performance.now();
    let raf = requestAnimationFrame(function passo(t) {
      const p = Math.min(1, (t - t0) / durata);
      const e = 1 - Math.pow(1 - p, 3);
      valore.set(p < 1 ? partenza + (arrivo - partenza) * e : arrivo);
      if (p < 1) raf = requestAnimationFrame(passo);
    });
    onCleanup(() => cancelAnimationFrame(raf));
  });

  return valore.asReadonly();
}
