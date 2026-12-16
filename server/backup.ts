import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';

export interface BackupMetadata {
  archiveFile: string;
  checksumFile: string;
  sha256: string;
  createdAt: string;
  sizeBytes: number;
  counts: {
    stores: number;
    devices: number;
    alarms: number;
    workOrders: number;
    auditLogs: number;
  };
}

export interface RestoreResult {
  restoredTo: string;
  verifiedSha256: string;
  counts: BackupMetadata['counts'];
}

function sha256Buffer(buf: Buffer): string {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

export function createBackup(options?: {
  sourcePath?: string;
  backupDir?: string;
}): BackupMetadata {
  const sourcePath =
    options?.sourcePath ?? path.resolve(process.cwd(), 'data', 'store-state.json');
  const backupDir = options?.backupDir ?? path.resolve(process.cwd(), 'data', 'backups');

  if (!fs.existsSync(sourcePath)) {
    throw new Error(`Backup source file does not exist: ${sourcePath}`);
  }

  const rawJson = fs.readFileSync(sourcePath, 'utf8');
  const parsed = JSON.parse(rawJson) as {
    stores?: unknown[];
    devices?: unknown[];
    alarms?: unknown[];
    workOrders?: unknown[];
    auditLogs?: unknown[];
  };

  if (
    !Array.isArray(parsed.stores) ||
    !Array.isArray(parsed.devices) ||
    !Array.isArray(parsed.alarms) ||
    !Array.isArray(parsed.workOrders)
  ) {
    throw new Error('Invalid store state structure; aborting backup');
  }

  fs.mkdirSync(backupDir, { recursive: true });
  const stamp = new Date().toISOString().replaceAll(':', '-').replaceAll('.', '-');
  const archiveName = `sk-astc-backup-${stamp}.json.gz`;
  const archiveFile = path.join(backupDir, archiveName);
  const checksumFile = `${archiveFile}.sha256`;

  const compressed = zlib.gzipSync(Buffer.from(rawJson, 'utf8'));
  const sha256 = sha256Buffer(compressed);
  const counts = {
    stores: parsed.stores.length,
    devices: parsed.devices.length,
    alarms: parsed.alarms.length,
    workOrders: parsed.workOrders.length,
    auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs.length : 0,
  };

  const metadata: BackupMetadata = {
    archiveFile,
    checksumFile,
    sha256,
    createdAt: new Date().toISOString(),
    sizeBytes: compressed.byteLength,
    counts,
  };

  fs.writeFileSync(archiveFile, compressed);
  fs.writeFileSync(checksumFile, JSON.stringify(metadata, null, 2), 'utf8');

  return metadata;
}

export function restoreBackup(options: {
  archivePath: string;
  targetPath?: string;
}): RestoreResult {
  const archivePath = options.archivePath;
  const targetPath =
    options.targetPath ?? path.resolve(process.cwd(), 'data', 'store-state.json');
  const checksumPath = `${archivePath}.sha256`;

  if (!fs.existsSync(archivePath) || !fs.existsSync(checksumPath)) {
    throw new Error('Backup archive or .sha256 manifest missing');
  }

  const expectedMeta = JSON.parse(fs.readFileSync(checksumPath, 'utf8')) as BackupMetadata;
  const compressed = fs.readFileSync(archivePath);
  const actualSha = sha256Buffer(compressed);

  if (actualSha !== expectedMeta.sha256) {
    throw new Error(
      `Backup checksum verification failed: expected ${expectedMeta.sha256}, got ${actualSha}`,
    );
  }

  const decompressed = zlib.gunzipSync(compressed).toString('utf8');
  const parsed = JSON.parse(decompressed) as {
    stores?: unknown[];
    devices?: unknown[];
    alarms?: unknown[];
    workOrders?: unknown[];
    auditLogs?: unknown[];
  };

  if (
    !Array.isArray(parsed.stores) ||
    !Array.isArray(parsed.devices) ||
    !Array.isArray(parsed.alarms) ||
    !Array.isArray(parsed.workOrders)
  ) {
    throw new Error('Restored backup payload failed schema validation');
  }

  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  const tempPath = `${targetPath}.restore.tmp`;
  fs.writeFileSync(tempPath, decompressed, 'utf8');
  fs.renameSync(tempPath, targetPath);

  return {
    restoredTo: targetPath,
    verifiedSha256: actualSha,
    counts: {
      stores: parsed.stores.length,
      devices: parsed.devices.length,
      alarms: parsed.alarms.length,
      workOrders: parsed.workOrders.length,
      auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs.length : 0,
    },
  };
}

export function runRestoreVerificationDrill(): {
  backup: BackupMetadata;
  restore: RestoreResult;
  verifiedMatch: boolean;
} {
  const drillDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sk-astc-restore-drill-'));
  try {
    const liveFile = path.join(drillDir, 'store-state.json');
    const backupDir = path.join(drillDir, 'backups');
    const sampleState = {
      stores: [{ id: 1, code: 'STR-DRILL-01', name: 'Restore Drill Store' }],
      devices: [{ id: 101, storeId: 1, name: 'Drill Chiller #1', temperature: 2.1 }],
      alarms: [{ id: 5001, deviceId: 101, severity: 'warning' }],
      workOrders: [{ id: 9001, workOrderNumber: 'WO-DRILL-9001', status: 'open' }],
      auditLogs: [{ id: 1, action: 'drill_seed' }],
      nextId: 9101,
    };

    fs.writeFileSync(liveFile, JSON.stringify(sampleState, null, 2), 'utf8');
    const backup = createBackup({ sourcePath: liveFile, backupDir });

    // Simulate catastrophic data loss
    fs.writeFileSync(
      liveFile,
      JSON.stringify({ stores: [], devices: [], alarms: [], workOrders: [], auditLogs: [] }),
      'utf8',
    );

    // Restore from backup and verify exact match
    const restore = restoreBackup({ archivePath: backup.archiveFile, targetPath: liveFile });
    const restoredData = JSON.parse(fs.readFileSync(liveFile, 'utf8')) as typeof sampleState;
    const verifiedMatch =
      restoredData.stores.length === 1 &&
      restoredData.devices[0]?.id === 101 &&
      restoredData.workOrders[0]?.workOrderNumber === 'WO-DRILL-9001' &&
      restore.verifiedSha256 === backup.sha256;

    if (!verifiedMatch) {
      throw new Error('Restore verification drill mismatch');
    }

    return { backup, restore, verifiedMatch };
  } finally {
    fs.rmSync(drillDir, { recursive: true, force: true });
  }
}

const isDirectRun =
  typeof process !== 'undefined' &&
  process.argv[1] &&
  process.argv[1].endsWith('backup.ts');

if (isDirectRun) {
  const cmd = process.argv[2] || 'verify';
  if (cmd === 'create') {
    console.log(JSON.stringify(createBackup(), null, 2));
  } else if (cmd === 'restore') {
    const archivePath = process.argv[3];
    if (!archivePath) {
      throw new Error('Usage: tsx server/backup.ts restore <archive.json.gz>');
    }
    console.log(JSON.stringify(restoreBackup({ archivePath }), null, 2));
  } else {
    console.log(JSON.stringify(runRestoreVerificationDrill(), null, 2));
  }
}
