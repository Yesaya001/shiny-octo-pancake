// Penyimpanan audio setlist (server only).
import path from 'path';

export const AUDIO_DIR = path.join(process.cwd(), 'public', 'uploads', 'audio');
export const AUDIO_EXT = ['.mp3', '.m4a'] as const;
export const AUDIO_MAX = 15 * 1024 * 1024;
export const audioUrl = (file: string) => `/uploads/audio/${file}`;
