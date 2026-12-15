import { useState } from 'react';
import { Feld, Flaeche, Knopf, Monowert, Ueberschrift, cn } from '../bausteine/basis';

const API_BASE = '/api/connector';

const RESULT_404 = '{\n  "messages": [{\n    "messageType": "Error",\n    "text": "Asset not found",\n    "code": "NOT_FOUND",\n    "correlationId": "5f0c…",\n    "timestamp": "2026-10-30T12:00:00.000Z"\n  }]\n}';

interface Endpoint {
  method: 'GET' | 'POST';
  path: string;
  summary: string;
  description: string;
  responseExample: string;
  errorExample?: { status: string; body: string };
  paramInput?: boolean;
  requestBody?: string;
}

const ENDPOINTS: Endpoint[] = [
  {
    method: 'GET',
    path: '/health',
    summary: 'Erreichbarkeit',
    description: 'Antwortet mit 200 und leerem Körper, solange die Datenbank erreichbar ist. Ohne Anmeldung.',
    responseExample: '(leer)',
  },
  {
    method: 'GET',
    path: '/versions',
    summary: 'Versionen',
    description: 'Version der Spezifikation und der Anwendung.',
    responseExample: '{\n  "spec": { "version": "1.0.0" },\n  "application": { "version": "1.0.0" }\n}',
  },
  {
    method: 'GET',
    path: '/Product/ids',
    summary: 'Alle Besucher-IDs',
    description: 'Liste aller Besucher-IDs, neueste zuerst.',
    responseExample: '["12kjo213asd", "abc456", "xyz789"]',
  },
  {
    method: 'GET',
    path: '/Product/hierarchies',
    summary: 'Hierarchien',
    description: 'Leere Liste, als Platzhalter erlaubt.',
    responseExample: '[]',
  },
  {
    method: 'GET',
    path: '/Product/hierarchy/levels',
    summary: 'Hierarchieebenen',
    description: 'Eine Ebene „Asset“.',
    responseExample: '[\n  { "level": 1, "name": "Asset" }\n]',
  },
  {
    method: 'GET',
    path: '/model',
    summary: 'Datenmodell',
    description: 'Alle Eigenschaften: Besucher, Dokumente (document_<n>), AXON-Dokumente (axon_<n>, immer 50 feste Plätze), Ansprechpartner, AxonCommunity-Mitglieder (axon_community_besucher_<feld>_<n>, immer 50 feste Plätze), Wetter, News. Typ 0 = Eigenschaft, Typ 1 = Dokument.',
    responseExample: '[\n  { "id": "name", "name": "Name", "type": 0 },\n  { "id": "avatar", "name": "Avatar", "type": 1 },\n  { "id": "document_1_file", "name": "Dokument 1 - Datei", "type": 1 },\n  { "id": "axon_1_file", "name": "AXON-Dokument 1 - Datei", "type": 1 },\n  { "id": "contact_1_name", "name": "Ansprechpartner 1 - Name", "type": 0 },\n  { "id": "axon_community_besucher_name_1", "name": "AxonCommunity-Besucher 1 - Name", "type": 0 }\n]',
  },
  {
    method: 'GET',
    path: '/Product/{itemId}/hierarchy',
    summary: 'Hierarchie eines Besuchers',
    description: 'Ebene 1: „Asset“, oder „AxonCommunity“, wenn es beim Besucher angehakt ist.',
    responseExample: '[\n  { "level": 1, "name": "Asset" }\n]',
    errorExample: { status: '404', body: RESULT_404 },
    paramInput: true,
  },
  {
    method: 'POST',
    path: '/Product/{itemId}/values',
    summary: 'Werte eines Besuchers',
    description: 'Leere Listen oder null liefern alle Werte. Bilder kommen direkt als Base64, Dokumente als Ticket mit needsResolve: true, eingelöst über /documents. axon_community meldet "true" oder "false", je nach AxonCommunity-Haken. Jeder Besucher liefert zusätzlich die Stammdaten aller AxonCommunity-Mitglieder ohne Notizen (axon_community_besucher_<feld>_<n>, Felder name, company, position, email, phone, website, address, created_at; n ist der feste Index 1 bis 50 des Mitglieds). AxonCommunity-Mitglieder bekommen zusätzlich alle aktiven AXON-Dokumente an ihrem festen Index (axon_<n>, Ticket axon_doc_<n>), andere Besucher keine; freie Plätze fehlen in der Antwort.',
    responseExample: '[\n  {\n    "propertyId": "name",\n    "value": "Max Mustermann",\n    "valueLanguage": "en",\n    "needsResolve": false\n  },\n  {\n    "propertyId": "avatar",\n    "value": "iVBORw0KGgo…",\n    "valueLanguage": "en",\n    "mimeType": "image/png",\n    "filename": "avatar",\n    "needsResolve": false\n  },\n  {\n    "propertyId": "document_1_file",\n    "value": "doc_1",\n    "valueLanguage": "en",\n    "mimeType": "application/pdf",\n    "filename": "Produktkatalog_2025",\n    "needsResolve": true\n  },\n  {\n    "propertyId": "axon_1_file",\n    "value": "axon_doc_1",\n    "valueLanguage": "en",\n    "mimeType": "application/pdf",\n    "filename": "AXON_Datenblatt",\n    "needsResolve": true\n  }\n]',
    errorExample: { status: '404', body: RESULT_404 },
    paramInput: true,
    requestBody: '{\n  "propertiesWithLanguage": {\n    "languages": [],\n    "propertyIds": []\n  },\n  "propertiesWithoutLanguage": {\n    "propertyIds": []\n  }\n}',
  },
  {
    method: 'POST',
    path: '/Product/{itemId}/documents',
    summary: 'Tickets einlösen',
    description: 'Liefert den Inhalt der angefragten Tickets (doc_<n>, axon_doc_<n>) als Base64. Dateiname und MIME-Typ stimmen mit /values überein.',
    responseExample: '[\n  {\n    "propertyId": "doc_1",\n    "value": "JVBERi0xLjQ…",\n    "valueLanguage": "en",\n    "mimeType": "application/pdf",\n    "filename": "Produktkatalog_2025",\n    "needsResolve": false\n  }\n]',
    errorExample: { status: '404', body: RESULT_404 },
    paramInput: true,
    requestBody: '{\n  "languages": [],\n  "propertyIds": ["doc_1"]\n}',
  },
];

