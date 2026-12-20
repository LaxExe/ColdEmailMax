import { resolveMx } from 'node:dns/promises';
import { handleOptions, jsonResponse } from './_cors';

interface EmailCandidate {
  email: string;
  pattern: string;
  confidence: 'high' | 'medium' | 'low';
}

function cleanToken(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function cleanDomain(raw: string): string {
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return '';
  try {
    const url = /^https?:\/\//i.test(trimmed) ? new URL(trimmed) : new URL(`https://${trimmed}`);
    return url.hostname.replace(/^www\./, '');
  } catch {
    return trimmed.replace(/^www\./, '').split('/')[0] || '';
  }
}

export async function OPTIONS(request: Request): Promise<Response> {
  return handleOptions(request);
}

export async function POST(request: Request): Promise<Response> {
  let payload: { firstName?: string; lastName?: string; domain?: string };
  try {
    payload = (await request.json()) as {
      firstName?: string;
      lastName?: string;
      domain?: string;
    };
  } catch {
    return jsonResponse(request, { error: 'Invalid JSON body.' }, 400);
  }

  const first = cleanToken(payload.firstName || '');
  const last = cleanToken(payload.lastName || '');
  const domain = cleanDomain(payload.domain || '');

  if (!first || !domain || !domain.includes('.')) {
    return jsonResponse(
      request,
      { error: 'Please provide at least a first name and a valid company domain.' },
      400
    );
  }

  const candidates: EmailCandidate[] = [];
  if (last) {
    candidates.push(
      { email: `${first}@${domain}`, pattern: 'first@domain', confidence: 'high' },
      { email: `${first}.${last}@${domain}`, pattern: 'first.last@domain', confidence: 'high' },
      { email: `${first[0]}${last}@${domain}`, pattern: 'flast@domain', confidence: 'medium' },
      { email: `${first}${last[0]}@${domain}`, pattern: 'firstl@domain', confidence: 'medium' },
      { email: `${first}_${last}@${domain}`, pattern: 'first_last@domain', confidence: 'low' },
      { email: `${last}@${domain}`, pattern: 'last@domain', confidence: 'low' }
    );
  } else {
    candidates.push({
      email: `${first}@${domain}`,
      pattern: 'first@domain',
      confidence: 'high',
    });
  }

  let hasMx: boolean | null = null;
  let mxRecords: string[] = [];

  try {
    const records = await resolveMx(domain);
    const sorted = records.sort((a, b) => a.priority - b.priority);
    hasMx = sorted.length > 0;
    mxRecords = sorted.slice(0, 3).map((r) => r.exchange);
  } catch {
    hasMx = false;
  }

  return jsonResponse(request, {
    domain,
    hasMx,
    mxRecords,
    candidates,
  });
}
