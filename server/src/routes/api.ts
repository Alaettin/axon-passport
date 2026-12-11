import { Router, type Response } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { getDb } from '../db/index.js';
import { getWeatherForAddress, extractCity } from '../services/weather.js';
import { getNewsForCity } from '../services/news.js';

const router = Router();
const API_BASE = '/api/connector';
const SPEC_VERSION = '1.0.0';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APP_VERSION: string = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, '../../package.json'), 'utf8'),
).version;

function resultToObjects(result: { columns: string[]; values: unknown[][] }[]): Record<string, unknown>[] {
  if (result.length === 0) return [];
  const { columns, values } = result[0];
  return values.map(row => Object.fromEntries(columns.map((col, i) => [col, row[i]])));
}

// Error response as spec `Result`
function fail(res: Response, status: number, text: string, code: string, err?: unknown): void {
  const correlationId = crypto.randomUUID();
  if (err) console.error(`API ${code} [${correlationId}]:`, err);
  res.status(status).json({
    messages: [{ messageType: 'Error', text, code, correlationId, timestamp: new Date().toISOString() }],
  });
}

// Spec: filename only [A-Za-z0-9_-], extension is derived from mimeType
function safeFilename(name: string): string {
  const base = name.replace(/\.[^.]*$/, '').replace(/[^A-Za-z0-9_-]+/g, '_').replace(/^_+|_+$/g, '');
  return (base || 'document').slice(0, 100);
}

function mimeFor(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  return ext === '.pdf' ? 'application/pdf'
    : ext === '.docx' ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    : ext === '.xlsx' ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    : 'application/octet-stream';
}

// Zwei Dokumentenarten in einer Tabelle: normale (document_<n>, Ticket doc_<n>) und
// AXON-Dokumente (axon_<n>, Ticket axon_doc_<n>), jeweils eigene Zaehlung ab 1.
const IST_AXON = "COALESCE(d.axon, '') = '1'";
const assignedDocsSql = (axon: boolean) => `SELECT d.id, d.name, d.category, d.file_path FROM documents d
  JOIN visitor_documents vd ON d.id = vd.document_id
  WHERE vd.visitor_id = ? AND ${axon ? IST_AXON : `NOT ${IST_AXON}`} ORDER BY d.sort_order, d.name`;
const ARTEN = [
  { axon: false, praefix: (n: number) => `document_${n}`, ticket: (n: number) => `doc_${n}`, label: 'Dokument' },
  { axon: true, praefix: (n: number) => `axon_${n}`, ticket: (n: number) => `axon_doc_${n}`, label: 'AXON-Dokument' },
];

// Stammdaten aller Besucher mit AxonCommunity-Flag, bei jedem Besucher mitgeliefert als
// axon_community_besucher_<feld>_<n>. Notizen bleiben draussen. Sortiert nach Erfassung,
// damit die Nummern stabil bleiben, wenn neue Mitglieder dazukommen.
const COMMUNITY_FELDER = [
  { id: 'name', label: 'Name' },
  { id: 'company', label: 'Firma' },
  { id: 'position', label: 'Position' },
  { id: 'email', label: 'E-Mail' },
  { id: 'phone', label: 'Telefon' },
  { id: 'website', label: 'Website' },
  { id: 'address', label: 'Adresse' },
  { id: 'created_at', label: 'Erfasst am' },
];
const COMMUNITY_SQL = `SELECT ${COMMUNITY_FELDER.map(f => f.id).join(', ')} FROM visitors
  WHERE axon_community = '1' ORDER BY created_at, id`;
const communityId = (feld: string, n: number) => `axon_community_besucher_${feld}_${n}`;

// 0. GET /health: anonym, 200 wenn die DB erreichbar ist
router.get(`${API_BASE}/health`, async (_req, res) => {
  try {
    const db = await getDb();
    db.exec('SELECT 1');
    res.status(200).end();
  } catch (err) {
    fail(res, 500, 'Database unavailable', 'DB_UNAVAILABLE', err);
  }
});

