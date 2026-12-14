# SK ASTC Board — Unified Store Monitoring Website, PWA & Open-Source IoT API

Production-ready, **100% free & open-source** unified web platform, installable Progressive Web App (PWA), and real-time refrigeration telemetry API for multi-site cold-chain monitoring across retail estates.

## Live Unified Modules

| Module | Purpose |
|---|---|
| **Unified Portal** | Executive KPI command center, live fleet status, and end-to-end IoT pipeline map |
| **Store Fleet App** | Multi-site store management, unit registration, and alert threshold calibration |
| **Live Telemetry & AI** | Real-time SVG temperature curves, baseline anomaly scoring, and fault/excursion simulator |
| **Alert Center** | Severity filtering, acknowledgement, FDA corrective notes, and escalation to critical |
| **Work Orders & CRM** | Automated rule-driven dispatch, technician load balancing, and lifecycle tracking |
| **Compliance & API** | RBAC persona switcher (`admin`, `manager`, `technician`, `auditor`), CSV audit export, and live API explorer |

## Free Open-Source Stack

- **Frontend & Installable App (PWA)**: React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons, Web App Manifest + Service Worker (`public/manifest.webmanifest`, `public/sw.js`)
- **Unified Backend & Real-Time Stream**: Express, TypeScript, WebSocket (`ws`), Server-Sent Events (`/api/v1/stream`), HMAC-SHA256 JWT via Node `crypto`, Helmet, Compression, CORS
- **Testing & Quality**: Vitest, ESLint 9, TypeScript strict type checking
- **Free Deployment Targets**:
  - **GitHub Pages (Static + Edge PWA Engine, \$0/month)**: Automated via `.github/workflows/deploy-pages.yml` — runs the full monitoring workflow client-side with `localStorage` persistence and real-time telemetry simulation, or connects to any custom backend URL.
  - **Render Free Web Service (\$0/month)**: One-click full-stack deployment via `render.yaml`.
  - **Docker / Docker Compose (\$0 self-hosted)**: Full container stack (`docker/Dockerfile`, `docker-compose.yml`) with PostgreSQL 16, Redis 7, and Eclipse Mosquitto MQTT.

## Quick Start

```bash
# Install dependencies
npm install

# Run unified backend API (port 3002) + Vite frontend (port 3001)
npm run dev
```

Or build and run the unified production server (serves both frontend + API + WebSocket on port `3002`):

```bash
npm run build
npm start
```

## Verification Commands

```bash
npm run lint
npm run typecheck
npm run test:run
npm run build
```

## Key API Endpoints (`/api/v1`)

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/v1/health` | Service health & live fleet metrics |
| `POST` | `/api/v1/auth/login` | Issue JWT Bearer token for RBAC persona |
| `GET` | `/api/v1/dashboard` | Unified snapshot (stores, devices, alarms, work orders, audit logs) |
| `GET` / `POST` | `/api/v1/devices` | List or register refrigeration devices |
| `POST` | `/api/v1/devices/:id/simulate` | Trigger simulated excursion (`temp_high`, `temp_low`, `door_open`, `unit_stopped`, `recover`) |
| `GET` | `/api/v1/monitoring/temp/:deviceId/history` | Historical readings and min/max/avg statistics |
| `POST` | `/api/v1/alarms/:id/acknowledge` | Acknowledge an active alert |
| `POST` | `/api/v1/alarms/:id/resolve` | Resolve alert with compliance note |
| `POST` | `/api/v1/alarms/:id/escalate` | Escalate alert & auto-create critical work order |
| `POST` | `/api/v1/work-orders/automate` | Create automated work order |
| `GET` | `/api/v1/stream` | Server-Sent Events (SSE) real-time telemetry stream |
| `WS` | `/ws/temperature` | WebSocket real-time telemetry stream |

## License

MIT License — see [`LICENSE.txt`](./LICENSE.txt).