function Code({ children }: { children: string }) {
  return (
    <pre className="overflow-x-auto bg-kamera-dunkel p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap text-white/90">
      {children}
    </pre>
  );
}

function Abschnitt({ titel, children }: { titel: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-[11px] font-semibold tracking-[0.08em] text-text-hinweis uppercase">{titel}</span>
      {children}
    </div>
  );
}

function Methode({ method }: { method: 'GET' | 'POST' }) {
  return (
    <span
      className={cn(
        'inline-flex h-[22px] w-12 shrink-0 items-center justify-center text-[11px] font-bold tracking-wide text-white',
        method === 'GET' ? 'bg-primaer-dunkel' : 'bg-fokus',
      )}
    >
      {method}
    </span>
  );
}

function EndpointCard({ endpoint }: { endpoint: Endpoint }) {
  const [open, setOpen] = useState(false);
  const [itemId, setItemId] = useState('');
  const [body, setBody] = useState(endpoint.requestBody || '');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ status: number; method: string; url: string; body: string } | null>(null);

  async function handleTry() {
    if (endpoint.paramInput && !itemId.trim()) return;
    setLoading(true);
    const path = endpoint.path.replace('{itemId}', encodeURIComponent(itemId));
    const url = API_BASE + path;

    try {
      const opts: RequestInit = endpoint.method === 'POST'
        ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body }
        : {};
      const res = await fetch(url, opts);
      const text = await res.text();
      let formatted = text;
      try { formatted = JSON.stringify(JSON.parse(text), null, 2); } catch {}
      setResult({ status: res.status, method: endpoint.method, url, body: formatted || '(leer)' });
    } catch (err) {
      setResult({ status: 0, method: endpoint.method, url, body: `Anfrage fehlgeschlagen: ${(err as Error).message}` });
    } finally {
      setLoading(false);
    }
  }

  return (
    <li className="border-t border-linie">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex w-full items-center gap-3 px-5 py-3.5 text-left hover:bg-grund sm:px-6"
      >
        <Methode method={endpoint.method} />
        <code className="min-w-0 truncate font-mono text-sm font-semibold">{endpoint.path}</code>
        <span className="ml-auto hidden text-[13px] text-text-hinweis sm:inline">{endpoint.summary}</span>
        <span aria-hidden="true" className={cn('text-xs text-text-hinweis transition-transform', open && 'rotate-180')}>▾</span>
      </button>

      {open && (
        <div className="flex flex-col gap-4 border-t border-linie bg-grund/50 px-5 py-5 sm:px-6">
          <p className="text-[15px] text-text-zweit">{endpoint.description}</p>

          {endpoint.requestBody && (
            <Abschnitt titel="Request Body"><Code>{endpoint.requestBody}</Code></Abschnitt>
          )}
          <Abschnitt titel="Antwort 200"><Code>{endpoint.responseExample}</Code></Abschnitt>
          {endpoint.errorExample && (
            <Abschnitt titel={`Fehler ${endpoint.errorExample.status}`}><Code>{endpoint.errorExample.body}</Code></Abschnitt>
          )}

          <div className="flex flex-col gap-3 border-t border-linie pt-4">
            {endpoint.paramInput && (
              <label className="flex flex-col gap-2 text-[13px] font-semibold sm:max-w-xs">
                Item ID
                <Feld value={itemId} onChange={(e) => setItemId(e.target.value)} placeholder="Besucher-ID" className="font-mono" />
              </label>
            )}
            {endpoint.requestBody && (
              <label className="flex flex-col gap-2 text-[13px] font-semibold">
                Request Body
                <textarea
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  rows={6}
                  className="w-full resize-y rounded-none border border-linie-feld bg-flaeche px-3 py-2 font-mono text-xs font-normal"
                />
              </label>
            )}
            <Knopf className="self-start" onClick={handleTry} laedt={loading} disabled={endpoint.paramInput && !itemId.trim()}>
              Testen
            </Knopf>

            {result && (
              <div className="flex flex-col">
                <div className="flex flex-wrap items-center gap-2 bg-flaeche px-3 py-2 shadow-flaeche">
                  <span
                    className={cn(
                      'inline-flex h-[22px] items-center px-2 text-[11px] font-bold text-white',
                      result.status >= 200 && result.status < 300 ? 'bg-primaer-dunkel' : 'bg-fehler',
                    )}
                  >
                    {result.status || 'ERR'}
                  </span>
                  <code className="min-w-0 truncate font-mono text-xs text-text-hinweis">{result.method} {result.url}</code>
                </div>
                <Code>{result.body}</Code>
              </div>
            )}
          </div>
        </div>
      )}
    </li>
  );
}

export default function ApiDocs() {
  const baseUrl = window.location.origin + API_BASE + '/';

  return (
    <>
      <div className="flex flex-col gap-2">
        <Ueberschrift>Connector-API</Ueberschrift>
        <p className="text-[15px] text-text-zweit">
          DTI Connector, Spezifikation 1.0.0. Alle Endpunkte sind öffentlich, ohne Anmeldung.
        </p>
      </div>

      <Flaeche className="p-6 sm:p-8">
        <Abschnitt titel="Basis-URL">
          <span className="min-w-0 break-all"><Monowert wert={baseUrl} /></span>
        </Abschnitt>
      </Flaeche>

      <Flaeche>
        <h2 className="px-5 py-4 text-lg font-bold sm:px-6">Endpunkte</h2>
        <ul>
          {ENDPOINTS.map((ep) => (
            <EndpointCard key={ep.path} endpoint={ep} />
          ))}
        </ul>
      </Flaeche>
    </>
  );
}
