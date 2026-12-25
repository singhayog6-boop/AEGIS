import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import yauzl from 'yauzl';
import { ARCHIVE_LIMITS, STORAGE_PATHS } from '../config.ts';

export class ArchiveSecurityError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = 'ArchiveSecurityError';
    this.code = code;
  }
}

export interface InspectedEntry {
  rawPath: string;
  normalizedPath: string;
  compressedSize: number;
  uncompressedSize: number;
  isDirectory: boolean;
}

export interface SafeExtractionResult {
  snapshotId: string;
  fingerprintSha256: string;
  snapshotDir: string;
  sourceRootDir: string;
  originalArchivePath: string;
  totalEntries: number;
  extractedFiles: Array<{
    relativePath: string;
    absolutePath: string;
    sizeBytes: number;
    sha256: string;
  }>;
  totalExtractedBytes: number;
  nestedArchivesDetected: string[];
  extractionDurationMs: number;
}

function validateZipSignature(filePath: string): void {
  const fd = fs.openSync(filePath, 'r');
  try {
    const header = Buffer.alloc(4);
    const bytesRead = fs.readSync(fd, header, 0, 4, 0);
    if (bytesRead < 4) {
      throw new ArchiveSecurityError('INVALID_ARCHIVE', 'Uploaded file is too small to be a valid ZIP archive.');
    }
    const isPkZip =
      header[0] === 0x50 &&
      header[1] === 0x4b &&
      ((header[2] === 0x03 && header[3] === 0x04) ||
        (header[2] === 0x05 && header[3] === 0x06));
    if (!isPkZip) {
      throw new ArchiveSecurityError(
        'INVALID_ZIP_SIGNATURE',
        'File signature does not match a valid ZIP archive (expected PK header).',
      );
    }
  } finally {
    fs.closeSync(fd);
  }
}

