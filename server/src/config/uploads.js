import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

export const UPLOAD_ROOT = fileURLToPath(new URL('../../uploads', import.meta.url));
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
export const MAX_IMAGES_PER_REQUEST = 5;
export const MAX_VEHICLE_IMAGES = 8;

const EXT_PATTERN = /\.(jpg|png|webp|avif)$/;
const LOCAL_URL_PATTERN = /^\/uploads\/[a-f0-9]{32}\.(jpg|png|webp|avif)$/;

export const ensureUploadDir = () => {
  fs.mkdirSync(UPLOAD_ROOT, { recursive: true });
};

export const sniffImageFormat = (buffer) => {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: '.jpg', mimeType: 'image/jpeg' };
  }
  const pngSig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (pngSig.every((b, i) => buffer[i] === b)) {
    return { ext: '.png', mimeType: 'image/png' };
  }
  if (buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') {
    return { ext: '.webp', mimeType: 'image/webp' };
  }
  if (buffer.toString('ascii', 4, 8) === 'ftyp') {
    const brand = buffer.toString('ascii', 8, 12);
    if (brand === 'avif' || brand === 'avis') {
      return { ext: '.avif', mimeType: 'image/avif' };
    }
  }
  return null;
};

export const isLocalUploadUrl = (url) => typeof url === 'string' && LOCAL_URL_PATTERN.test(url);

export const localUploadPath = (url) => {
  if (!isLocalUploadUrl(url)) return null;
  const fileName = path.basename(url);
  const resolved = path.resolve(UPLOAD_ROOT, fileName);
  if (!resolved.startsWith(path.resolve(UPLOAD_ROOT) + path.sep)) return null;
  return resolved;
};

export const unlinkLocalUpload = async (url) => {
  const filePath = localUploadPath(url);
  if (!filePath) return false;
  try {
    await fs.promises.unlink(filePath);
    return true;
  } catch (err) {
    if (err.code === 'ENOENT') return false;
    throw err;
  }
};

export const writeVerifiedImage = async (buffer, ext) => {
  ensureUploadDir();
  const hex = crypto.randomBytes(16).toString('hex');
  const name = `${hex}${ext}`;
  const filePath = path.join(UPLOAD_ROOT, name);
  await fs.promises.writeFile(filePath, buffer, { flag: 'wx' });
  return { url: `/uploads/${name}`, fileName: name, filePath };
};

export const isAllowedImageExtension = (name) => EXT_PATTERN.test(String(name || ''));
