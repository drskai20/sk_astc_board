import http from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';
import { createApp } from './app.js';
import { MonitoringStore } from './store.js';

const PORT = Number(process.env.PORT || 3002);
const MAX_WS_CLIENTS = 100;
const store = new MonitoringStore();
const app = createApp(store);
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
  socket.send(JSON.stringify({ type: 'snapshot.init', payload: store.getSnapshot() }));
});

const unsubscribe = store.subscribe((event) => {
  const message = JSON.stringify(event);
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(message);
    }
  }
});

const telemetryTimer = setInterval(() => {
  store.tickTelemetry();
}, 5000);

server.listen(PORT, '0.0.0.0', () => {
  console.log(`SK ASTC Board unified server listening on http://localhost:${PORT}`);
});

function shutdown() {
  clearInterval(telemetryTimer);
  unsubscribe();
  wss.close();
  server.close(() => {
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
