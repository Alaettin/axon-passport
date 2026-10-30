import { useState, useRef, useCallback, useEffect } from 'react';
import { Eingabe, Fehlerhinweis, Flaeche, Knopf } from '../../bausteine/basis';
import { api } from '../../services/api';
import type { Visitor } from '../../types';

interface StepBusinessCardProps {
  identifier: string;
  onComplete: (visitorData: Partial<Visitor>) => void;
}

interface FormData {
  name: string;
  company: string;
  position: string;
  address: string;
  email: string;
  phone: string;
  website: string;
}

const EMPTY_FORM: FormData = {
  name: '',
  company: '',
  position: '',
  address: '',
  email: '',
  phone: '',
  website: '',
};

export default function StepBusinessCard({ identifier, onComplete }: StepBusinessCardProps) {
  const [phase, setPhase] = useState<'capture' | 'processing' | 'edit'>('capture');
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [formData, setFormData] = useState<FormData>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach(t => t.stop());
    streamRef.current = null;
    setCameraReady(false);
  }, []);

  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  async function startCamera() {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }
      setCameraReady(true);
    } catch {
      setError('Kamera konnte nicht gestartet werden.');
    }
  }

  async function capturePhoto() {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(video, 0, 0);

    stopCamera();

    canvas.toBlob(async (blob) => {
      if (!blob) return;

      const preview = URL.createObjectURL(blob);
      setPhotoPreview(preview);
      setPhase('processing');

      try {
        const result = await api.uploadBusinessCard(identifier, blob);
        const ocr = result.ocr;
        setFormData({
          name: ocr.name ?? '',
          company: ocr.company ?? '',
          position: ocr.position ?? '',
          address: ocr.address ?? '',
          email: ocr.email ?? '',
          phone: ocr.phone ?? '',
          website: ocr.website ?? '',
        });
        setPhase('edit');
      } catch (err) {
        console.error('OCR error:', err);
        setError('OCR fehlgeschlagen. Bitte Daten manuell eingeben.');
        setPhase('edit');
      }
    }, 'image/jpeg', 0.85);
  }

  function handleRetake() {
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    setPhotoPreview(null);
    setFormData(EMPTY_FORM);
    setPhase('capture');
    setTimeout(() => startCamera(), 100);
  }

  async function handleSubmit() {
    setSaving(true);
    setError(null);
    try {
      const visitor = await api.updateVisitor(identifier, formData);
      onComplete(visitor);
    } catch (err) {
      console.error('Save error:', err);
      setError('Fehler beim Speichern. Bitte erneut versuchen.');
    } finally {
      setSaving(false);
    }
  }

  function updateField(field: keyof FormData) {
    return (e: React.ChangeEvent<HTMLInputElement>) =>
      setFormData(prev => ({ ...prev, [field]: e.target.value }));
  }

  if (error && phase === 'capture') {
    return (
      <Flaeche className="flex flex-col gap-5 p-6 sm:p-8">
        <Fehlerhinweis>{error}</Fehlerhinweis>
        <Knopf className="self-start max-sm:self-stretch" onClick={() => { setError(null); setPhase('edit'); }}>
          Von Hand eingeben
        </Knopf>
      </Flaeche>
    );
  }

  if (phase === 'capture') {
    return (
      <div className="flex flex-col gap-4">
        <div className="relative aspect-[4/3] overflow-hidden bg-kamera-dunkel">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="h-full w-full object-cover"
            onLoadedMetadata={() => videoRef.current?.play()}
          />
          {!cameraReady && (
            <p className="absolute inset-0 flex items-center justify-center px-6 text-center text-sm text-white/70">
              Visitenkarte fotografieren, die Daten werden danach automatisch ausgelesen.
            </p>
          )}
        </div>
        <canvas ref={canvasRef} className="hidden" />

        <div className="flex flex-wrap justify-end gap-3 max-sm:flex-col-reverse max-sm:[&>*]:w-full">
          <Knopf art="rand" onClick={() => setPhase('edit')}>
            Ohne Foto weiter
          </Knopf>
          {!cameraReady ? (
            <Knopf onClick={startCamera}>Kamera starten</Knopf>
          ) : (
            <Knopf onClick={capturePhoto}>Aufnehmen</Knopf>
          )}
        </div>
      </div>
    );
  }

  if (phase === 'processing') {
    return (
      <Flaeche className="flex flex-col gap-4 p-4 sm:p-6">
        {photoPreview && <img src={photoPreview} alt="Visitenkarte" className="w-full" />}
        <p className="flex items-center gap-2.5 text-sm font-medium text-text-zweit">
          <span aria-hidden="true" className="size-4 animate-spin rounded-full border-2 border-primaer border-t-transparent" />
          Visitenkarte wird ausgelesen …
        </p>
      </Flaeche>
    );
  }

  // Edit phase
  return (
    <div className="flex flex-col gap-4">
      {photoPreview && (
        <Flaeche className="flex items-center gap-4 p-3">
          <img src={photoPreview} alt="Visitenkarte" className="h-16 object-cover" />
          <Knopf art="still" className="h-9 px-3.5 text-[13px]" onClick={handleRetake}>
            Neu fotografieren
          </Knopf>
        </Flaeche>
      )}

      {error && <Fehlerhinweis>{error}</Fehlerhinweis>}

      <Flaeche className="grid gap-4.5 p-6 sm:grid-cols-2 sm:p-8">
        <Eingabe titel="Name" value={formData.name} onChange={updateField('name')} />
        <Eingabe titel="Firma" value={formData.company} onChange={updateField('company')} />
        <Eingabe titel="Position" value={formData.position} onChange={updateField('position')} />
        <Eingabe titel="E-Mail" type="email" value={formData.email} onChange={updateField('email')} />
        <Eingabe titel="Telefon" type="tel" value={formData.phone} onChange={updateField('phone')} />
        <Eingabe titel="Webseite" value={formData.website} onChange={updateField('website')} />
        <Eingabe titel="Adresse" className="sm:col-span-2" value={formData.address} onChange={updateField('address')} />
      </Flaeche>

      <Knopf className="self-end max-sm:self-stretch" onClick={handleSubmit} laedt={saving}>
        Bestätigen und weiter
      </Knopf>
    </div>
  );
}
