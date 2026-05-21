import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

// Uploads directory: server/uploads/ (created automatically)
const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');

function ensureDir(dir: string): void {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

export function sanitizeLocalFileName(name: string): string {
  return path.basename(name)
    .replace(/[^a-zA-Z0-9.\-_]/g, '_')
    .replace(/_+/g, '_')
    .toLowerCase();
}

export function buildLocalKey(folder: string, userId: string, fileName: string): string {
  const timestamp = Date.now();
  const safe = sanitizeLocalFileName(fileName);
  return `${folder}/${userId}/${timestamp}_${safe}`;
}

/**
 * Save a file to local disk and return its public URL.
 * The URL will be http://localhost:PORT/uploads/...
 */
export async function saveToLocal(buffer: Buffer, key: string): Promise<string> {
  const fullPath = path.join(UPLOADS_DIR, key);
  ensureDir(path.dirname(fullPath));
  fs.writeFileSync(fullPath, buffer);

  const serverUrl = process.env.SERVER_URL || 'http://localhost:3000';
  return `${serverUrl}/uploads/${key}`;
}

/**
 * Delete a file from local disk.
 */
export async function deleteFromLocal(key: string): Promise<void> {
  const fullPath = path.join(UPLOADS_DIR, key);
  if (fs.existsSync(fullPath)) {
    fs.unlinkSync(fullPath);
  }
}

/**
 * Get the absolute path to a file for streaming.
 */
export function getLocalFilePath(key: string): string {
  return path.join(UPLOADS_DIR, key);
}

/**
 * Returns the uploads directory path (for use with express.static).
 */
export function getUploadsDir(): string {
  ensureDir(UPLOADS_DIR);
  return UPLOADS_DIR;
}
