import type { IncomingMessage, ServerResponse } from 'http';
import { proxyScholarRequest } from '../../lib/scholarProxy';

interface VercelRequest extends IncomingMessage {
  query?: Record<string, string | string[] | undefined>;
}

interface VercelResponse extends ServerResponse {
  status?: (code: number) => VercelResponse;
  json?: (body: unknown) => void;
}

function sendJson(res: VercelResponse, statusCode: number, body: unknown) {
  const statusFn = res.status;
  const jsonFn = res.json;
  if (statusFn && jsonFn) {
    statusFn.call(res, statusCode);
    jsonFn.call(res, body);
    return;
  }
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  const parsedUrl = new URL(req.url || '/', 'http://localhost');
  const searchParams = new URLSearchParams(parsedUrl.searchParams.toString());
  searchParams.delete('scholarPath');

  let pathSegments: string[] = [];
  const rawQueryPath = req.query?.scholarPath;
  if (Array.isArray(rawQueryPath) && rawQueryPath.length > 0) {
    pathSegments = rawQueryPath.filter(Boolean);
  } else if (typeof rawQueryPath === 'string' && rawQueryPath.length > 0) {
    pathSegments = rawQueryPath.split('/').filter(Boolean);
  } else {
    const stripped = parsedUrl.pathname.replace(/^\/api\/scholar\/?/, '');
    pathSegments = stripped.split('/').filter(Boolean);
  }

  const [repo = '', ...rest] = pathSegments;
  const restPath = rest.join('/');

  const result = await proxyScholarRequest(repo, restPath, searchParams, 8500);
  const bodyObj =
    typeof result.body === 'object' && result.body !== null
      ? (result.body as Record<string, unknown>)
      : null;
  if (result.status === 200 && !bodyObj?.upstreamError && !bodyObj?.rateLimited) {
    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
  }

  sendJson(res, result.status, result.body);
}
