import { handleOptions, jsonResponse } from './_cors';

function extractLinkedInSlug(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (!/(^|\.)linkedin\.com$/i.test(parsed.hostname)) {
      return null;
    }
    const match = parsed.pathname.match(/^\/in\/([^/?#]+)/i);
    return match?.[1] ? decodeURIComponent(match[1]) : null;
  } catch {
    return null;
  }
}

function parseNameFromSlug(slug: string): string {
  const cleaned = slug
    .replace(/-[0-9a-f]{6,}$/i, '')
    .replace(/-\d{3,}$/g, '');

  const parts = cleaned
    .split(/[-_]+/)
    .map((part) => part.replace(/[^a-zA-Z]/g, ''))
    .filter(Boolean);

  // Drop trailing single random hash token if length >= 3 words
  if (parts.length > 2 && /\d/.test(slug.split('-').pop() || '')) {
    parts.pop();
  }

  return parts
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

function normalizeDomain(raw: string): string {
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
  let payload: { url?: string };
  try {
    payload = (await request.json()) as { url?: string };
  } catch {
    return jsonResponse(request, { error: 'Invalid JSON body.' }, 400);
  }

  const slug = extractLinkedInSlug(payload.url || '');
  if (!slug) {
    return jsonResponse(
      request,
      { error: 'Please provide a valid LinkedIn profile URL (linkedin.com/in/...).' },
      400
    );
  }

  const normalizedUrl = `https://www.linkedin.com/in/${slug}`;
  const fallbackName = parseNameFromSlug(slug);

  const apolloKey = process.env.APOLLO_API_KEY?.trim();
  if (apolloKey) {
    try {
      const res = await fetch('https://api.apollo.io/api/v1/people/match', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'no-cache',
          'X-Api-Key': apolloKey,
        },
        body: JSON.stringify({ linkedin_url: normalizedUrl }),
      });

      if (res.ok) {
        const data = (await res.json()) as {
          person?: {
            name?: string;
            first_name?: string;
            last_name?: string;
            title?: string;
            email?: string;
            organization?: {
              name?: string;
              website_url?: string;
              primary_domain?: string;
            };
          };
        };
        const person = data.person;
        if (person) {
          const fullName =
            person.name?.trim() ||
            [person.first_name, person.last_name].filter(Boolean).join(' ').trim() ||
            fallbackName;
          const companyUrl = person.organization?.website_url?.trim() || '';
          const companyDomain =
            person.organization?.primary_domain?.trim() ||
            normalizeDomain(companyUrl);
          return jsonResponse(request, {
            enriched: true,
            provider: 'apollo',
            fullName,
            role: person.title?.trim() || '',
            companyName: person.organization?.name?.trim() || '',
            companyUrl: companyUrl || (companyDomain ? `https://${companyDomain}` : ''),
            companyDomain,
            email: person.email?.trim() || '',
          });
        }
      }
    } catch {
      // Fall through to PDL or slug fallback
    }
  }

  const pdlKey = process.env.PDL_API_KEY?.trim();
  if (pdlKey) {
    try {
      const params = new URLSearchParams({
        api_key: pdlKey,
        profile: normalizedUrl,
      });
      const res = await fetch(
        `https://api.peopledatalabs.com/v5/person/enrich?${params.toString()}`,
        { method: 'GET' }
      );
      if (res.ok) {
        const data = (await res.json()) as {
          data?: {
            full_name?: string;
            job_title?: string;
            job_company_name?: string;
            job_company_website?: string;
            work_email?: string;
            recommended_personal_email?: string;
          };
        };
        const person = data.data;
        if (person) {
          const rawWebsite = person.job_company_website?.trim() || '';
          const companyDomain = normalizeDomain(rawWebsite);
          const companyUrl = rawWebsite
            ? /^https?:\/\//i.test(rawWebsite)
              ? rawWebsite
              : `https://${rawWebsite}`
            : '';
          return jsonResponse(request, {
            enriched: true,
            provider: 'pdl',
            fullName: person.full_name?.trim() || fallbackName,
            role: person.job_title?.trim() || '',
            companyName: person.job_company_name?.trim() || '',
            companyUrl,
            companyDomain,
            email:
              person.work_email?.trim() ||
              person.recommended_personal_email?.trim() ||
              '',
          });
        }
      }
    } catch {
      // Fall through to slug fallback
    }
  }

  return jsonResponse(request, {
    enriched: false,
    fullName: fallbackName,
    notice:
      'LinkedIn blocks direct scraping. Filled name from URL — set APOLLO_API_KEY or PDL_API_KEY on the backend for full company & email lookup.',
  });
}
