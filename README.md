# SK ASTC Board — Premier 3D Cold-Chain Website, Cross-Platform Apps & Open-Source IoT API

[![Live Website](https://img.shields.io/badge/Live%20Website-GitHub%20Pages-06b6d4?style=for-the-badge)](https://drskai20.github.io/sk_astc_board/)
[![CI Pipeline](https://github.com/drskai20/sk_astc_board/actions/workflows/ci.yml/badge.svg)](https://github.com/drskai20/sk_astc_board/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-emerald.svg?style=for-the-badge)](./LICENSE.txt)

**SK ASTC Board (Altimetrik Store Monitoring Platform)** is a unified, open-source cold-chain monitoring and business-tracking platform for multi-site retail estates (2,500+ store scale). It ships a **Premier 3D Interactive Website**, **6 Unified Operations Apps**, a **Real-Time Express + WebSocket/SSE API**, and **Cross-Platform Desktop & Mobile Packaging**—hosted completely free on open-source infrastructure.

- **Live Hosted Website & Edge PWA**: **https://drskai20.github.io/sk_astc_board/** (Free to view & explore live)
- **Open-Source Repository**: **https://github.com/drskai20/sk_astc_board**
- **Licensing Model**:
  - **Free Live Web Viewing & Open-Source Code (\$0)**: Explore the 3D digital twin, live telemetry, alert center, work orders, and compliance ledger directly in any browser.
  - **Cross-Platform App Bundle (\$20 Lifetime License)**: One-time lifetime license for packaged desktop & mobile installers across **macOS Apple Silicon (`arm64`)**, **Windows (`x64`/`arm64`)**, **Linux (`AppImage`/`.deb`)**, **Android (`APK`)**, and **iOS / iPadOS (Apple Silicon)**.

---

## GitHub Setup & Live Deployment Guide

Follow these steps in order to fork, configure, deploy, and release the entire platform using **100% free GitHub open-source hosting**:

1. **Clone or Fork the Repository**
   ```bash
   git clone https://github.com/drskai20/sk_astc_board.git
   cd sk_astc_board
   npm install
   ```

2. **Enable Free GitHub Pages Hosting**
   - Open your repository on GitHub: **Settings -> Pages** (`https://github.com/drskai20/sk_astc_board/settings/pages`).
   - Under **Build and deployment -> Source**, select **GitHub Actions**.

3. **Configure Your Free-Gateway Payments & WhatsApp Agent (Zero Monthly Fees)**
   - In GitHub **Settings -> Secrets and variables -> Actions -> Variables**, optionally add:
     - `VITE_WHATSAPP_NUMBER` — Your WhatsApp Business/Support number with country code (digits only, e.g. `14165550199`) for the embedded **WhatsApp Support & Order Tracking Agent** and **WhatsApp Pay** confirmations.
     - `VITE_UPI_ID` — Your zero-fee UPI ID (for instant UPI / QR payment).
     - `VITE_CHECKOUT_URL` — Free hosted \$20 lifetime checkout link (Polar.sh, GitHub Sponsors, or Stripe Payment Link).
     - `VITE_PAYPAL_ME_URL` — Optional PayPal.Me \$20 link.
   - `.github/workflows/deploy-pages.yml` automatically passes all four variables into the Vite build.

4. **Deploy Website & PWA Automatically on Push**
   ```bash
   git add .
   git commit -m "chore: deploy unified platform"
   git push origin main
   ```
   - `.github/workflows/ci.yml` automatically runs `lint`, `typecheck`, `test:run`, and `build`.
   - `.github/workflows/deploy-pages.yml` automatically builds `dist/client` with `VITE_BASE_PATH=/sk_astc_board/` and publishes to **`https://drskai20.github.io/sk_astc_board/`**.

5. **Build & Publish Cross-Platform Installers to GitHub Releases**
   ```bash
   git tag v1.0.0
   git push origin v1.0.0
   ```
   - `.github/workflows/release-apps.yml` runs across `macos-latest` (Apple Silicon `arm64` DMG/ZIP), `windows-latest` (`x64`/`arm64` `.exe`), `ubuntu-latest` (`AppImage`/`.deb` + Android `.apk`), and automatically attaches all downloadable installers to a GitHub Release.

---

## Unified Website & Operations Apps

| Surface / App | Purpose |
|---|---|
| **Premier 3D Website** | Interactive 3D Cold-Chain Digital Twin, business tracking ROI metrics, and \$20 lifetime cross-platform download center |
| **Unified Portal** | Executive KPI command center, live fleet status, and end-to-end IoT pipeline map |
| **Store Fleet App** | Multi-site store management, unit registration, and alert threshold calibration |
| **Live Telemetry & AI** | Real-time SVG temperature curves, baseline anomaly scoring, and fault/excursion simulator |
| **Alert Center** | Severity filtering, acknowledgement, FDA corrective notes, and escalation to critical |
| **Work Orders & CRM** | Automated rule-driven dispatch, technician load balancing, and lifecycle tracking |
| **Compliance & API** | RBAC persona switcher (`admin`, `manager`, `technician`, `auditor`), CSV audit export, and live REST API explorer |

---

## All Free Deployment Options

### 1. GitHub Pages (Static 3D Website + Edge PWA — \$0/month)
- Workflow: [`.github/workflows/deploy-pages.yml`](./.github/workflows/deploy-pages.yml)
- Runs the full monitoring platform client-side via `Edge PWA Engine` (`localStorage` + 5-second live telemetry ticks) with zero backend server cost.
- Works offline and installs as a standalone app on **iOS Safari**, **Android Chrome**, **macOS**, **Windows**, and **Linux**.

### 2. Render Free Web Service (Full-Stack Node API + WebSocket + Website — \$0/month)
- Blueprint: [`render.yaml`](./render.yaml)
- Steps:
  1. Go to Render Dashboard -> **New -> Blueprint**.
  2. Connect `https://github.com/drskai20/sk_astc_board`.
  3. Render reads `render.yaml`, builds (`npm ci && npm run build`), and starts `npm run start:prod` with health check `/api/v1/health`.
  4. Optionally paste your Render URL into **Compliance & API -> Unified Runtime Mode -> Connect** on the GitHub Pages site to stream live server telemetry.

### 3. Docker & Docker Compose (Self-Hosted Full Stack — \$0)
- Files: [`docker/Dockerfile`](./docker/Dockerfile), [`docker-compose.yml`](./docker-compose.yml), [`docker/init.sql`](./docker/init.sql)
- Start the full open-source stack (Unified App + PostgreSQL 16 + Redis 7 + Eclipse Mosquitto MQTT):
  ```bash
  docker compose up --build -d
  ```
- Access the unified website & API at `http://localhost:3002`.

### 4. Local Development (Node 18+)
```bash
npm install
npm run dev        # Runs Express/WS API on :3002 and Vite UI on :3001
```
Or run the unified production server locally:
```bash
npm run build
npm start          # Serves built website + API + WebSocket on http://localhost:3002
```

---

## Cross-Platform App Builds (Desktop & Mobile)

| Platform | Chip / Arch | Tooling | Local Build Command |
|---|---|---|---|
| **macOS Apple Silicon** | M1–M4 (`arm64` DMG/ZIP) | Electron + `electron-builder.yml` | `npm run build:frontend && npx electron-builder --mac --arm64` |
| **Windows Desktop** | `x64` & `arm64` (`.exe`) | Electron + `electron-builder.yml` | `npm run build:frontend && npx electron-builder --win --x64 --arm64` |
| **Linux Desktop** | `x64` & `arm64` (`AppImage`/`.deb`) | Electron + `electron-builder.yml` | `npm run build:frontend && npx electron-builder --linux` |
| **Android** | `arm64-v8a` (`.apk`/`.aab`) | Capacitor (`capacitor.config.ts`) | `npm run build:frontend && npx cap sync android` |
| **iOS & iPadOS** | Apple Silicon (`arm64`) | Safari PWA + Capacitor (`capacitor.config.ts`) | `npm run build:frontend && npx cap sync ios && npx cap open ios` |

---

## Verification & Quality Gates

```bash
npm run lint       # ESLint checks across src/ and server/
npm run typecheck  # Strict TypeScript checks for client & server
npm run test:run   # Vitest unit & Express API integration suite
npm run build      # Production Vite client + TypeScript server build
```

---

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
