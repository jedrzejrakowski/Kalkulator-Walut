import { useEffect, useRef } from 'react';

/** Jak długo można cofnąć usunięcie. */
const CZAS = 8000;

interface Props {
  onCofnij: () => void;
  onKoniec: () => void;
}

/**
 * „Usunięto. Cofnij” na dole ekranu, niezależnie od przewinięcia listy.
 *
 * Usunięty wiersz zabiera ze sobą fokus, więc od razu przejmuje go „Cofnij”:
 * z klawiatury wystarczy wtedy Enter. Kolejne usunięcie montuje komunikat od
 * nowa (`key` w App), więc czas liczy się od początku.
 */
export function KomunikatCofnij({ onCofnij, onKoniec }: Props) {
  const przycisk = useRef<HTMLButtonElement>(null);
  const koniec = useRef(onKoniec);
  useEffect(() => {
    koniec.current = onKoniec;
  });

  useEffect(() => {
    przycisk.current?.focus({ preventScroll: true });
    const zegar = window.setTimeout(() => {
      const mialFokus = document.activeElement === przycisk.current;
      koniec.current();
      // Bez tego fokus spadłby na początek strony; lista nie może przy tym skoczyć.
      if (mialFokus) document.querySelector<HTMLElement>('.kol-historia h2')?.focus({ preventScroll: true });
    }, CZAS);
    return () => window.clearTimeout(zegar);
  }, []);

  return (
    <div className="cofnij">
      <span>Usunięto.</span>{' '}
      <button type="button" ref={przycisk} onClick={onCofnij}>
        Cofnij
      </button>
    </div>
  );
}