export function normalizeAndValidateArchivePath(rawFileName: string): string {
  if (!rawFileName || rawFileName.includes('\0')) {
    throw new ArchiveSecurityError('INVALID_PATH', 'Archive contains empty or null-byte file path.');
  }

  // Reject Windows drive letters or absolute Unix/Windows paths
  if (/^[a-zA-Z]:/.test(rawFileName) || rawFileName.startsWith('/') || rawFileName.startsWith('\\')) {
    throw new ArchiveSecurityError(
      'ABSOLUTE_PATH_REJECTED',
      `Archive entry uses an absolute path which is prohibited: ${rawFileName}`,
    );
  }

  const unified = rawFileName.replace(/\\/g, '/').replace(/\/+$/, '');
  if (!unified) {
    return '';
  }

  const segments = unified.split('/');
  for (const seg of segments) {
    if (seg === '..') {
      throw new ArchiveSecurityError(
        'PATH_TRAVERSAL_REJECTED',
        `Archive entry attempts directory traversal: ${rawFileName}`,
      );
    }
    // Control characters are deliberately rejected in archive path segments.
    // eslint-disable-next-line no-control-regex
    if (!seg || /[<>:"|?*\x00-\x1f]|[ .]$/.test(seg) || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(seg)) {
      throw new ArchiveSecurityError('INVALID_PATH_SEGMENT','Ambiguous Windows file name');
    }
    if (seg === '.') {
      throw new ArchiveSecurityError(
        'INVALID_PATH_SEGMENT',
        `Archive entry contains unsafe relative dot segment: ${rawFileName}`,
      );
    }
  }

  const normalized = path.posix.normalize(unified);
  if (normalized.startsWith('..') || normalized.startsWith('/')) {
    throw new ArchiveSecurityError(
      'PATH_TRAVERSAL_REJECTED',
      `Normalized archive path escapes extraction root: ${rawFileName}`,
    );
  }

  return normalized;
}

function isSymlinkEntry(entry: yauzl.Entry): boolean {
  // Unix mode stored in upper 16 bits of externalFileAttributes
  const unixMode = (entry.externalFileAttributes >>> 16) & 0o170000;
  return unixMode === 0o120000;
}

export async function inspectArchiveEntries(
  zipPath: string,
  limits = ARCHIVE_LIMITS,
): Promise<{
  entries: InspectedEntry[];
  totalUncompressedBytes: number;
  nestedArchives: string[];
}> {
  validateZipSignature(zipPath);

  return new Promise((resolve, reject) => {
    yauzl.open(zipPath, { lazyEntries: true, validateEntrySizes: true }, (err, zipfile) => {
      if (err || !zipfile) {
        reject(
          new ArchiveSecurityError(
            'CORRUPT_ARCHIVE',
            `Unable to open ZIP archive: ${err?.message || 'Unknown archive error'}`,
          ),
        );
        return;
      }

      const entries: InspectedEntry[] = [];
      const seenPaths = new Set<string>();
      const nestedArchives: string[] = [];
      let totalUncompressedBytes = 0;
      let aborted = false;

      const fail = (error: ArchiveSecurityError) => {
        if (aborted) return;
        aborted = true;
        zipfile.close();
        reject(error);
      };

      zipfile.readEntry();

      zipfile.on('entry', (entry: yauzl.Entry) => {
        if (aborted) return;

        try {
          if (isSymlinkEntry(entry)) {
            throw new ArchiveSecurityError(
              'SYMLINK_REJECTED',
              `Archive contains a symbolic link which is prohibited: ${entry.fileName}`,
            );
          }

          const isDirectory = entry.fileName.endsWith('/');
          const normalized = normalizeAndValidateArchivePath(entry.fileName);

          if (!normalized || normalized.startsWith('__MACOSX')) {
            zipfile.readEntry();
            return;
          }

          if (!isDirectory) {
            if (seenPaths.has(normalized.toLowerCase())) {
              throw new ArchiveSecurityError(
                'DUPLICATE_PATH',
                `Archive contains duplicate entry path: ${normalized}`,
              );
            }
            seenPaths.add(normalized.toLowerCase());

            if (entries.length + 1 > limits.maxFileCount) {
              throw new ArchiveSecurityError(
                'FILE_COUNT_EXCEEDED',
                `Archive exceeds maximum allowed file count (${limits.maxFileCount}).`,
              );
            }

            if (entry.uncompressedSize > 0 && entry.compressedSize > 0) {
              const ratio = entry.uncompressedSize / entry.compressedSize;
              if (ratio > limits.maxCompressionRatio && entry.uncompressedSize > 1024 * 1024) {
                throw new ArchiveSecurityError(
                  'COMPRESSION_RATIO_EXCEEDED',
                  `Suspicious compression ratio (${Math.round(ratio)}:1) detected on ${normalized}.`,
                );
              }
            }

            totalUncompressedBytes += entry.uncompressedSize;
            if (totalUncompressedBytes > limits.maxExpandedBytes) {
              throw new ArchiveSecurityError(
                'EXPANDED_SIZE_EXCEEDED',
                `Archive expanded size exceeds limit (${Math.round(limits.maxExpandedBytes / 1024 / 1024)} MB).`,
              );
            }

            if (/\.(zip|tar|gz|tgz|rar|7z|jar|war)$/i.test(normalized)) {
              nestedArchives.push(normalized);
              if (nestedArchives.length > limits.maxNestedArchiveCount) {
                throw new ArchiveSecurityError(
                  'NESTED_ARCHIVES_EXCEEDED',
                  `Archive contains more than ${limits.maxNestedArchiveCount} nested archive files.`,
                );
              }
            }

            entries.push({
              rawPath: entry.fileName,
              normalizedPath: normalized,
              compressedSize: entry.compressedSize,
              uncompressedSize: entry.uncompressedSize,
              isDirectory: false,
            });
          }

          zipfile.readEntry();
        } catch (e) {
          fail(
            e instanceof ArchiveSecurityError
              ? e
              : new ArchiveSecurityError('INSPECTION_FAILED', (e as Error).message),
          );
        }
      });

      zipfile.on('error', (zipErr) => {
        fail(new ArchiveSecurityError('CORRUPT_ARCHIVE', `ZIP read failure: ${zipErr.message}`));
      });

      zipfile.on('end', () => {
        if (!aborted) {
          resolve({ entries, totalUncompressedBytes, nestedArchives });
        }
      });
    });
  });
}

export async function computeFileSha256(filePath: string): Promise<string> {
  const hash = crypto.createHash('sha256');
  await new Promise<void>((resolve, reject) => {
    const stream = fs.createReadStream(filePath);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolve());
    stream.on('error', reject);
  });
  return hash.digest('hex');
}

