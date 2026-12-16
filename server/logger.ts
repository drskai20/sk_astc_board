export type LogLevel = 'info' | 'warn' | 'error';

const REDACT_KEYS = new Set(['authorization', 'cookie', 'password', 'token', 'secret', 'refreshToken']);

function redactObject(obj: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (REDACT_KEYS.has(k.toLowerCase())) {
      out[k] = '[REDACTED]';
    } else if (v && typeof v === 'object' && !Array.isArray(v)) {
      out[k] = redactObject(v as Record<string, unknown>);
    } else {
      out[k] = v;
    }
  }
  return out;
}

export function logEvent(
  level: LogLevel,
  event: string,
  fields: Record<string, unknown> = {},
): void {
  if (process.env.NODE_ENV === 'test' && level === 'info') {
    return;
  }
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    event,
    ...redactObject(fields),
  };
  const line = JSON.stringify(entry);
  if (level === 'error') {
    console.error(line);
  } else if (level === 'warn') {
    console.warn(line);
  } else {
    console.log(line);
  }
}

export class MetricsCollector {
  private totalRequests = 0;
  private status4xx = 0;
  private status5xx = 0;
  private cacheHits = 0;
  private cacheMisses = 0;
  private latencies: number[] = [];
  private activeSseClients = 0;
  private activeWsClients = 0;

  recordRequest(statusCode: number, durationMs: number): void {
    this.totalRequests += 1;
    if (statusCode >= 400 && statusCode < 500) this.status4xx += 1;
    if (statusCode >= 500) this.status5xx += 1;
    this.latencies.push(durationMs);
    if (this.latencies.length > 500) {
      this.latencies.shift();
    }
  }

  recordCache(hit: boolean): void {
    if (hit) this.cacheHits += 1;
    else this.cacheMisses += 1;
  }

  setSseClients(count: number): void {
    this.activeSseClients = Math.max(0, count);
  }

  setWsClients(count: number): void {
    this.activeWsClients = Math.max(0, count);
  }

  snapshot() {
    const sorted = [...this.latencies].sort((a, b) => a - b);
    const avgLatencyMs =
      sorted.length > 0
        ? Math.round((sorted.reduce((a, b) => a + b, 0) / sorted.length) * 100) / 100
        : 0;
    const p95Index = Math.max(0, Math.ceil(sorted.length * 0.95) - 1);
    const p95LatencyMs = sorted.length > 0 ? Math.round(sorted[p95Index] * 100) / 100 : 0;
    const totalCache = this.cacheHits + this.cacheMisses;
    const cacheHitRate = totalCache > 0 ? Math.round((this.cacheHits / totalCache) * 1000) / 10 : 0;

    return {
      totalRequests: this.totalRequests,
      status4xx: this.status4xx,
      status5xx: this.status5xx,
      avgLatencyMs,
      p95LatencyMs,
      cacheHits: this.cacheHits,
      cacheMisses: this.cacheMisses,
      cacheHitRatePercent: cacheHitRate,
      activeSseClients: this.activeSseClients,
      activeWsClients: this.activeWsClients,
    };
  }
}
