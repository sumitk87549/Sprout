import { randomUUID } from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import type { ImagePickerAsset, ImagePickerResult } from 'expo-image-picker';

export const MAX_EVIDENCE_ATTACHMENTS = 3;
export const MAX_EVIDENCE_DIMENSION = 1600;
export const EVIDENCE_JPEG_QUALITY = 0.82;
export const MAX_EVIDENCE_FILE_SIZE_BYTES = 8 * 1024 * 1024;

const EVIDENCE_DIRECTORY_PARTS = ['Sprout', 'completion-evidence'] as const;
const FALLBACK_JPEG_QUALITIES = [EVIDENCE_JPEG_QUALITY, 0.7, 0.55] as const;

let activeEvidenceWrites = 0;

export function hasActiveEvidenceWrites(): boolean {
  return activeEvidenceWrites > 0;
}

async function withEvidenceWriteLock<T>(task: () => Promise<T>): Promise<T> {
  activeEvidenceWrites += 1;
  try {
    return await task();
  } finally {
    activeEvidenceWrites -= 1;
  }
}

export interface ProcessedEvidencePhoto {
  uri: string;
  width: number;
  height: number;
  mimeType: 'image/jpeg';
  fileSizeBytes: number;
  originalFilename: string | null;
}

export interface StoredEvidencePhoto {
  localUri: string;
  originalFilename: string | null;
  mimeType: 'image/jpeg';
  fileSizeBytes: number;
  width: number;
  height: number;
  sortOrder: number;
}

export type EvidencePhotoSource = 'camera' | 'gallery';

export class EvidencePermissionError extends Error {
  readonly scope: 'camera' | 'photos';
  readonly canAskAgain: boolean;

  constructor(scope: 'camera' | 'photos', canAskAgain: boolean) {
    super(
      scope === 'camera'
        ? 'Camera permission is required to take a photo.'
        : 'Photo library permission is required to choose a photo.',
    );
    this.name = 'EvidencePermissionError';
    this.scope = scope;
    this.canAskAgain = canAskAgain;
  }
}

export class EvidenceProcessingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EvidenceProcessingError';
  }
}

export interface CompletionEvidenceService {
  capturePhoto(): Promise<ProcessedEvidencePhoto | null>;
  choosePhoto(): Promise<ProcessedEvidencePhoto | null>;
  recoverPendingPhoto(): Promise<ProcessedEvidencePhoto | null>;
  storePhotos(
    completionId: string,
    photos: ProcessedEvidencePhoto[],
  ): Promise<StoredEvidencePhoto[]>;
  deleteStoredPhotos(completionId: string): Promise<void>;
  storedPhotoExists(localUri: string): boolean;
}

function isImageAsset(asset: ImagePickerAsset): boolean {
  if (!asset.uri) {
    return false;
  }
  if (asset.type && asset.type !== 'image') {
    return false;
  }
  if (asset.mimeType && !asset.mimeType.toLowerCase().startsWith('image/')) {
    return false;
  }
  return true;
}

function fileSizeForUri(uri: string): number {
  try {
    const file = new File(uri);
    return file.exists ? file.size : 0;
  } catch {
    return 0;
  }
}

function deleteFileIfPossible(uri: string): void {
  try {
    const file = new File(uri);
    if (file.exists) {
      file.delete();
    }
  } catch {
    // Cache cleanup is best-effort; the processed file is not user data yet.
  }
}

function evidenceDirectory(completionId: string): Directory {
  return new Directory(Paths.document, ...EVIDENCE_DIRECTORY_PARTS, completionId);
}

