import type { SQLiteBindParams, SQLiteRunResult } from 'expo-sqlite';

import type { DatabaseExecutor } from '@/lib/database/serialized-database';

import {
  isSafeEvidenceCompletionId,
  reconcileCompletionEvidence,
  type CompletionEvidenceFilesystem,
  type EvidenceDirectoryEntry,
  type EvidenceFileEntry,
} from '../completion-evidence-reconciliation';

const ROOT_URI = 'file:///documents/Sprout/completion-evidence';

class FakeDatabase implements DatabaseExecutor {
  completionIds: string[] = [];
  attachmentRows: Record<string, unknown>[] = [];
  fail = false;

  async getFirstAsync<T>(_source: string, _params: SQLiteBindParams): Promise<T | null> {
    return null;
  }

  async getAllAsync<T>(source: string, _params: SQLiteBindParams): Promise<T[]> {
    if (this.fail) {
      throw new Error('database unavailable');
    }
    if (source.includes('FROM task_completions')) {
      return this.completionIds.map((id) => ({ id })) as T[];
    }
    if (source.includes('FROM completion_attachments')) {
      return this.attachmentRows as T[];
    }
    return [];
  }

  async runAsync(_source: string, _params: SQLiteBindParams): Promise<SQLiteRunResult> {
    return { lastInsertRowId: 0, changes: 0 };
  }
}

class FakeFilesystem implements CompletionEvidenceFilesystem {
  readonly entries = new Map<string, EvidenceDirectoryEntry>();
  readonly files = new Map<string, EvidenceFileEntry>();
  readonly deletedDirectories: string[] = [];
  readonly deletedFiles: string[] = [];

  rootUri() {
    return ROOT_URI;
  }

  listEntries() {
    return [...this.entries.values()];
  }

  listFiles(directoryUri: string) {
    const prefix = `${directoryUri}/`;
    return [...this.files.values()].filter((file) => file.uri.startsWith(prefix));
  }

  deleteDirectory(uri: string) {
    this.deletedDirectories.push(uri);
    this.entries.delete(uri);
    for (const fileUri of [...this.files.keys()]) {
      if (fileUri.startsWith(`${uri}/`)) {
        this.files.delete(fileUri);
      }
    }
  }

  deleteFile(uri: string) {
    this.deletedFiles.push(uri);
    this.files.delete(uri);
  }

  addDirectory(name: string, uri = `${ROOT_URI}/${name}`) {
    this.entries.set(uri, { uri, name, isDirectory: true });
  }

  addFile(directoryUri: string, name: string, uri = `${directoryUri}/${name}`) {
    this.files.set(uri, { uri, name });
  }
}

function attachmentRow(completionId: string, localUri: string) {
  return {
    id: `attachment-${completionId}`,
    completion_id: completionId,
    local_uri: localUri,
    original_filename: 'proof.jpg',
    mime_type: 'image/jpeg',
    file_size_bytes: 100_000,
    width: 1200,
    height: 900,
    sort_order: 0,
    created_at: '2025-01-01T10:00:00.000Z',
  };
}

