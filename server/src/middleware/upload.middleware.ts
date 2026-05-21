import multer from 'multer';
import path from 'path';
import { AppError } from './error.middleware';

const storage = multer.memoryStorage();

function fileFilter(allowedTypes: string[]) {
  return (_req: Express.Request, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const mime = file.mimetype;
    
    const allowed = allowedTypes.includes(ext) || allowedTypes.some(t => mime.includes(t));
    if (allowed) {
      cb(null, true);
    } else {
      cb(new AppError(`Invalid file type. Allowed: ${allowedTypes.join(', ')}`, 400));
    }
  };
}

export const uploadResume = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: fileFilter(['.pdf', '.docx', 'pdf', 'word']),
});

export const uploadZip = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB
  fileFilter: fileFilter(['.zip', 'zip']),
});

export const uploadAvatar = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024 }, // 2MB
  fileFilter: fileFilter(['.jpg', '.jpeg', '.png', '.webp', 'jpeg', 'png', 'webp']),
});

export const uploadHtmlTemplate = multer({
  storage,
  limits: { fileSize: 1 * 1024 * 1024 }, // 1MB - HTML templates only
  fileFilter: fileFilter(['.html', 'html', 'text/html']),
});
