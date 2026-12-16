import http from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';
import { createApp } from './app.js';
import { defaultSessionStore } from './auth.js';
import { createBackup } from './backup.js';
import { BackgroundJobRunner } from './jobs.js';
import { logEvent, MetricsCollector } from './logger.js';
import { runMigrations } from './migrator.js';
import type { RateLimiterHandle } from './rateLimit.js';
import { MonitoringStore } from './store.js';

const PORT = Number(process.env.PORT || 3002);
const MAX_WS_CLIENTS = 100;

if (process.env.DISABLE_DISK_STORE !== 'true') {
  const migrationReport = runMigrations();
  logEvent('info', 'migrations_verified', {
    applied: migrationReport.applied.length,
    newlyApplied: migrationReport.newlyApplied.length,
  });
}

const store = new MonitoringStore();
const metrics = new MetricsCollector();
const jobRunner = new BackgroundJobRunner();
const rateLimiters: RateLimiterHandle[] = [];

const app = createApp(store, {
  sessionStore: defaultSessionStore,
  metrics,
  getJobsStatus: () => jobRunner.getStatuses(),
  rateLimiters,
});

const server = http.createServer(app);

const wss = new WebSocketServer({
  server,
  path: '/ws/temperature',
  maxPayload: 4096,
});

wss.on('connection', (socket: WebSocket) => {
  if (wss.clients.size > MAX_WS_CLIENTS) {
    socket.close(1013, 'Server busy');
    return;
  }
  metrics.setWsClients(wss.clients.size);
  socket.send(JSON.stringify({ type: 'snapshot.init', payload: store.getSnapshot() }));
  socket.on('close', () => {
    metrics.setWsClients(wss.clients.size);
  });
});

const unsubscribe = store.subscribe((event) => {
  const message = JSON.stringify(event);
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(message);
    }
  }
});

// Register structured background jobs
jobRunner.register('telemetry-ingestion', 5000, () => {
  store.tickTelemetry();
});

jobRunner.register('session-and-ratelimit-cleanup', 60_000, () => {
  defaultSessionStore.purgeExpired();
  for (const limiter of rateLimiters) {
    limiter.purgeExpired();
  }
});

if (process.env.DISABLE_DISK_STORE !== 'true') {
  jobRunner.register('automated-backup-snapshot', 15 * 60_000, () => {
    createBackup();
  });
}

server.listen(PORT, '0.0.0.0', () => {
  logEvent('info', 'server_started', { port: PORT });
});

function shutdown() {
  jobRunner.stopAll();
  unsubscribe();
  wss.close();
  server.close(() => {
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
