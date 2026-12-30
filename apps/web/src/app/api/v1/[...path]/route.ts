import { NextRequest, NextResponse } from 'next/server';
import { buildProxyTargetUrl } from '@/lib/proxy-utils';

export const dynamic = 'force-dynamic';

const HOP_BY_HOP_HEADERS = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
  'host',
]);

const NULL_BODY_STATUSES = new Set([204, 205, 304]);

function resolveApiBaseUrl(): string {
  return (process.env.API_INTERNAL_URL ?? 'http://localhost:4000').replace(/\/+$/, '');
}

async function proxyRequest(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
): Promise<NextResponse> {
  const { path } = await context.params;
  const targetUrl = buildProxyTargetUrl(resolveApiBaseUrl(), path, request.nextUrl.search);

  if (!targetUrl) {
    return NextResponse.json(
      {
        statusCode: 400,
        error: 'Bad Request',
        message: 'Invalid API proxy path.',
        timestamp: new Date().toISOString(),
        path: request.nextUrl.pathname,
      },
      { status: 400 },
    );
  }

  const headers = new Headers();
  request.headers.forEach((value, key) => {
    const lower = key.toLowerCase();
    // Preserve content-length for multipart uploads and range requests; drop hop-by-hop headers.
    if (!HOP_BY_HOP_HEADERS.has(lower)) {
      headers.set(key, value);
    }
  });

  const clientIp =
    request.headers.get('x-forwarded-for') ?? request.headers.get('x-real-ip') ?? undefined;
  if (clientIp) {
    headers.set('x-forwarded-for', clientIp);
  }

  const hasBody = request.method !== 'GET' && request.method !== 'HEAD';
  const fetchInit: RequestInit & { duplex?: 'half' } = {
    method: request.method,
    headers,
    body: hasBody ? request.body : undefined,
    redirect: 'manual',
    cache: 'no-store',
  };
  if (hasBody && request.body) {
    // Stream request body directly to the NestJS API without buffering large uploads in RAM.
    fetchInit.duplex = 'half';
  }

  let upstream: Response;
  try {
    upstream = await fetch(targetUrl, fetchInit);
  } catch {
    return NextResponse.json(
      {
        statusCode: 503,
        error: 'Service Unavailable',
        message: 'Unable to reach the DXR SocialFlow AI API server.',
        timestamp: new Date().toISOString(),
        path: request.nextUrl.pathname,
      },
      { status: 503 },
    );
  }

  const responseHeaders = new Headers();
  upstream.headers.forEach((value, key) => {
    const lower = key.toLowerCase();
    if (!HOP_BY_HOP_HEADERS.has(lower) && lower !== 'set-cookie') {
      responseHeaders.set(key, value);
    }
  });

  const setCookies =
    typeof upstream.headers.getSetCookie === 'function' ? upstream.headers.getSetCookie() : [];
  for (const cookie of setCookies) {
    responseHeaders.append('set-cookie', cookie);
  }

  if (NULL_BODY_STATUSES.has(upstream.status) || request.method === 'HEAD') {
    return new NextResponse(null, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: responseHeaders,
    });
  }

  // Stream response body directly (preserves HTTP Range 206 video/audio playback efficiency).
  return new NextResponse(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: responseHeaders,
  });
}

export const GET = proxyRequest;
export const POST = proxyRequest;
export const PATCH = proxyRequest;
export const PUT = proxyRequest;
export const DELETE = proxyRequest;
export const OPTIONS = proxyRequest;
