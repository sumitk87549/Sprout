import * as ImagePicker from 'expo-image-picker';

import {
  createCompletionEvidenceService,
  EvidencePermissionError,
  EvidenceProcessingError,
  MAX_EVIDENCE_ATTACHMENTS,
} from '../completion-evidence';

jest.mock('expo-crypto', () => ({
  randomUUID: jest.fn(() => 'uuid-1'),
}));

jest.mock('expo-file-system', () => {
  const files = new Map<string, { size: number }>();
  const directories = new Set<string>();

  class MockFile {
    readonly uri: string;
    exists: boolean;
    size: number;

    constructor(...parts: (string | { uri: string })[]) {
      this.uri = parts.map((part) => (typeof part === 'string' ? part : part.uri)).join('/');
      this.exists = files.has(this.uri);
      this.size = files.get(this.uri)?.size ?? 0;
    }

    async copy(destination: MockFile) {
      const size = this.size > 0 ? this.size : 1024;
      files.set(destination.uri, { size });
      destination.exists = true;
      destination.size = size;
    }

    delete() {
      files.delete(this.uri);
      this.exists = false;
      this.size = 0;
    }
  }

  class MockDirectory {
    readonly uri: string;
    exists = false;

    constructor(...parts: (string | { uri: string })[]) {
      this.uri = parts.map((part) => (typeof part === 'string' ? part : part.uri)).join('/');
      this.exists = directories.has(this.uri);
    }

    create() {
      directories.add(this.uri);
      this.exists = true;
    }

    delete() {
      directories.delete(this.uri);
      this.exists = false;
      for (const uri of [...files.keys()]) {
        if (uri.startsWith(`${this.uri}/`)) {
          files.delete(uri);
        }
      }
    }
  }

  return {
    File: MockFile,
    Directory: MockDirectory,
    Paths: { document: 'file:///documents' },
    __files: files,
    __directories: directories,
  };
});

const mockImage = {
  saveAsync: jest.fn(async () => ({
    uri: 'file:///cache/processed.jpg',
    width: 800,
    height: 600,
  })),
  release: jest.fn(),
};
const mockContext = {
  resize: jest.fn(),
  renderAsync: jest.fn(async () => mockImage),
  release: jest.fn(),
};

jest.mock('expo-image-manipulator', () => ({
  ImageManipulator: {
    manipulate: jest.fn(() => mockContext),
  },
  SaveFormat: { JPEG: 'jpeg', PNG: 'png', WEBP: 'webp' },
}));

jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: jest.fn(),
  launchCameraAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
  getPendingResultAsync: jest.fn(),
}));

const mockRequestCameraPermissions = ImagePicker.requestCameraPermissionsAsync as jest.Mock;
const mockLaunchCamera = ImagePicker.launchCameraAsync as jest.Mock;
const mockLaunchLibrary = ImagePicker.launchImageLibraryAsync as jest.Mock;
const mockPendingResult = ImagePicker.getPendingResultAsync as jest.Mock;
const fileStore = (jest.requireMock('expo-file-system') as {
  __files: Map<string, { size: number }>;
}).__files;

function imageAsset(overrides: Record<string, unknown> = {}) {
  return {
    uri: 'file:///cache/source.jpg',
    width: 2000,
    height: 1000,
    type: 'image',
    mimeType: 'image/jpeg',
    fileName: 'source.jpg',
    ...overrides,
  };
}

describe('completion evidence service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    fileStore.clear();
    fileStore.set('file:///cache/processed.jpg', { size: 500_000 });
    mockRequestCameraPermissions.mockResolvedValue({ granted: true, canAskAgain: true });
    mockPendingResult.mockResolvedValue({ canceled: true, assets: null });
  });

  it('captures a processed JPEG after camera permission is granted', async () => {
    mockLaunchCamera.mockResolvedValue({ canceled: false, assets: [imageAsset()] });
    const service = createCompletionEvidenceService();

    const photo = await service.capturePhoto();

    expect(mockRequestCameraPermissions).toHaveBeenCalled();
    expect(mockLaunchCamera).toHaveBeenCalledWith(
      expect.objectContaining({ mediaTypes: ['images'] }),
    );
    expect(photo).toMatchObject({
      uri: 'file:///cache/processed.jpg',
      width: 800,
      height: 600,
      mimeType: 'image/jpeg',
      originalFilename: 'source.jpg',
    });
    expect(mockContext.release).toHaveBeenCalled();
    expect(mockImage.release).toHaveBeenCalled();
  });

  it('throws a clear permission error when camera access is denied', async () => {
    mockRequestCameraPermissions.mockResolvedValue({ granted: false, canAskAgain: false });
    const service = createCompletionEvidenceService();

    await expect(service.capturePhoto()).rejects.toMatchObject({
      name: 'EvidencePermissionError',
      scope: 'camera',
      canAskAgain: false,
    });
    await expect(service.capturePhoto()).rejects.toBeInstanceOf(EvidencePermissionError);
    expect(mockLaunchCamera).not.toHaveBeenCalled();
  });

  it('chooses a gallery image and rejects non-images', async () => {
    mockLaunchLibrary.mockResolvedValueOnce({
      canceled: false,
      assets: [imageAsset()],
    });
    const service = createCompletionEvidenceService();

    await expect(service.choosePhoto()).resolves.toMatchObject({
      uri: 'file:///cache/processed.jpg',
    });

    mockLaunchLibrary.mockResolvedValueOnce({
      canceled: false,
      assets: [imageAsset({ type: 'video', mimeType: 'video/mp4' })],
    });
    await expect(service.choosePhoto()).rejects.toBeInstanceOf(EvidenceProcessingError);
  });

  it('returns null for cancelled picks and recovers Android pending results', async () => {
    mockLaunchLibrary.mockResolvedValueOnce({ canceled: true, assets: null });
    const service = createCompletionEvidenceService();
    await expect(service.choosePhoto()).resolves.toBeNull();

    mockPendingResult.mockResolvedValueOnce({ canceled: false, assets: [imageAsset()] });
    await expect(service.recoverPendingPhoto()).resolves.toMatchObject({
      uri: 'file:///cache/processed.jpg',
    });
  });

  it('stores up to three processed photos and deletes the evidence directory', async () => {
    const service = createCompletionEvidenceService();
    const photos = [1, 2, 3].map((index) => ({
      uri: `file:///cache/source-${index}.jpg`,
      width: 800,
      height: 600,
      mimeType: 'image/jpeg' as const,
      fileSizeBytes: 500_000,
      originalFilename: `source-${index}.jpg`,
    }));

    const stored = await service.storePhotos('completion-1', photos);

    expect(stored).toHaveLength(MAX_EVIDENCE_ATTACHMENTS);
    expect(stored.map((photo) => photo.sortOrder)).toEqual([0, 1, 2]);
    expect(stored.every((photo) => photo.localUri.includes('completion-1'))).toBe(true);
    expect(service.storedPhotoExists(stored[0].localUri)).toBe(true);

    await service.deleteStoredPhotos('completion-1');
    expect(service.storedPhotoExists(stored[0].localUri)).toBe(false);
  });

  it('rejects storing more than three photos', async () => {
    const service = createCompletionEvidenceService();
    const photos = [1, 2, 3, 4].map((index) => ({
      uri: `file:///cache/source-${index}.jpg`,
      width: 800,
      height: 600,
      mimeType: 'image/jpeg' as const,
      fileSizeBytes: 500_000,
      originalFilename: null,
    }));

    await expect(service.storePhotos('completion-2', photos)).rejects.toBeInstanceOf(
      EvidenceProcessingError,
    );
  });
});