// 0b. GET /versions
router.get(`${API_BASE}/versions`, (_req, res) => {
  res.json({ spec: { version: SPEC_VERSION }, application: { version: APP_VERSION } });
});

// 1. GET /Product/ids — Alle Besucher-Identifier
router.get(`${API_BASE}/Product/ids`, async (_req, res) => {
  try {
    const db = await getDb();
    const result = db.exec('SELECT id FROM visitors ORDER BY created_at DESC');
    const ids = result.length > 0 ? result[0].values.map(r => r[0]) : [];
    res.json(ids);
  } catch (err) {
    fail(res, 500, 'Internal server error', 'INTERNAL', err);
  }
});

// 2. GET /Product/hierarchies — Leer (reserved)
router.get(`${API_BASE}/Product/hierarchies`, (_req, res) => {
  res.json([]);
});

// 3. GET /Product/hierarchy/levels — Ein Level "Asset"
router.get(`${API_BASE}/Product/hierarchy/levels`, (_req, res) => {
  res.json([{ level: 1, name: 'Asset' }]);
});

// 4. GET /model — Datenmodell (Visitor + Dokumente + Ansprechpartner)
router.get(`${API_BASE}/model`, async (_req, res) => {
  try {
    const db = await getDb();

    // Static visitor properties
    const model: { id: string; name: string; type: number }[] = [
      { id: 'name', name: 'Name', type: 0 },
      { id: 'company', name: 'Firma', type: 0 },
      { id: 'position', name: 'Position', type: 0 },
      { id: 'email', name: 'E-Mail', type: 0 },
      { id: 'phone', name: 'Telefon', type: 0 },
      { id: 'website', name: 'Website', type: 0 },
      { id: 'address', name: 'Adresse', type: 0 },
      { id: 'notes', name: 'Notizen', type: 0 },
      { id: 'created_at', name: 'Erfasst am', type: 0 },
      { id: 'avatar', name: 'Avatar', type: 1 },
      { id: 'business_card', name: 'Visitenkarte', type: 1 },
      { id: 'axon_community', name: 'AxonCommunity', type: 0 },
    ];

    // Dynamic: documents as file + metadata properties, normale und AXON-Dokumente getrennt gezaehlt
    for (const art of ARTEN) {
      const docs = resultToObjects(db.exec(
        `SELECT d.id, d.name FROM documents d WHERE d.active = 1 AND ${art.axon ? IST_AXON : `NOT ${IST_AXON}`} ORDER BY d.sort_order, d.name`,
      ));
      for (let i = 0; i < docs.length; i++) {
        const n = i + 1;
        const prefix = art.praefix(n);
        const label = `${art.label} ${n}`;
        model.push({ id: `${prefix}_file`, name: `${label} - Datei`, type: 1 });
        model.push({ id: `${prefix}_name`, name: `${label} - Anzeigename`, type: 0 });
        model.push({ id: `${prefix}_category`, name: `${label} - Kategorie`, type: 0 });
      }
    }

    // Dynamic: contacts as property groups
    const contacts = resultToObjects(db.exec('SELECT id, name FROM contacts WHERE active = 1 ORDER BY sort_order, name'));
    for (let i = 0; i < contacts.length; i++) {
      const n = i + 1;
      const prefix = `contact_${n}`;
      const label = `Ansprechpartner ${n}`;
      model.push({ id: `${prefix}_name`, name: `${label} - Name`, type: 0 });
      model.push({ id: `${prefix}_company`, name: `${label} - Firma`, type: 0 });
      model.push({ id: `${prefix}_role`, name: `${label} - Rolle`, type: 0 });
      model.push({ id: `${prefix}_email`, name: `${label} - E-Mail`, type: 0 });
      model.push({ id: `${prefix}_phone`, name: `${label} - Telefon`, type: 0 });
      model.push({ id: `${prefix}_website`, name: `${label} - Website`, type: 0 });
      model.push({ id: `${prefix}_linkedin`, name: `${label} - LinkedIn`, type: 0 });
      model.push({ id: `${prefix}_notes`, name: `${label} - Notizen`, type: 0 });
    }

    // Dynamic: AxonCommunity-Mitglieder
    const mitglieder = resultToObjects(db.exec(COMMUNITY_SQL));
    for (let i = 0; i < mitglieder.length; i++) {
      for (const f of COMMUNITY_FELDER) {
        model.push({ id: communityId(f.id, i + 1), name: `AxonCommunity-Besucher ${i + 1} - ${f.label}`, type: 0 });
      }
    }

    // Weather properties
    model.push({ id: 'weather_temperature', name: 'Wetter - Temperatur (°C)', type: 0 });
    model.push({ id: 'weather_description', name: 'Wetter - Beschreibung (DE)', type: 0 });
    model.push({ id: 'weather_description_en', name: 'Wetter - Description (EN)', type: 0 });
    model.push({ id: 'weather_humidity', name: 'Wetter - Luftfeuchtigkeit (%)', type: 0 });
    model.push({ id: 'weather_wind', name: 'Wetter - Wind (km/h)', type: 0 });
    model.push({ id: 'weather_location', name: 'Wetter - Standort', type: 0 });

    // News properties
    for (let i = 1; i <= 5; i++) {
      model.push({ id: `news_${i}_title`, name: `News ${i} - Title`, type: 0 });
      model.push({ id: `news_${i}_link`, name: `News ${i} - Link`, type: 0 });
      model.push({ id: `news_${i}_source`, name: `News ${i} - Source`, type: 0 });
      model.push({ id: `news_${i}_date`, name: `News ${i} - Date`, type: 0 });
    }

    res.json(model);
  } catch (err) {
    fail(res, 500, 'Internal server error', 'INTERNAL', err);
  }
});

