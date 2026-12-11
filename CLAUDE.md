# AXON Passport (axon-passport, früher messeapp), Digitaler Messe-Pass

## Projekt

Mobile Web-App zur Erfassung von Besucherdaten auf Messen (Neoception). 4-Schritte-Workflow: QR-Scan → Visitenkarten-OCR → Dokumentenzuweisung → Avatar-Generierung. REST-API im Connector-Muster fuer externe Systeme.

## Tech-Stack

| Komponente | Technologie |
|---|---|
| Frontend | React 19 + TypeScript + Tailwind 4 + Vite 8, radix-ui |
| Backend | Node.js + Express |
| Datenbank | SQLite (sql.js, WASM-basiert) |
| File Storage | Lokales Dateisystem (Docker Volume unter /data) |
| OCR | OpenAI GPT-4o Vision |
| Bildgenerierung | OpenAI DALL-E |
| Deployment | Docker (Single Container, node:20-alpine) |

## Konventionen

- **Monorepo:** npm workspaces (`client/` + `server/`)
- **Kein API-Versionsprefix:** `/api/visitors` nicht `/api/v1/visitors`
- **Design:** wie die NAMUR-App (nhv2026): Tokens in `client/src/styles/tokens.css`, Bausteine in `client/src/bausteine/` (Raleway, eckige Flaechen, runde Knoepfe). Neue Seiten nur mit diesen Bausteinen bauen
- **Mobile-first:** 48px Touch Targets, viewport-optimiert
- **Backoffice-Nutzer:** Tabelle `users`, nur Admins, Anmeldung per E-Mail, scrypt (`server/src/auth/passwort.ts`). Erster Admin aus `ADMIN_EMAIL`/`ADMIN_PASSWORD`, nur bei leerer Tabelle
- **NEVER push** ohne expliziten User-Befehl

## Projektstruktur

```
axon-passport/
  client/src/
    bausteine/           # Knopf, Feld, Flaeche, Tabelle, Dialog, Schrittanzeige (aus NAMUR)
    layout/Rahmen.tsx    # Kopfzeile mit Reitern
    components/steps/    # Schritte der Erfassung
    components/admin/    # Seiten Besucher, Dokumente, Kontakte, Einstellungen
    pages/               # Capture, Login, Nutzer, ApiDocs
    services/            # API-Client, OpenAI-Calls
    hooks/               # Custom Hooks
    types/               # TypeScript Interfaces
  server/src/
    routes/              # capture.ts, admin.ts, api.ts
    services/            # ocr.ts, avatar.ts
    db/                  # schema.ts, index.ts
    index.ts             # Express Entry
  /data/db/              # axon-passport.db (Docker Volume; alte messepass.db wird beim Start übernommen)
  /data/storage/         # avatars/, business-cards/, documents/
```

## Skills

### Workflow & Orchestration
- **workflow** → `/workflow` — Plan Mode, Subagents, Task Tracking

### Core Engineering
- **senior-fullstack** → `C:\Users\alaet\.claude\skills\engineering-team\senior-fullstack\SKILL.md`
- **senior-frontend** → `C:\Users\alaet\.claude\skills\engineering-team\senior-frontend\SKILL.md`
- **senior-backend** → `C:\Users\alaet\.claude\skills\engineering-team\senior-backend\SKILL.md`
- **senior-architect** → `C:\Users\alaet\.claude\skills\engineering-team\senior-architect\SKILL.md`
- **senior-devops** → `C:\Users\alaet\.claude\skills\engineering-team\senior-devops\SKILL.md`
- **senior-security** → `C:\Users\alaet\.claude\skills\engineering-team\senior-security\SKILL.md`
- **senior-prompt-engineer** → `C:\Users\alaet\.claude\skills\engineering-team\senior-prompt-engineer\SKILL.md`
- **code-reviewer** → `C:\Users\alaet\.claude\skills\engineering-team\code-reviewer\SKILL.md`

### Spezialisiert
- **database-schema-designer** → `C:\Users\alaet\.claude\skills\engineering\database-schema-designer\SKILL.md`
- **api-design-reviewer** → `C:\Users\alaet\.claude\skills\engineering\api-design-reviewer\SKILL.md`
- **ui-design-system** → `C:\Users\alaet\.claude\skills\product-team\ui-design-system\SKILL.md`
