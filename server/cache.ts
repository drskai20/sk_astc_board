import crypto from 'node:crypto';

interface CacheEntry {
  bodyJson: string;
  etag: string;
  expiresAt: number;
  version: number;
}

export class ResponseCache {
  private entries = new Map<string, CacheEntry>();
  private version = 1;

  invalidateAll(): void {
    this.version += 1;
    this.entries.clear();
  }

  get(key: string): { bodyJson: string; etag: string } | null {
    const entry = this.entries.get(key);
    if (!entry) return null;
    if (entry.version !== this.version || entry.expiresAt <= Date.now()) {
      this.entries.delete(key);
      return null;
    }
    return { bodyJson: entry.bodyJson, etag: entry.etag };
  }

  set(key: string, payload: unknown, ttlMs = 4000): { bodyJson: string; etag: string } {
    const bodyJson = JSON.stringify(payload);
    const hash = crypto.createHash('sha1').update(bodyJson).digest('hex').slice(0, 16);
    const etag = `W/"${hash}"`;
    this.entries.set(key, {
      bodyJson,
      etag,
      expiresAt: Date.now() + ttlMs,
      version: this.version,
    });
    if (this.entries.size > 200) {
      const firstKey = this.entries.keys().next().value;
      if (firstKey) this.entries.delete(firstKey);
    }
    return { bodyJson, etag };
  }
}
