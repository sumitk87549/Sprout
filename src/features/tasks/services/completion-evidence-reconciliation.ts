import { Directory, File, Paths } from 'expo-file-system';

import type { DatabaseExecutor } from '@/lib/database/serialized-database';
import type { TaskCompletionAttachment } from '@/types';

import { hasActiveEvidenceWrites } from './completion-evidence';
import { createSqliteCompletionRepository } from './completion-repository';

const SAFE_EVIDENCE_NAME = /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/;

export interface EvidenceDirectoryEntry {
  uri: string;
  name: string;
  isDirectory: boolean;
}

export interface EvidenceFileEntry {
  uri: string;
  name: string;
}

export interface CompletionEvidenceFilesystem {
  rootUri(): string;
  listEntries(): EvidenceDirectoryEntry[];
  listFiles(directoryUri: string): EvidenceFileEntry[];
  deleteDirectory(uri: string): void;
  deleteFile(uri: string): void;
}

export interface EvidenceReconciliationResult {
  status: 'completed' | 'skipped';
  inspected: number;
  removedDirectories: number;
  removedFiles: number;
  preserved: number;
  errors: number;
  reason?: string;
}

function emptyResult(status: 'completed' | 'skipped', reason?: string): EvidenceReconciliationResult {
  return {
    status,
    inspected: 0,
    removedDirectories: 0,
    removedFiles: 0,
    preserved: 0,
    errors: 0,
    reason,
  };
}

function uriBaseName(uri: string): string {
  return uri.replace(/\/+$/, '').split('/').pop() ?? '';
}

function normalizeUri(uri: string): string {
  return uri.replace(/\/+$/, '');
}

export function isSafeEvidenceCompletionId(id: string): boolean {
  return SAFE_EVIDENCE_NAME.test(id);
}

function isDirectChildUri(parentUri: string, childUri: string): boolean {
  const parent = normalizeUri(parentUri);
  const child = normalizeUri(childUri);
  const prefix = `${parent}/`;
  return child.startsWith(prefix) && !child.slice(prefix.length).includes('/');
}

export function createExpoCompletionEvidenceFilesystem(): CompletionEvidenceFilesystem {
  const root = () => new Directory(Paths.document, 'Sprout', 'completion-evidence');

  return {
    rootUri: () => root().uri,

    listEntries() {
      const directory = root();
      if (!directory.exists) {
        return [];
      }
      return directory.list().map((entry) => ({
        uri: entry.uri,
        name: uriBaseName(entry.uri),
        isDirectory: entry instanceof Directory,
      }));
    },

    listFiles(directoryUri) {
      const directory = new Directory(directoryUri);
      if (!directory.exists) {
        return [];
      }
      return directory
        .list()
        .filter((entry): entry is File => entry instanceof File)
        .map((entry) => ({ uri: entry.uri, name: uriBaseName(entry.uri) }));
    },

    deleteDirectory(uri) {
      const directory = new Directory(uri);
      if (directory.exists) {
        directory.delete();
      }
    },

    deleteFile(uri) {
      const file = new File(uri);
      if (file.exists) {
        file.delete();
      }
    },
  };
}

export async function reconcileCompletionEvidence({
  database,
  filesystem = createExpoCompletionEvidenceFilesystem(),
  isWriteActive = hasActiveEvidenceWrites,
}: {
  database: DatabaseExecutor;
  filesystem?: CompletionEvidenceFilesystem;
  isWriteActive?: () => boolean;
}): Promise<EvidenceReconciliationResult> {
  if (isWriteActive()) {
    return emptyResult('skipped', 'evidence-write-active');
  }

  let completionIds: string[];
  let attachments: TaskCompletionAttachment[];
  try {
    const repository = createSqliteCompletionRepository(database);
    [completionIds, attachments] = await Promise.all([
      repository.listCompletionIds(),
      repository.listAttachments(),
    ]);
  } catch {
    return emptyResult('skipped', 'database-unavailable');
  }

  const committed = new Set(completionIds);
  const validUrisByCompletion = new Map<string, Set<string>>();
  for (const attachment of attachments) {
    const uris = validUrisByCompletion.get(attachment.completionId) ?? new Set<string>();
    uris.add(normalizeUri(attachment.localUri));
    validUrisByCompletion.set(attachment.completionId, uris);
  }

  let rootUri: string;
  let entries: EvidenceDirectoryEntry[];
  try {
    rootUri = filesystem.rootUri();
    entries = filesystem.listEntries();
  } catch {
    return emptyResult('skipped', 'filesystem-unavailable');
  }

  const root = normalizeUri(rootUri);
  const result: EvidenceReconciliationResult = {
    status: 'completed',
    inspected: 0,
    removedDirectories: 0,
    removedFiles: 0,
    preserved: 0,
    errors: 0,
  };

  for (const entry of entries) {
    if (!entry.isDirectory || !isSafeEvidenceCompletionId(entry.name)) {
      continue;
    }
    if (normalizeUri(entry.uri) !== `${root}/${entry.name}`) {
      continue;
    }

    result.inspected += 1;
    if (!committed.has(entry.name)) {
      try {
        filesystem.deleteDirectory(entry.uri);
        result.removedDirectories += 1;
      } catch {
        result.errors += 1;
      }
      continue;
    }

    result.preserved += 1;
    const validUris = validUrisByCompletion.get(entry.name) ?? new Set<string>();
    let files: EvidenceFileEntry[];
    try {
      files = filesystem.listFiles(entry.uri);
    } catch {
      result.errors += 1;
      continue;
    }

    for (const file of files) {
      if (!isDirectChildUri(entry.uri, file.uri)) {
        continue;
      }
      if (validUris.has(normalizeUri(file.uri))) {
        continue;
      }
      try {
        filesystem.deleteFile(file.uri);
        result.removedFiles += 1;
      } catch {
        result.errors += 1;
      }
    }
  }

  return result;
}

export function reconcileCompletionEvidenceForDatabase(
  database: DatabaseExecutor,
): Promise<EvidenceReconciliationResult> {
  return reconcileCompletionEvidence({ database });
}
