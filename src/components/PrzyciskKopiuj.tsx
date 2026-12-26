import { useEffect, useState } from 'react';
import { opisDoSchowka } from '../domain/historia';
import type { Przeliczenie } from '../domain/types';

interface Props {
  przeliczenie: Przeliczenie;
  className: string;
  disabled?: boolean;
}

/**
 * „Kopiuj opis” — wspólny dla wyniku i historii, żeby oba kopiowały to samo.
 *
 * Schowek bywa zablokowany przez politykę przeglądarki. Bez komunikatu
 * kliknięcie wyglądało wtedy tak samo jak udane, a w opis dowodu trafiało to,
 * co było w schowku wcześniej.
 */
export function PrzyciskKopiuj({ przeliczenie, className, disabled }: Props) {
  // Obiekt, a nie sama flaga: kolejne kliknięcie odlicza czas od nowa.
  const [stan, setStan] = useState<{ udane: boolean } | null>(null);

  useEffect(() => {
    if (!stan) return;
    const zegar = window.setTimeout(() => setStan(null), stan.udane ? 2000 : 6000);
    return () => window.clearTimeout(zegar);
  }, [stan]);

  async function kopiuj() {
    try {
      await navigator.clipboard.writeText(opisDoSchowka(przeliczenie));
      setStan({ udane: true });
    } catch {
      setStan({ udane: false });
    }
  }

  return (
    <>
      <button
        type="button"
        className={className}
        disabled={disabled}
        onClick={() => void kopiuj()}
        title="Kopiuje opis gotowy do wklejenia na dowód"
      >
        {stan?.udane ? 'Skopiowano' : 'Kopiuj opis'}
      </button>
      {stan && !stan.udane ? (
        <span className="kopiuj-blad" role="alert">
          Nie udało się skopiować.
        </span>
      ) : null}
    </>
  );
}