async function processAsset(asset: ImagePickerAsset): Promise<ProcessedEvidencePhoto> {
  if (!isImageAsset(asset)) {
    throw new EvidenceProcessingError('Only images can be attached as completion proof.');
  }

  const context = ImageManipulator.ImageManipulator.manipulate(asset.uri, {
    maxWidth: MAX_EVIDENCE_DIMENSION,
    maxHeight: MAX_EVIDENCE_DIMENSION,
  });

  try {
    const longestSide = Math.max(asset.width ?? 0, asset.height ?? 0);
    if (asset.width > 0 && asset.height > 0 && longestSide > MAX_EVIDENCE_DIMENSION) {
      const scale = MAX_EVIDENCE_DIMENSION / longestSide;
      context.resize({
        width: Math.max(1, Math.round(asset.width * scale)),
        height: Math.max(1, Math.round(asset.height * scale)),
      });
    }

    const image = await context.renderAsync();
    try {
      let lastResult: ImageManipulator.ImageResult | null = null;
      let lastSize = 0;

      for (const compress of FALLBACK_JPEG_QUALITIES) {
        const result = await image.saveAsync({
          format: ImageManipulator.SaveFormat.JPEG,
          compress,
        });
        const size = fileSizeForUri(result.uri);
        lastResult = result;
        lastSize = size;

        if (size > 0 && size <= MAX_EVIDENCE_FILE_SIZE_BYTES) {
          return {
            uri: result.uri,
            width: result.width,
            height: result.height,
            mimeType: 'image/jpeg',
            fileSizeBytes: size,
            originalFilename: asset.fileName ?? null,
          };
        }

        if (lastResult && lastResult.uri !== result.uri) {
          deleteFileIfPossible(lastResult.uri);
        }
      }

      if (lastResult) {
        deleteFileIfPossible(lastResult.uri);
      }
      throw new EvidenceProcessingError(
        lastSize > MAX_EVIDENCE_FILE_SIZE_BYTES
          ? 'The processed photo is still larger than 8 MB. Try a different image.'
          : 'The photo could not be processed. Try a different image.',
      );
    } finally {
      image.release();
    }
  } finally {
    context.release();
  }
}

async function handlePickerResult(
  result: ImagePickerResult | ImagePicker.ImagePickerErrorResult | null,
): Promise<ProcessedEvidencePhoto | null> {
  if (!result) {
    return null;
  }
  if ('canceled' in result && result.canceled) {
    return null;
  }
  if ('assets' in result) {
    const asset = result.assets?.[0];
    if (!asset) {
      return null;
    }
    return processAsset(asset);
  }
  if ('code' in result) {
    throw new EvidenceProcessingError(result.message || 'The photo picker failed.');
  }
  return null;
}

async function storePhotosUnlocked(
  completionId: string,
  photos: ProcessedEvidencePhoto[],
): Promise<StoredEvidencePhoto[]> {
  if (photos.length > MAX_EVIDENCE_ATTACHMENTS) {
    throw new EvidenceProcessingError(
      `A completion can include at most ${MAX_EVIDENCE_ATTACHMENTS} photos.`,
    );
  }

  const directory = evidenceDirectory(completionId);
  directory.create({ idempotent: true, intermediates: true });

  const stored: StoredEvidencePhoto[] = [];
  try {
    for (const [index, photo] of photos.entries()) {
      const destination = new File(directory, `${randomUUID()}.jpg`);
      const source = new File(photo.uri);
      await source.copy(destination);

      if (!destination.exists || destination.size <= 0) {
        throw new EvidenceProcessingError('The processed photo could not be saved.');
      }

      stored.push({
        localUri: destination.uri,
        originalFilename: photo.originalFilename,
        mimeType: 'image/jpeg',
        fileSizeBytes: destination.size,
        width: photo.width,
        height: photo.height,
        sortOrder: index,
      });
    }
  } catch (cause) {
    await deleteEvidenceDirectory(completionId);
    throw cause;
  }

  return stored;
}

async function storePhotos(
  completionId: string,
  photos: ProcessedEvidencePhoto[],
): Promise<StoredEvidencePhoto[]> {
  return withEvidenceWriteLock(() => storePhotosUnlocked(completionId, photos));
}

async function deleteEvidenceDirectoryUnlocked(completionId: string): Promise<void> {
  try {
    const directory = evidenceDirectory(completionId);
    if (directory.exists) {
      directory.delete();
    }
  } catch {
    // Orphaned evidence cleanup is best-effort and must not mask the real error.
  }
}

async function deleteEvidenceDirectory(completionId: string): Promise<void> {
  return withEvidenceWriteLock(() => deleteEvidenceDirectoryUnlocked(completionId));
}

export function createCompletionEvidenceService(): CompletionEvidenceService {
  return {
    async capturePhoto() {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        throw new EvidencePermissionError('camera', permission.canAskAgain);
      }
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.9,
      });
      return handlePickerResult(result);
    },

    async choosePhoto() {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.9,
      });
      return handlePickerResult(result);
    },

    async recoverPendingPhoto() {
      const result = await ImagePicker.getPendingResultAsync();
      return handlePickerResult(result);
    },

    storePhotos,
    deleteStoredPhotos: deleteEvidenceDirectory,

    storedPhotoExists(localUri) {
      try {
        return new File(localUri).exists;
      } catch {
        return false;
      }
    },
  };
}
