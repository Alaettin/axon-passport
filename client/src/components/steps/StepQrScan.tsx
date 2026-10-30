import { useState, useEffect, useRef, useCallback } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Eingabe, Fehlerhinweis, Flaeche, Knopf, cn } from '../../bausteine/basis';
import { api } from '../../services/api';
import type { Visitor } from '../../types';

interface StepQrScanProps {
  onComplete: (identifier: string) => void;
}

export default function StepQrScan({ onComplete }: StepQrScanProps) {
  const [mode, setMode] = useState<'scan' | 'manual'>('manual');
  const [manualInput, setManualInput] = useState('');
  const [checking, setChecking] = useState(false);
  const [existingVisitor, setExistingVisitor] = useState<Partial<Visitor> | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [confirmedId, setConfirmedId] = useState<string | null>(null);
  const [scannedRaw, setScannedRaw] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const scanningRef = useRef(false);
  const scannerDivId = 'qr-reader';

  const stopScanner = useCallback(async () => {
    const scanner = scannerRef.current;
    if (scanner && scanningRef.current) {
      try {
        await scanner.stop();
      } catch {
        // Already stopped, ignore
      }
      scanningRef.current = false;
    }
  }, []);

  useEffect(() => {
    if (mode !== 'scan') return;

    let cancelled = false;

    // Small delay to ensure the DOM element exists
    const timer = setTimeout(async () => {
      if (cancelled) return;

      const scanner = new Html5Qrcode(scannerDivId);
      scannerRef.current = scanner;

      try {
        await scanner.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 250, height: 250 } },
          (decodedText) => {
            stopScanner();
            handleScannedValue(decodedText);
          },
          undefined
        );
        scanningRef.current = true;
      } catch (err) {
        console.error('QR Scanner start error:', err);
        if (!cancelled) {
          setError('Kamera nicht verfügbar. Bitte manuelle Eingabe nutzen.');
        }
      }
    }, 200);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      stopScanner();
    };
  }, [mode, stopScanner]);

  function extractIdentifier(value: string): string {
    try {
      const url = new URL(value);
      const parts = url.pathname.split('/').filter(Boolean);
      return parts[parts.length - 1] || value;
    } catch {
      return value.trim();
    }
  }

  async function handleScannedValue(value: string) {
    const id = extractIdentifier(value);
    if (!id) return;
    await checkIdentifier(id, value);
  }

  async function checkIdentifier(id: string, raw?: string) {
    setChecking(true);
    setError(null);
    try {
      const result = await api.checkVisitor(id);
      if (result.exists && result.visitor) {
        setExistingVisitor(result.visitor);
        setPendingId(id);
        setScannedRaw(raw ?? id);
      } else {
        setConfirmedId(id);
        setScannedRaw(raw ?? id);
      }
    } catch (err) {
      setError('Fehler bei der Prüfung. Bitte erneut versuchen.');
      console.error(err);
    } finally {
      setChecking(false);
    }
  }

  async function confirmVisitor(id: string) {
    setChecking(true);
    try {
      await api.createVisitor(id);
      onComplete(id);
    } catch (err) {
      setError('Fehler beim Anlegen. Bitte erneut versuchen.');
      console.error(err);
    } finally {
      setChecking(false);
    }
  }

  function handleOverwrite() {
    if (pendingId) {
      setExistingVisitor(null);
      setPendingId(null);
      setConfirmedId(pendingId);
    }
  }

  function handleCancel() {
    setExistingVisitor(null);
    setPendingId(null);
  }

  // Confirmation screen
  if (confirmedId && scannedRaw) {
    // Build display: show full raw value with identifier highlighted
    const raw = scannedRaw;
    const idStart = raw.lastIndexOf(confirmedId);
    const hasContext = idStart > 0 && raw !== confirmedId;

    return (
      <Flaeche className="flex flex-col gap-5 p-6 sm:p-8">
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-semibold tracking-[0.14em] text-primaer-dunkel uppercase">Erkannt</span>
          <h2 className="text-2xl font-bold tracking-[-0.01em]">Identifier prüfen</h2>
        </div>
        <p className="font-mono text-sm break-all text-text-zweit">
          {hasContext ? (
            <>
              {raw.substring(0, idStart)}
              <span className="font-semibold text-primaer-dunkel">{confirmedId}</span>
              {raw.substring(idStart + confirmedId.length)}
            </>
          ) : (
            <span className="text-xl font-semibold text-primaer-dunkel">{confirmedId}</span>
          )}
        </p>
        <div className="flex flex-wrap justify-end gap-3 max-sm:[&>*]:flex-1">
          <Knopf art="rand" onClick={() => { setConfirmedId(null); setScannedRaw(null); }}>
            Zurück
          </Knopf>
          <Knopf onClick={() => confirmVisitor(confirmedId)} laedt={checking}>
            Weiter
          </Knopf>
        </div>
      </Flaeche>
    );
  }

  // Overwrite warning
  if (existingVisitor && pendingId) {
    return (
      <Flaeche className="flex flex-col gap-5 p-6 sm:p-8">
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-semibold tracking-[0.14em] text-fehler uppercase">Bereits erfasst</span>
          <h2 className="text-2xl font-bold tracking-[-0.01em]">{existingVisitor.name || pendingId}</h2>
          {existingVisitor.company && <p className="text-[15px] text-text-zweit">{existingVisitor.company}</p>}
        </div>
        <p className="text-[15px] text-text-zweit">
          Dieser Besucher ist schon erfasst. Beim Überschreiben werden seine Daten neu aufgenommen.
        </p>
        <div className="flex flex-wrap justify-end gap-3 max-sm:[&>*]:flex-1">
          <Knopf art="rand" onClick={handleCancel}>
            Abbrechen
          </Knopf>
          <Knopf art="gefahr" onClick={handleOverwrite} laedt={checking}>
            Überschreiben
          </Knopf>
        </div>
      </Flaeche>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Umschalter wie die Segment-Umschalter der NAMUR-App: rund, aktiv gefuellt. */}
      <div role="group" aria-label="Eingabeart" className="flex self-start rounded-full border border-linie-feld bg-flaeche p-1">
        {([
          ['scan', 'QR-Scan'],
          ['manual', 'Von Hand'],
        ] as const).map(([m, text]) => (
          <button
            key={m}
            type="button"
            aria-pressed={mode === m}
            onClick={() => {
              if (m === 'manual') stopScanner();
              setError(null);
              setMode(m);
            }}
            className={cn(
              'h-9 rounded-full px-5 text-sm font-semibold transition-colors',
              mode === m ? 'bg-text text-white' : 'text-text-hinweis hover:text-text',
            )}
          >
            {text}
          </button>
        ))}
      </div>

      {error && <Fehlerhinweis>{error}</Fehlerhinweis>}

      {mode === 'scan' ? (
        <div className="flex flex-col gap-3 bg-kamera-dunkel p-4 sm:p-6">
          <div id={scannerDivId} className="w-full overflow-hidden" />
          <p className="text-center text-sm text-white/70">QR-Code in den Rahmen halten</p>
        </div>
      ) : (
        <Flaeche className="p-6 sm:p-8">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (manualInput.trim()) checkIdentifier(manualInput.trim());
            }}
            className="flex flex-col gap-5"
          >
            <Eingabe
              titel="Identifier"
              placeholder="z. B. 12kjo213asd"
              value={manualInput}
              onChange={(e) => setManualInput(e.target.value)}
              className="[&_input]:font-mono"
              autoFocus
            />
            <Knopf type="submit" className="self-end max-sm:self-stretch" laedt={checking} disabled={!manualInput.trim()}>
              Prüfen und weiter
            </Knopf>
          </form>
        </Flaeche>
      )}
    </div>
  );
}