// 5. GET /Product/{itemId}/hierarchy: Level aus /Product/hierarchy/levels
router.get(`${API_BASE}/Product/:itemId/hierarchy`, async (req, res) => {
  try {
    const db = await getDb();
    const result = db.exec('SELECT axon_community FROM visitors WHERE id = ?', [req.params.itemId]);
    if (result.length === 0 || result[0].values.length === 0) {
      return fail(res, 404, 'Asset not found', 'NOT_FOUND');
    }
    // Knotenname auf Ebene 1: Standard "Asset", je Besucher umstellbar in der Detailansicht.
    const community = result[0].values[0][0] === '1';
    res.json([{ level: 1, name: community ? 'AxonCommunity' : 'Asset' }]);
  } catch (err) {
    fail(res, 500, 'Internal server error', 'INTERNAL', err);
  }
});

// 6. POST /Product/{itemId}/values — Visitor-Daten als Properties
router.post(`${API_BASE}/Product/:itemId/values`, async (req, res) => {
  try {
    const db = await getDb();
    const itemId = req.params.itemId;

    // Check visitor exists
    const visitorResult = db.exec('SELECT * FROM visitors WHERE id = ?', [itemId]);
    if (visitorResult.length === 0 || visitorResult[0].values.length === 0) {
      return fail(res, 404, 'Asset not found', 'NOT_FOUND');
    }
    const visitor = resultToObjects(visitorResult)[0];

    // Parse filter from body
    const body = req.body || {};
    const requestedIds = new Set<string>();
    let filterActive = false;

    if (body.propertiesWithLanguage?.propertyIds?.length > 0) {
      body.propertiesWithLanguage.propertyIds.forEach((id: string) => requestedIds.add(id));
      filterActive = true;
    }
    if (body.propertiesWithoutLanguage?.propertyIds?.length > 0) {
      body.propertiesWithoutLanguage.propertyIds.forEach((id: string) => requestedIds.add(id));
      filterActive = true;
    }

    const properties: {
      propertyId: string;
      value: string;
      valueLanguage: string;
      mimeType?: string;
      filename?: string;
      needsResolve: boolean;
    }[] = [];

    function addProp(id: string, value: string | null, opts?: { mimeType?: string; filename?: string; needsResolve?: boolean; language?: string }) {
      if (filterActive && !requestedIds.has(id)) return;
      if (value === null || value === undefined) return;
      properties.push({
        propertyId: id,
        value: String(value),
        valueLanguage: opts?.language ?? 'en',
        ...(opts?.mimeType && { mimeType: opts.mimeType }),
        ...(opts?.filename && { filename: opts.filename }),
        needsResolve: opts?.needsResolve ?? false,
      });
    }

    // Visitor text properties
    addProp('name', visitor.name as string | null);
    addProp('company', visitor.company as string | null);
    addProp('position', visitor.position as string | null);
    addProp('email', visitor.email as string | null);
    addProp('phone', visitor.phone as string | null);
    addProp('website', visitor.website as string | null);
    addProp('address', visitor.address as string | null);
    addProp('notes', visitor.notes as string | null);
    addProp('created_at', visitor.created_at as string | null);
    // Immer geliefert, auch false; gleiche Auswertung wie im Hierarchie-Endpunkt.
    addProp('axon_community', String(visitor.axon_community) === '1' ? 'true' : 'false');

    // Avatar (image → inline Base64)
    const avatarPath = path.join('/data/storage/avatars', `${itemId}.png`);
    if (fs.existsSync(avatarPath)) {
      const b64 = fs.readFileSync(avatarPath).toString('base64');
      addProp('avatar', b64, { mimeType: 'image/png', filename: 'avatar', needsResolve: false });
    }

    // Business card (image → inline Base64)
    const bcPath = path.join('/data/storage/business-cards', `${itemId}.jpg`);
    if (fs.existsSync(bcPath)) {
      const b64 = fs.readFileSync(bcPath).toString('base64');
      addProp('business_card', b64, { mimeType: 'image/jpeg', filename: 'business_card', needsResolve: false });
    }

    // Assigned documents (file as ticket + metadata), je Art numbered from 1
    for (const art of ARTEN) {
      const assignedDocs = resultToObjects(db.exec(assignedDocsSql(art.axon), [itemId]));
      for (let i = 0; i < assignedDocs.length; i++) {
        const doc = assignedDocs[i];
        const n = i + 1;
        const prefix = art.praefix(n);
        addProp(`${prefix}_file`, art.ticket(n), {
          mimeType: mimeFor(doc.file_path as string),
          filename: safeFilename(doc.name as string),
          needsResolve: true,
        });
        addProp(`${prefix}_name`, doc.name as string | null);
        addProp(`${prefix}_category`, doc.category as string | null);
      }
    }

    // Assigned contacts (text properties + notes) — numbered from 1
    const assignedContacts = resultToObjects(db.exec(
      `SELECT c.* FROM contacts c
       JOIN visitor_contacts vc ON c.id = vc.contact_id
       WHERE vc.visitor_id = ? ORDER BY c.sort_order, c.name`, [itemId]
    ));
    for (let i = 0; i < assignedContacts.length; i++) {
      const c = assignedContacts[i];
      const n = i + 1;
      const prefix = `contact_${n}`;
      addProp(`${prefix}_name`, c.name as string | null);
      addProp(`${prefix}_company`, c.company as string | null);
      addProp(`${prefix}_role`, c.role as string | null);
      addProp(`${prefix}_email`, c.email as string | null);
      addProp(`${prefix}_phone`, c.phone as string | null);
      addProp(`${prefix}_website`, c.website as string | null);
      addProp(`${prefix}_linkedin`, c.linkedin as string | null);
      addProp(`${prefix}_notes`, c.notes as string | null);
    }

    // AxonCommunity-Mitglieder (bei jedem Besucher, ohne Notizen)
    const mitglieder = resultToObjects(db.exec(COMMUNITY_SQL));
    for (let i = 0; i < mitglieder.length; i++) {
      for (const f of COMMUNITY_FELDER) {
        addProp(communityId(f.id, i + 1), mitglieder[i][f.id] as string | null);
      }
    }

    // Weather data (if enabled and address exists)
    const weatherEnabled = visitor.weather_enabled !== '0' && visitor.weather_enabled !== 0;
    if (weatherEnabled && visitor.address) {
      try {
        const weather = await getWeatherForAddress(visitor.address as string);
        if (weather) {
          addProp('weather_temperature', weather.temperature);
          addProp('weather_description', weather.description, { language: 'de' });
          addProp('weather_description_en', weather.description_en);
          addProp('weather_humidity', weather.humidity);
          addProp('weather_wind', weather.wind);
          addProp('weather_location', weather.location);
        }
      } catch (err) {
        console.error('Weather fetch error:', err);
      }
    }

    // News data (if enabled and address exists)
    const newsEnabled = visitor.news_enabled !== '0' && visitor.news_enabled !== 0;
    if (newsEnabled && visitor.address) {
      try {
        const city = extractCity(visitor.address as string);
        if (city) {
          const news = await getNewsForCity(city);
          for (let i = 0; i < news.length; i++) {
            const n = i + 1;
            addProp(`news_${n}_title`, news[i].title);
            addProp(`news_${n}_link`, news[i].link);
            addProp(`news_${n}_source`, news[i].source);
            addProp(`news_${n}_date`, news[i].date);
          }
        }
      } catch (err) {
        console.error('News fetch error:', err);
      }
    }

    res.json(properties);
  } catch (err) {
    fail(res, 500, 'Internal server error', 'INTERNAL', err);
  }
});