export async function extractArchiveToImmutableSnapshot(
  uploadedZipPath: string,
  snapshotId: string,
  limits = ARCHIVE_LIMITS,
): Promise<SafeExtractionResult> {
  const startTime = Date.now();
  const inspection = await inspectArchiveEntries(uploadedZipPath, limits);

  if (inspection.entries.length === 0) {
    throw new ArchiveSecurityError('EMPTY_ARCHIVE', 'ZIP archive contains no extractable files.');
  }

  // Determine whether all non-metadata files share a single top-level root folder (e.g., "my-app/src/...")
  const topSegments = new Set(
    inspection.entries.map((e) => e.normalizedPath.split('/')[0]).filter(Boolean),
  );
  const hasMultiplePathsWithSingleRoot =
    topSegments.size === 1 && inspection.entries.every((e) => e.normalizedPath.includes('/'));
  const stripPrefix = hasMultiplePathsWithSingleRoot ? `${Array.from(topSegments)[0]}/` : '';

  const fingerprintSha256 = await computeFileSha256(uploadedZipPath);
  const snapshotDir = path.join(STORAGE_PATHS.snapshotsDir, snapshotId);
  const sourceRootDir = path.join(snapshotDir, 'source');
  const originalArchivePath = path.join(snapshotDir, 'original.zip');

  fs.mkdirSync(sourceRootDir, { recursive: true });
  fs.copyFileSync(uploadedZipPath, originalArchivePath);

  const extractedFiles: SafeExtractionResult['extractedFiles'] = [];
  let totalExtractedBytes = 0;

  try {
    await new Promise<void>((resolve, reject) => {
      yauzl.open(originalArchivePath, { lazyEntries: true, validateEntrySizes: true }, (err, zipfile) => {
        if (err || !zipfile) {
          reject(new ArchiveSecurityError('CORRUPT_ARCHIVE', err?.message || 'Failed to reopen snapshot ZIP.'));
          return;
        }

        let failed = false;
        const fail = (error: unknown) => {
          if (failed) return;
          failed = true;
          zipfile.close();
          reject(error);
        };

        zipfile.readEntry();

        zipfile.on('entry', (entry: yauzl.Entry) => {
          if (failed) return;

          if (entry.fileName.endsWith('/')) {
            zipfile.readEntry();
            return;
          }

          const normalized = normalizeAndValidateArchivePath(entry.fileName);
          if (!normalized || normalized.startsWith('__MACOSX')) {
            zipfile.readEntry();
            return;
          }

          const relPath =
            stripPrefix && normalized.startsWith(stripPrefix)
              ? normalized.slice(stripPrefix.length)
              : normalized;

          if (!relPath) {
            zipfile.readEntry();
            return;
          }

          const destPath = path.resolve(sourceRootDir, relPath);
          if (!destPath.startsWith(path.resolve(sourceRootDir) + path.sep)) {
            fail(
              new ArchiveSecurityError(
                'PATH_ESCAPE',
                `Resolved destination path escapes snapshot directory: ${relPath}`,
              ),
            );
            return;
          }

          fs.mkdirSync(path.dirname(destPath), { recursive: true });

          zipfile.openReadStream(entry, async (streamErr, readStream) => {
            if (streamErr || !readStream) {
              fail(new ArchiveSecurityError('STREAM_ERROR', streamErr?.message || 'Unable to stream entry.'));
              return;
            }

            try {
              const hash = crypto.createHash('sha256');
              let entryBytes = 0;

              const guardStream = new Transform({
                transform(chunk: Buffer, _enc, cb) {
                  entryBytes += chunk.length;
                  totalExtractedBytes += chunk.length;
                  if (totalExtractedBytes > limits.maxExpandedBytes) {
                    cb(
                      new ArchiveSecurityError(
                        'EXPANDED_SIZE_EXCEEDED',
                        'Expanded archive stream exceeded safety quota.',
                      ),
                    );
                    return;
                  }
                  hash.update(chunk);
                  cb(null, chunk);
                },
              });

              await pipeline(readStream, guardStream, fs.createWriteStream(destPath, { mode: 0o644 }));

              extractedFiles.push({
                relativePath: relPath,
                absolutePath: destPath,
                sizeBytes: entryBytes,
                sha256: hash.digest('hex'),
              });

              zipfile.readEntry();
            } catch (pipeErr) {
              fail(pipeErr);
            }
          });
        });

        zipfile.on('error', (zErr) => fail(zErr));
        zipfile.on('end', () => {
          if (!failed) resolve();
        });
      });
    });

    return {
      snapshotId,
      fingerprintSha256,
      snapshotDir,
      sourceRootDir,
      originalArchivePath,
      totalEntries: inspection.entries.length,
      extractedFiles,
      totalExtractedBytes,
      nestedArchivesDetected: inspection.nestedArchives,
      extractionDurationMs: Date.now() - startTime,
    };
  } catch (err) {
    fs.rmSync(snapshotDir, { recursive: true, force: true });
    throw err;
  }
}

export function safeCleanupTempFile(tempPath: string | undefined): void {
  if (!tempPath) return;
  try {
    if (fs.existsSync(tempPath)) {
      fs.unlinkSync(tempPath);
    }
  } catch (err) {
    // Best-effort cleanup: a leftover temp file is harmless, but leave a trace.
    console.warn(JSON.stringify({ level: 'warn', event: 'temp_cleanup_failed', detail: err instanceof Error ? err.message : String(err) }));
  }
}
