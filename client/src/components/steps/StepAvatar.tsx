import { useState } from 'react';
import { Fehlerhinweis, Flaeche, Knopf, cn } from '../../bausteine/basis';
import { api } from '../../services/api';

interface StepAvatarProps {
  identifier: string;
  onComplete: (avatarUrl: string) => void;
}

interface ConfigCategory {
  key: string;
  label: string;
  options: { label: string; value: string }[];
}

const AVATAR_CONFIG: ConfigCategory[] = [
  {
    key: 'gender',
    label: 'Geschlecht',
    options: [
      { label: 'Männlich', value: 'male person' },
      { label: 'Weiblich', value: 'female person' },
      { label: 'Divers', value: 'person with androgynous appearance' },
    ],
  },
  {
    key: 'age',
    label: 'Alter',
    options: [
      { label: '20-30', value: 'young adult in their twenties' },
      { label: '30-40', value: 'adult in their thirties' },
      { label: '40-50', value: 'adult in their forties' },
      { label: '50-60', value: 'mature adult in their fifties' },
      { label: '60+', value: 'senior person in their sixties or older' },
    ],
  },
  {
    key: 'hair_style',
    label: 'Frisur',
    options: [
      { label: 'Kurz', value: 'short hair' },
      { label: 'Mittellang', value: 'medium-length hair' },
      { label: 'Lang', value: 'long hair' },
      { label: 'Locken', value: 'curly hair' },
      { label: 'Zurückgekämmt', value: 'slicked-back hair' },
      { label: 'Glatze', value: 'bald head, no hair' },
    ],
  },
  {
    key: 'hair_color',
    label: 'Haarfarbe',
    options: [
      { label: 'Blond', value: 'blonde hair' },
      { label: 'Braun', value: 'brown hair' },
      { label: 'Schwarz', value: 'black hair' },
      { label: 'Rot', value: 'red hair' },
      { label: 'Grau / Weiß', value: 'gray or white hair' },
    ],
  },
  {
    key: 'face_shape',
    label: 'Gesichtsform',
    options: [
      { label: 'Oval', value: 'oval face shape' },
      { label: 'Rund', value: 'round face shape' },
      { label: 'Eckig', value: 'square jawline' },
      { label: 'Schmal', value: 'slim, narrow face' },
    ],
  },
  {
    key: 'facial_hair',
    label: 'Bart',
    options: [
      { label: 'Kein Bart', value: 'clean-shaven, no facial hair' },
      { label: 'Dreitagebart', value: 'stubble beard' },
      { label: 'Vollbart', value: 'full beard' },
      { label: 'Schnurrbart', value: 'mustache' },
      { label: 'Kinnbart', value: 'goatee' },
    ],
  },
  {
    key: 'glasses',
    label: 'Brille',
    options: [
      { label: 'Keine Brille', value: 'no glasses' },
      { label: 'Brille', value: 'wearing glasses' },
      { label: 'Sonnenbrille', value: 'wearing sunglasses' },
    ],
  },
  {
    key: 'eye_color',
    label: 'Augenfarbe',
    options: [
      { label: 'Braun', value: 'brown eyes' },
      { label: 'Blau', value: 'blue eyes' },
      { label: 'Grün', value: 'green eyes' },
      { label: 'Grau', value: 'gray eyes' },
      { label: 'Bernstein', value: 'amber eyes' },
    ],
  },
  {
    key: 'clothing',
    label: 'Kleidung',
    options: [
      { label: 'Anzug & Krawatte', value: 'wearing a professional suit and tie' },
      { label: 'Business Casual', value: 'wearing business casual clothing, button shirt' },
      { label: 'Hemd', value: 'wearing a dress shirt' },
      { label: 'Polo-Shirt', value: 'wearing a polo shirt' },
      { label: 'T-Shirt', value: 'wearing a casual t-shirt' },
      { label: 'Bluse', value: 'wearing a blouse' },
    ],
  },
  {
    key: 'build',
    label: 'Statur',
    options: [
      { label: 'Schlank', value: 'slim build' },
      { label: 'Normal', value: 'average build' },
      { label: 'Kräftig', value: 'stocky, broad-shouldered build' },
      { label: 'Sportlich', value: 'athletic, fit build' },
    ],
  },
];

