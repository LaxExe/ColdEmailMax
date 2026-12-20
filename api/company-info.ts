import { detectConfiguredProvider, generateText } from './_ai';
import { handleOptions, jsonResponse } from './_cors';

const PRIVATE_HOST_PATTERNS = [
  /^localhost$/i,
  /\.local$/i,
  /\.internal$/i,
  /^127\./,
  /^10\./,
  /^192\.168\./,
  /^169\.254\./,
  /^0\./,
  /^172\.(1[6-9]|2\d|3[0-1])\./,
  /^::1$/,
  /^\[::1\]$/,
  /^fc00:/i,
  /^fe80:/i,
];

function isBlockedHostname(hostname: string): boolean {
  const clean = hostname.trim().toLowerCase();
  return PRIVATE_HOST_PATTERNS.some((pattern) => pattern.test(clean));
}

function normalizeUrl(raw: string): URL | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      return null;
    }
    if (isBlockedHostname(parsed.hostname)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractTitle(html: string): string {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return match ? decodeHtmlEntities(match[1]) : '';
}

function extractMetaDescription(html: string): string {
  const ogMatch = html.match(
    /<meta[^>]+property=["']og:description["'][^>]+content=["']([\s\S]*?)["'][^>]*>/i
  );
  if (ogMatch?.[1]) return decodeHtmlEntities(ogMatch[1]);

  const metaMatch = html.match(
    /<meta[^>]+name=["']description["'][^>]+content=["']([\s\S]*?)["'][^>]*>/i
  );
  if (metaMatch?.[1]) return decodeHtmlEntities(metaMatch[1]);

  const reverseMatch = html.match(
    /<meta[^>]+content=["']([\s\S]*?)["'][^>]+name=["']description["'][^>]*>/i
  );
  if (reverseMatch?.[1]) return decodeHtmlEntities(reverseMatch[1]);

  return '';
}

function extractVisibleText(html: string): string {
  const stripped = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]+>/g, ' ');
  return decodeHtmlEntities(stripped).slice(0, 4000);
}

function guessCompanyName(domain: string, title: string): string {
  if (title) {
    const firstChunk = title.split(/[|\-–—:•]/)[0]?.trim();
    if (firstChunk && firstChunk.length >= 2 && firstChunk.length <= 40) {
      return firstChunk;
    }
  }
  const base = domain.replace(/^www\./i, '').split('.')[0] || domain;
  return base.charAt(0).toUpperCase() + base.slice(1);
}

export async function OPTIONS(request: Request): Promise<Response> {
  return handleOptions(request);
}

export async function POST(request: Request): Promise<Response> {
  let payload: { url?: string };
  try {
    payload = (await request.json()) as { url?: string };
  } catch {
    return jsonResponse(request, { error: 'Invalid JSON body.' }, 400);
  }

  const parsedUrl = normalizeUrl(payload.url || '');
  if (!parsedUrl) {
    return jsonResponse(
      request,
      { error: 'Please provide a valid public http/https company URL.' },
      400
    );
  }

  const domain = parsedUrl.hostname.replace(/^www\./i, '');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  let html = '';
  try {
    const response = await fetch(parsedUrl.toString(), {
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (compatible; ColdEmailMaxBot/1.0; +https://laxexe.github.io/ColdEmailMax/)',
        Accept: 'text/html,application/xhtml+xml',
      },
    });
    if (!response.ok) {
      return jsonResponse(
        request,
        { error: `Could not reach website (HTTP ${response.status}).` },
        502
      );
    }
    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('text/html') && !contentType.includes('text/plain')) {
      return jsonResponse(
        request,
        { error: 'URL did not return a readable HTML page.' },
        422
      );
    }
    html = await response.text();
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === 'AbortError';
    return jsonResponse(
      request,
      {
        error: isTimeout
          ? 'Website request timed out after 8 seconds.'
          : 'Failed to fetch company website.',
      },
      502
    );
  } finally {
    clearTimeout(timeout);
  }

  const title = extractTitle(html);
  const metaDescription = extractMetaDescription(html);
  const visibleText = extractVisibleText(html);
  const companyName = guessCompanyName(domain, title);

  let blurb = metaDescription || title || `${companyName} (${domain})`;
  let summarizedByAi = false;

  if (detectConfiguredProvider()) {
    try {
      const aiBlurb = await generateText(
        'You summarize what a company does in 1 short, casual, understated sentence (max 22 words). Avoid buzzwords, hype, and overly specific or creepy details.',
        `Company: ${companyName}\nDomain: ${domain}\nTitle: ${title}\nMeta: ${metaDescription}\nPage text: ${visibleText}`
      );
      if (aiBlurb) {
        blurb = aiBlurb.replace(/^["']|["']$/g, '').trim();
        summarizedByAi = true;
      }
    } catch {
      // Fall back cleanly to meta description / title if AI call fails
    }
  }

  return jsonResponse(request, {
    companyName,
    domain,
    url: parsedUrl.toString(),
    title,
    blurb,
    summarizedByAi,
  });
}
