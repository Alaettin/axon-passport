import { useState, useEffect } from 'react';
import { Eingabe, Fehlerhinweis, Flaeche, Knopf, Ueberschrift, Zustand } from '../../bausteine/basis';
import { api } from '../../services/api';

export default function AdminSettings() {
  const [ocrTimeout, setOcrTimeout] = useState('30');
  const [avatarTimeout, setAvatarTimeout] = useState('60');
  const [downloadTimeout, setDownloadTimeout] = useState('30');
  const [weatherCache, setWeatherCache] = useState('30');
  const [newsCache, setNewsCache] = useState('30');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.adminGetSettings()
      .then(result => {
        const s = result.settings;
        if (s.ocr_timeout) setOcrTimeout(s.ocr_timeout);
        if (s.avatar_timeout) setAvatarTimeout(s.avatar_timeout);
        if (s.avatar_download_timeout) setDownloadTimeout(s.avatar_download_timeout);
        if (s.weather_cache_minutes) setWeatherCache(s.weather_cache_minutes);
        if (s.news_cache_minutes) setNewsCache(s.news_cache_minutes);
      })
      .catch(err => {
        console.error(err);
        setError('Fehler beim Laden der Einstellungen.');
      })
      .finally(() => setLoading(false));
  }, []);

  async function handleSave() {
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      await api.adminUpdateSettings({
        ocr_timeout: ocrTimeout,
        avatar_timeout: avatarTimeout,
        avatar_download_timeout: downloadTimeout,
        weather_cache_minutes: weatherCache,
        news_cache_minutes: newsCache,
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (err) {
      console.error(err);
      setError('Fehler beim Speichern.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Ueberschrift>Einstellungen</Ueberschrift>

      {error && <Fehlerhinweis>{error}</Fehlerhinweis>}

      <Zustand laedt={loading} fehler={null}>
        <Flaeche>
          <h2 className="px-6 py-4 text-lg font-bold sm:px-8">Zeitlimits in Sekunden</h2>
          <div className="grid gap-4.5 border-t border-linie p-6 sm:grid-cols-3 sm:px-8">
            <Eingabe titel="Visitenkarte auslesen" type="number" min="5" max="120" value={ocrTimeout}
              onChange={(e) => setOcrTimeout(e.target.value)} hinweis="Wartezeit für die Texterkennung" />
            <Eingabe titel="Avatar erzeugen" type="number" min="10" max="300" value={avatarTimeout}
              onChange={(e) => setAvatarTimeout(e.target.value)} hinweis="Wartezeit für die Bilderzeugung" />
            <Eingabe titel="Avatar herunterladen" type="number" min="5" max="120" value={downloadTimeout}
              onChange={(e) => setDownloadTimeout(e.target.value)} hinweis="Wartezeit für den Download des Bildes" />
          </div>
        </Flaeche>

        <Flaeche>
          <h2 className="px-6 py-4 text-lg font-bold sm:px-8">Wetter und News, Zwischenspeicher in Minuten</h2>
          <div className="grid gap-4.5 border-t border-linie p-6 sm:grid-cols-3 sm:px-8">
            <Eingabe titel="Wetter" type="number" min="1" max="1440" value={weatherCache}
              onChange={(e) => setWeatherCache(e.target.value)} hinweis="Je Adresse" />
            <Eingabe titel="News" type="number" min="1" max="1440" value={newsCache}
              onChange={(e) => setNewsCache(e.target.value)} hinweis="Je Standort" />
          </div>
        </Flaeche>

        <div className="flex flex-wrap items-center justify-end gap-4">
          {/* role="status" meldet die Bestaetigung auch Bildschirmlesern. */}
          <span role="status" className="text-sm font-semibold text-primaer-dunkel">
            {saved && 'Einstellungen gespeichert.'}
          </span>
          <Knopf className="max-sm:w-full" onClick={handleSave} laedt={saving}>Speichern</Knopf>
        </div>
      </Zustand>
    </>
  );
}