export default function StepAvatar({ identifier, onComplete }: StepAvatarProps) {
  const [selections, setSelections] = useState<Record<string, string>>(() => {
    const defaults: Record<string, string> = {};
    for (const cat of AVATAR_CONFIG) {
      defaults[cat.key] = cat.options[0].value;
    }
    return defaults;
  });
  const [freeText, setFreeText] = useState('');
  const [generating, setGenerating] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function selectOption(categoryKey: string, value: string) {
    setSelections(prev => ({ ...prev, [categoryKey]: value }));
  }

  async function handleGenerate() {
    setGenerating(true);
    setError(null);
    try {
      const result = await api.generateAvatar(identifier, selections, freeText);
      // Cache-bust: append timestamp so browser reloads the image
      setAvatarUrl(`${result.avatarUrl}?t=${Date.now()}`);
      // Scroll to top to show the avatar
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      console.error('Avatar generation error:', err);
      // Die Meldung des Servers nennt die Ursache, z. B. ein stillgelegtes Modell.
      setError(err instanceof Error && err.message ? err.message : 'Avatar-Erzeugung fehlgeschlagen. Bitte erneut versuchen.');
    } finally {
      setGenerating(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {error && <Fehlerhinweis>{error}</Fehlerhinweis>}

      {avatarUrl && (
        <Flaeche className="flex justify-center p-5">
          <img src={avatarUrl} alt="Generierter Avatar" className="w-full max-w-xs" />
        </Flaeche>
      )}

      {/* Konfigurator: eine Flaeche, je Merkmal eine Reihe runder Auswahlknoepfe. */}
      <Flaeche>
        <h2 className="px-5 py-4 text-lg font-bold sm:px-6">Avatar gestalten</h2>
        {AVATAR_CONFIG.map(category => (
          <div key={category.key} role="group" aria-label={category.label} className="flex flex-col gap-2.5 border-t border-linie px-6 py-4 sm:px-8">
            <h3 className="text-[11px] font-semibold tracking-[0.08em] text-text-hinweis uppercase">{category.label}</h3>
            <div className="flex flex-wrap gap-2">
              {category.options.map(opt => {
                const isSelected = selections[category.key] === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => selectOption(category.key, opt.value)}
                    className={cn(
                      'h-9 rounded-full px-4 text-sm font-semibold transition-colors',
                      isSelected
                        ? 'bg-text text-white'
                        : 'border border-linie-feld bg-flaeche text-text-zweit hover:border-text hover:text-text',
                    )}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        ))}

        <label className="flex flex-col gap-2.5 border-t border-linie px-6 py-4 sm:px-8">
          <span className="text-[11px] font-semibold tracking-[0.08em] text-text-hinweis uppercase">Besonderheiten</span>
          <textarea
            value={freeText}
            onChange={(e) => setFreeText(e.target.value)}
            placeholder="z. B. Sommersprossen, markantes Kinn, freundliches Lächeln"
            rows={2}
            className="w-full resize-none rounded-none border border-linie-feld bg-flaeche px-3 py-2.5 text-[15px] text-text placeholder:text-text-hinweis"
          />
        </label>
      </Flaeche>

      <div className="flex flex-wrap justify-end gap-3 max-sm:flex-col-reverse max-sm:[&>*]:w-full">
        {avatarUrl ? (
          <>
            <Knopf art="rand" onClick={handleGenerate} laedt={generating}>
              Neu generieren
            </Knopf>
            <Knopf onClick={() => onComplete(avatarUrl)}>Weiter</Knopf>
          </>
        ) : (
          <>
            <Knopf art="rand" onClick={() => onComplete('')}>
              Ohne Avatar weiter
            </Knopf>
            <Knopf onClick={handleGenerate} laedt={generating}>
              {generating ? 'Avatar wird erzeugt …' : 'Avatar generieren'}
            </Knopf>
          </>
        )}
      </div>
    </div>
  );
}
