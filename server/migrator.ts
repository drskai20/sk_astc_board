import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export interface MigrationRecord {
  version: string;
  filename: string;
  checksum: string;
  appliedAt: string;
}

export interface MigrationReport {
  applied: MigrationRecord[];
  newlyApplied: string[];
  pending: string[];
  totalFiles: number;
}

const DEFAULT_MIGRATIONS_DIR = path.resolve(process.cwd(), 'server', 'migrations');
const DEFAULT_STATE_FILE = path.resolve(process.cwd(), 'data', 'schema_migrations.json');

export function listMigrationFiles(migrationsDir = DEFAULT_MIGRATIONS_DIR): string[] {
  if (!fs.existsSync(migrationsDir)) return [];
  return fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort((a, b) => a.localeCompare(b));
}

export function computeChecksum(content: string): string {
  return crypto.createHash('sha256').update(content, 'utf8').digest('hex');
}

export function loadAppliedMigrations(stateFile = DEFAULT_STATE_FILE): MigrationRecord[] {
  if (!fs.existsSync(stateFile)) return [];
  try {
    const raw = fs.readFileSync(stateFile, 'utf8');
    const parsed = JSON.parse(raw) as MigrationRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function runMigrations(options?: {
  migrationsDir?: string;
  stateFile?: string;
}): MigrationReport {
  const migrationsDir = options?.migrationsDir ?? DEFAULT_MIGRATIONS_DIR;
  const stateFile = options?.stateFile ?? DEFAULT_STATE_FILE;

  const files = listMigrationFiles(migrationsDir);
  const applied = loadAppliedMigrations(stateFile);
  const appliedMap = new Map(applied.map((m) => [m.filename, m]));
  const newlyApplied: string[] = [];

  for (const filename of files) {
    const sql = fs.readFileSync(path.join(migrationsDir, filename), 'utf8');
    const checksum = computeChecksum(sql);
    const existing = appliedMap.get(filename);

    if (existing) {
      if (existing.checksum !== checksum) {
        throw new Error(
          `Migration checksum mismatch for ${filename}: expected ${existing.checksum}, got ${checksum}`,
        );
      }
      continue;
    }

    const version = filename.split('_')[0] || filename;
    const record: MigrationRecord = {
      version,
      filename,
      checksum,
      appliedAt: new Date().toISOString(),
    };
    applied.push(record);
    newlyApplied.push(filename);
  }

  fs.mkdirSync(path.dirname(stateFile), { recursive: true });
  fs.writeFileSync(stateFile, JSON.stringify(applied, null, 2), 'utf8');

  return {
    applied,
    newlyApplied,
    pending: [],
    totalFiles: files.length,
  };
}

export function getMigrationStatus(options?: {
  migrationsDir?: string;
  stateFile?: string;
}): MigrationReport {
  const migrationsDir = options?.migrationsDir ?? DEFAULT_MIGRATIONS_DIR;
  const stateFile = options?.stateFile ?? DEFAULT_STATE_FILE;

  const files = listMigrationFiles(migrationsDir);
  const applied = loadAppliedMigrations(stateFile);
  const appliedSet = new Set(applied.map((m) => m.filename));
  const pending = files.filter((f) => !appliedSet.has(f));

  return {
    applied,
    newlyApplied: [],
    pending,
    totalFiles: files.length,
  };
}

// CLI execution when invoked directly via tsx/node
const isDirectRun =
  typeof process !== 'undefined' &&
  process.argv[1] &&
  process.argv[1].endsWith('migrator.ts');

if (isDirectRun) {
  const mode = process.argv[2] || 'up';
  if (mode === 'status') {
    console.log(JSON.stringify(getMigrationStatus(), null, 2));
  } else {
    console.log(JSON.stringify(runMigrations(), null, 2));
  }
}
