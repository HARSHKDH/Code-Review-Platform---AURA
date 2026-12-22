/**
 * Storage Service — auto-selects between AWS S3 and local disk.
 *
 * If AWS_ACCESS_KEY_ID is missing or is a placeholder value,
 * all file operations fall through to local disk storage (server/uploads/).
 *
 * To switch to S3, add real AWS credentials to .env.
 */
import path from 'path';
import { saveToLocal, deleteFromLocal, buildLocalKey, sanitizeLocalFileName } from './localStorage.service';

// ─── Detect Storage Backend ─────────────────────────────────────────────────
const AWS_KEY = process.env.AWS_ACCESS_KEY_ID || '';
const USE_S3 = AWS_KEY.length > 0 && !AWS_KEY.startsWith('REPLACE_');

if (USE_S3) {
  console.log('[Storage] Using AWS S3:', process.env.AWS_BUCKET_NAME);
} else {
  console.log('[Storage] AWS not configured → using local disk storage (server/uploads/)');
}

// ─── Lazy S3 client (only loaded when USE_S3 is true) ──────────────────────
async function getS3Client() {
  const { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } = await import('@aws-sdk/client-s3');
  const { getSignedUrl } = await import('@aws-sdk/s3-request-presigner');
  const s3 = new S3Client({
    endpoint: process.env.S3_ENDPOINT || undefined,
    forcePathStyle: !!process.env.S3_ENDPOINT,
    region: process.env.AWS_REGION || 'us-east-1',
    credentials: {
      accessKeyId: AWS_KEY,
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || '',
    },
  });
  return { s3, S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand, getSignedUrl };
}

const BUCKET = process.env.AWS_BUCKET_NAME || 'aura-uploads';

// ─── Public API ─────────────────────────────────────────────────────────────

export async function uploadFile(
  buffer: Buffer,
  key: string,
  contentType: string
): Promise<string> {
  if (!USE_S3) {
    if (process.env.NODE_ENV === 'production') throw Error('Private object storage not configured');
    return saveToLocal(buffer, key);
  }
  const { s3, PutObjectCommand } = await getS3Client();
  await s3.send(new PutObjectCommand({ Bucket: BUCKET, Key: key, Body: buffer, ContentType: contentType }));
  return key;
}

export async function deleteFile(key: string): Promise<void> {
  if (!USE_S3) {
    return deleteFromLocal(key);
  }
  const { s3, DeleteObjectCommand } = await getS3Client();
  await s3.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: key }));
}

export async function getFileDownloadUrl(key: string, expiresIn = 3600): Promise<string> {
  if (!USE_S3) {
    const serverUrl = process.env.SERVER_URL || 'http://localhost:3000';
    return `${serverUrl}/uploads/${key}`;
  }
  const { s3, GetObjectCommand, getSignedUrl } = await getS3Client();
  const command = new GetObjectCommand({ Bucket: BUCKET, Key: key });
  return getSignedUrl(s3, command, { expiresIn });
}

export function buildFileKey(folder: string, userId: string, fileName: string): string {
  return buildLocalKey(folder, userId, fileName); // same format works for both S3 and local
}

export function sanitizeFileName(name: string): string {
  return sanitizeLocalFileName(name);
}

// ─── Legacy S3 compatibility aliases (used in resume.controller.ts) ──────────
/** @deprecated Use uploadFile instead */
export async function uploadToS3(buffer: Buffer, key: string, contentType: string): Promise<string> {
  return uploadFile(buffer, key, contentType);
}
/** @deprecated Use deleteFile instead */
export async function deleteFromS3(key: string): Promise<void> {
  return deleteFile(key);
}
/** @deprecated Use getFileDownloadUrl instead */
export async function getSignedDownloadUrl(key: string, expiresIn = 3600): Promise<string> {
  return getFileDownloadUrl(key, expiresIn);
}
/** @deprecated Use buildFileKey instead */
export function buildS3Key(folder: string, userId: string, fileName: string): string {
  return buildFileKey(folder, userId, fileName);
}