describe('completion evidence reconciliation', () => {
  it('validates safe completion directory names', () => {
    expect(isSafeEvidenceCompletionId('completion-1')).toBe(true);
    expect(isSafeEvidenceCompletionId('550e8400-e29b-41d4-a716-446655440000')).toBe(true);
    expect(isSafeEvidenceCompletionId('../escape')).toBe(false);
    expect(isSafeEvidenceCompletionId('nested/path')).toBe(false);
    expect(isSafeEvidenceCompletionId('')).toBe(false);
  });

  it('removes orphaned completion directories and is idempotent', async () => {
    const database = new FakeDatabase();
    const filesystem = new FakeFilesystem();
    filesystem.addDirectory('orphaned-completion');

    const first = await reconcileCompletionEvidence({ database, filesystem });
    const second = await reconcileCompletionEvidence({ database, filesystem });

    expect(first).toMatchObject({
      status: 'completed',
      inspected: 1,
      removedDirectories: 1,
      preserved: 0,
    });
    expect(filesystem.deletedDirectories).toEqual([`${ROOT_URI}/orphaned-completion`]);
    expect(second).toMatchObject({ status: 'completed', inspected: 0, removedDirectories: 0 });
  });

  it('preserves committed evidence and deletes only unreferenced files', async () => {
    const database = new FakeDatabase();
    database.completionIds = ['completion-1'];
    database.attachmentRows = [
      attachmentRow('completion-1', `${ROOT_URI}/completion-1/keep.jpg`),
    ];
    const filesystem = new FakeFilesystem();
    filesystem.addDirectory('completion-1');
    filesystem.addFile(`${ROOT_URI}/completion-1`, 'keep.jpg');
    filesystem.addFile(`${ROOT_URI}/completion-1`, 'junk.jpg');

    const result = await reconcileCompletionEvidence({ database, filesystem });

    expect(result).toMatchObject({
      status: 'completed',
      inspected: 1,
      preserved: 1,
      removedFiles: 1,
      removedDirectories: 0,
    });
    expect(filesystem.deletedFiles).toEqual([`${ROOT_URI}/completion-1/junk.jpg`]);
    expect(filesystem.files.has(`${ROOT_URI}/completion-1/keep.jpg`)).toBe(true);
  });

  it('keeps completion records and directories when an attached image is missing', async () => {
    const database = new FakeDatabase();
    database.completionIds = ['completion-1'];
    database.attachmentRows = [
      attachmentRow('completion-1', `${ROOT_URI}/completion-1/missing.jpg`),
    ];
    const filesystem = new FakeFilesystem();
    filesystem.addDirectory('completion-1');

    const result = await reconcileCompletionEvidence({ database, filesystem });

    expect(result).toMatchObject({ status: 'completed', preserved: 1, removedFiles: 0 });
    expect(filesystem.deletedDirectories).toEqual([]);
    expect(filesystem.deletedFiles).toEqual([]);
  });

  it('never deletes paths outside direct evidence children', async () => {
    const database = new FakeDatabase();
    database.completionIds = ['completion-1'];
    database.attachmentRows = [
      attachmentRow('completion-1', `${ROOT_URI}/completion-1/keep.jpg`),
    ];
    const filesystem = new FakeFilesystem();
    filesystem.addDirectory('../escape', `${ROOT_URI}/../escape`);
    filesystem.addDirectory('completion-1');
    filesystem.addDirectory('not-direct', `${ROOT_URI}/completion-1/nested`);
    filesystem.addFile(`${ROOT_URI}/completion-1`, 'keep.jpg');
    filesystem.addFile(`${ROOT_URI}/completion-1`, '../secret.jpg', `${ROOT_URI}/completion-1/../secret.jpg`);
    filesystem.addFile(`${ROOT_URI}/completion-1`, 'outside.jpg', 'file:///documents/secret.jpg');

    const result = await reconcileCompletionEvidence({ database, filesystem });

    expect(result.errors).toBe(0);
    expect(filesystem.deletedDirectories).toEqual([]);
    expect(filesystem.deletedFiles).toEqual([]);
    expect(filesystem.files.has('file:///documents/secret.jpg')).toBe(true);
    expect(filesystem.files.has(`${ROOT_URI}/completion-1/../secret.jpg`)).toBe(true);
  });

  it('skips reconciliation when the database is unavailable or writes are active', async () => {
    const unavailableDatabase = new FakeDatabase();
    unavailableDatabase.fail = true;
    const filesystem = new FakeFilesystem();
    filesystem.addDirectory('orphaned-completion');

    await expect(
      reconcileCompletionEvidence({ database: unavailableDatabase, filesystem }),
    ).resolves.toMatchObject({ status: 'skipped', reason: 'database-unavailable' });
    expect(filesystem.deletedDirectories).toEqual([]);

    const activeDatabase = new FakeDatabase();
    const activeFilesystem = new FakeFilesystem();
    activeFilesystem.addDirectory('orphaned-completion');
    await expect(
      reconcileCompletionEvidence({
        database: activeDatabase,
        filesystem: activeFilesystem,
        isWriteActive: () => true,
      }),
    ).resolves.toMatchObject({ status: 'skipped', reason: 'evidence-write-active' });
    expect(activeFilesystem.deletedDirectories).toEqual([]);
  });
});
