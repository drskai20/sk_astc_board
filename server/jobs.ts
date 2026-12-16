import { logEvent } from './logger.js';

export interface JobStatus {
  name: string;
  intervalMs: number;
  running: boolean;
  runs: number;
  failures: number;
  lastRunAt: string | null;
  lastDurationMs: number | null;
  lastError: string | null;
}

interface RegisteredJob {
  status: JobStatus;
  handler: () => Promise<void> | void;
  timer: NodeJS.Timeout | null;
}

export class BackgroundJobRunner {
  private jobs = new Map<string, RegisteredJob>();

  register(name: string, intervalMs: number, handler: () => Promise<void> | void): void {
    if (this.jobs.has(name)) return;
    const status: JobStatus = {
      name,
      intervalMs,
      running: false,
      runs: 0,
      failures: 0,
      lastRunAt: null,
      lastDurationMs: null,
      lastError: null,
    };

    const execute = async () => {
      if (status.running) return;
      status.running = true;
      const start = performance.now();
      try {
        await handler();
        status.runs += 1;
        status.lastRunAt = new Date().toISOString();
        status.lastDurationMs = Math.round((performance.now() - start) * 100) / 100;
        status.lastError = null;
      } catch (err) {
        status.failures += 1;
        status.lastRunAt = new Date().toISOString();
        status.lastDurationMs = Math.round((performance.now() - start) * 100) / 100;
        status.lastError = err instanceof Error ? err.message : 'Unknown job error';
        logEvent('error', 'background_job_failed', { job: name, error: status.lastError });
      } finally {
        status.running = false;
      }
    };

    const timer = setInterval(() => {
      void execute();
    }, intervalMs);

    this.jobs.set(name, { status, handler, timer });
  }

  getStatuses(): JobStatus[] {
    return Array.from(this.jobs.values()).map((j) => ({ ...j.status }));
  }

  stopAll(): void {
    for (const job of this.jobs.values()) {
      if (job.timer) {
        clearInterval(job.timer);
        job.timer = null;
      }
    }
  }
}
