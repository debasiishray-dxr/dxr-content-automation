/**
 * Validates and constructs the upstream API URL for the Next.js runtime proxy.
 * Rejects path traversal attempts so callers can never escape `/api/v1/`.
 */
export function buildProxyTargetUrl(
  apiBaseUrl: string,
  segments: string[],
  search: string,
): URL | null {
  if (!Array.isArray(segments) || segments.length === 0) {
    return null;
  }

  for (const segment of segments) {
    if (!segment || segment === '.' || segment === '..') {
      return null;
    }
    if (segment.includes('/') || segment.includes('\\') || segment.includes('\0')) {
      return null;
    }
    let decoded: string;
    try {
      decoded = decodeURIComponent(segment);
    } catch {
      return null;
    }
    if (
      decoded === '.' ||
      decoded === '..' ||
      decoded.includes('/') ||
      decoded.includes('\\') ||
      decoded.includes('\0')
    ) {
      return null;
    }
  }

  const normalizedBase = apiBaseUrl.replace(/\/+$/, '');
  let baseUrl: URL;
  let targetUrl: URL;
  try {
    baseUrl = new URL(normalizedBase);
    targetUrl = new URL(`${normalizedBase}/api/v1/${segments.map(encodeURIComponent).join('/')}`);
  } catch {
    return null;
  }

  if (targetUrl.origin !== baseUrl.origin || !targetUrl.pathname.startsWith('/api/v1/')) {
    return null;
  }

  targetUrl.search = search;
  return targetUrl;
}