// 7. POST /Product/{itemId}/documents: Tickets (doc_N) als Base64 einlösen
router.post(`${API_BASE}/Product/:itemId/documents`, async (req, res) => {
  try {
    const db = await getDb();
    const itemId = req.params.itemId;

    // Check visitor exists
    const visitorResult = db.exec('SELECT id FROM visitors WHERE id = ?', [itemId]);
    if (visitorResult.length === 0 || visitorResult[0].values.length === 0) {
      return fail(res, 404, 'Asset not found', 'NOT_FOUND');
    }

    const body = req.body || {};
    const requestedIds: string[] = body.propertyIds || [];
    const wantAll = requestedIds.length === 0;

    const results: {
      propertyId: string;
      value: string;
      valueLanguage: string;
      mimeType: string;
      filename: string;
      needsResolve: boolean;
    }[] = [];

    // propertyId = ticket "doc_N" bzw. "axon_doc_N" (value from /values call); mimeType + filename identical to /values
    for (const art of ARTEN) {
      const assignedDocs = resultToObjects(db.exec(assignedDocsSql(art.axon), [itemId]));
      for (let i = 0; i < assignedDocs.length; i++) {
        const doc = assignedDocs[i];
        const ticket = art.ticket(i + 1);
        const filePath = doc.file_path as string;
        if (!wantAll && !requestedIds.includes(ticket)) continue;
        if (!filePath || !fs.existsSync(filePath)) {
          console.warn(`Documents: file not found for ${ticket}: ${filePath}`);
          continue;
        }
        results.push({
          propertyId: ticket,
          value: fs.readFileSync(filePath).toString('base64'),
          valueLanguage: 'en',
          mimeType: mimeFor(filePath),
          filename: safeFilename(doc.name as string),
          needsResolve: false,
        });
      }
    }

    res.json(results);
  } catch (err) {
    fail(res, 500, 'Internal server error', 'INTERNAL', err);
  }
});

export default router;
