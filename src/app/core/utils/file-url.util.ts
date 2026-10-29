import { environment } from '../../../environments/environment';

export function resolveFileUrl(filePath: string | null | undefined): string {
  if (!filePath) return '';

  if (filePath.startsWith('http://') || filePath.startsWith('https://')) {
    return filePath;
  }

  const origin = environment.apiBaseUrl.replace(/\/api\/?$/, '');

  if (filePath.startsWith('/uploads/')) {
    return `${origin}${filePath}`;
  }

  const token = typeof localStorage !== 'undefined' ? localStorage.getItem('token') : null;
  const tokenQuery = token ? `&token=${encodeURIComponent(token)}` : '';

  return `${origin}/api/storage/file?key=${encodeURIComponent(filePath)}${tokenQuery}`;
}
