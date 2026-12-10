import { DestroyRef, ElementRef, afterNextRender, inject } from '@angular/core';

/**
 * Fa scendere dall'alto il div `.scende` del componente (la pallina delle feste) la prima volta che il componente
 * diventa visibile sullo schermo: dopo la schermata di avvio, o quando si apre il suo tab.
 * Con un'animazione CSS su iPhone Safari la discesa non partiva (la pallina compariva già al suo posto):
 * qui la fa partire il codice, con le Web Animations, solo quando la pallina si vede davvero.
 * Si guarda l'elemento del componente, che sta fermo al suo posto: `.scende`, spostato in alto, è tagliato dalla card
 * e non risulterebbe mai visibile. Il componente ha la classe `in-alto` (il CSS tiene `.scende` sopra la card):
 * la discesa la copre e, finita, resta sull'ultimo fotogramma. Con "riduci movimento", o dove mancano le API (test),
 * la classe si toglie subito e la pallina è al suo posto. Va chiamata nel costruttore.
 */
export function scendiQuandoVisibile(da: number, ritardo = 300) {
  const el: HTMLElement = inject(ElementRef).nativeElement;
  const distrutto = inject(DestroyRef);
  el.classList.add('in-alto');

  afterNextRender(() => {
    const scende = el.querySelector<HTMLElement>('.scende');
    if (!scende?.animate || typeof IntersectionObserver === 'undefined'
        || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      el.classList.remove('in-alto');
      return;
    }
    const osserva = new IntersectionObserver(voci => {
      if (!voci.some(v => v.isIntersecting)) return;
      osserva.disconnect();
      // Finita, l'animazione resta ferma sull'ultimo fotogramma (fill): toglierla e passare al CSS
      // su iPhone faceva sparire la pallina per un istante
      scende.animate(
        [{ transform: `translateY(-${da}px)` }, { transform: 'translateY(0)' }],
        { duration: 1100, delay: ritardo, easing: 'cubic-bezier(.3,1.35,.5,1)', fill: 'both' },
      );
    });
    osserva.observe(el);
    distrutto.onDestroy(() => osserva.disconnect());
  });
}
