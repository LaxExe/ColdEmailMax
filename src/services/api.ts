import {
  ApiHealth,
  ContextTrigger,
  EmailCandidate,
  EmailGoal,
  EmailLength,
  EmailTemplate,
  GenerationMode,
  WorkspaceId,
} from '../types';
import { renderTemplateLocally } from './templateEngine';
import {
  extractDomain,
  generateEmailCandidates,
  guessCompanyNameFromDomain,
  splitFullName,
} from './emailPatterns';
import { storage } from './storage';

export interface CompanyInfoResult {
  companyName: string;
  domain: string;
  url: string;
  blurb: string;
  summarizedByAi: boolean;
  source: 'api' | 'local';
}

export interface FindEmailResult {
  domain: string;
  hasMx: boolean | null;
  candidates: EmailCandidate[];
  source: 'api' | 'local';
}

export interface GenerateEmailInput {
  recipientName: string;
  recipientRole: string;
  recipientEmail: string;
  companyName: string;
  companyUrl: string;
  companyBlurb: string;
  senderName: string;
  senderIntro: string;
  senderLink: string;
  resumeLink?: string;
  githubUrl?: string;
  websiteUrl?: string;
  linkedinUrl?: string;
  customLinks?: Record<string, string>;
  extraContext?: string;
  contextTrigger?: ContextTrigger;
  preloadedContext?: string;
  resumeContext?: string;
  template?: EmailTemplate | null;
  goal: EmailGoal;
  length: EmailLength;
}

export interface GenerateEmailResult {
  subject: string;
  body: string;
  mode: GenerationMode;
  notice?: string;
}

function getBaseUrl(override?: string, workspace: WorkspaceId = 'default'): string {
  const raw = override !== undefined ? override : storage.getEffectiveApiBaseUrl(workspace);
  return raw.trim().replace(/\/+$/, '');
}

export async function checkApiHealth(
  apiBaseOverride?: string,
  workspace: WorkspaceId = 'default'
): Promise<ApiHealth | null> {
  const baseUrl = getBaseUrl(apiBaseOverride, workspace);
  if (!baseUrl) return null;

  const res = await fetch(`${baseUrl}/api/health`, { method: 'GET' });
  if (!res.ok) {
    throw new Error(`Health check returned HTTP ${res.status}`);
  }
  return (await res.json()) as ApiHealth;
}

export async function fetchCompanyBlurb(
  url: string,
  workspace: WorkspaceId = 'default'
): Promise<CompanyInfoResult> {
  const domain = extractDomain(url);
  const guessedName = guessCompanyNameFromDomain(domain);
  const normalizedUrl = url.trim()
    ? /^https?:\/\//i.test(url.trim())
      ? url.trim()
      : `https://${url.trim()}`
    : '';

  const baseUrl = getBaseUrl(undefined, workspace);
  if (!baseUrl) {
    return {
      companyName: guessedName || 'Company',
      domain,
      url: normalizedUrl,
      blurb: guessedName ? `building at ${guessedName}` : '',
      summarizedByAi: false,
      source: 'local',
    };
  }

  const res = await fetch(`${baseUrl}/api/company-info`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url: normalizedUrl }),
  });

  if (!res.ok) {
    const errBody = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(errBody.error || `Scan failed (HTTP ${res.status})`);
  }

  const data = (await res.json()) as {
    companyName: string;
    domain: string;
    url: string;
    blurb: string;
    summarizedByAi: boolean;
  };

  return {
    ...data,
    source: 'api',
  };
}

export async function findEmailCandidates(
  fullName: string,
  urlOrDomain: string,
  workspace: WorkspaceId = 'default'
): Promise<FindEmailResult> {
  const domain = extractDomain(urlOrDomain);
  const localCandidates = generateEmailCandidates(fullName, domain);
  const baseUrl = getBaseUrl(undefined, workspace);

  if (!baseUrl || !domain) {
    return {
      domain,
      hasMx: null,
      candidates: localCandidates,
      source: 'local',
    };
  }

  const { firstName, lastName } = splitFullName(fullName);
  try {
    const res = await fetch(`${baseUrl}/api/find-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ firstName, lastName, domain }),
    });
    if (!res.ok) {
      return { domain, hasMx: null, candidates: localCandidates, source: 'local' };
    }
    const data = (await res.json()) as {
      domain: string;
      hasMx: boolean | null;
      candidates: EmailCandidate[];
    };
    return {
      domain: data.domain,
      hasMx: data.hasMx,
      candidates: data.candidates?.length ? data.candidates : localCandidates,
      source: 'api',
    };
  } catch {
    return { domain, hasMx: null, candidates: localCandidates, source: 'local' };
  }
}

function buildTemplateEmail(input: GenerateEmailInput): { subject: string; body: string } {
  if (input.template) {
    return renderTemplateLocally(input.template, {
      recipientName: input.recipientName,
      recipientRole: input.recipientRole,
      companyName:
        input.companyName || guessCompanyNameFromDomain(input.companyUrl) || '',
      companyBlurb: input.companyBlurb,
      senderName: input.senderName,
      senderIntro: input.senderIntro,
      senderLink: input.senderLink,
      resumeLink: input.resumeLink,
      githubUrl: input.githubUrl,
      websiteUrl: input.websiteUrl,
      linkedinUrl: input.linkedinUrl,
      customLinks: input.customLinks,
      extraContext: input.extraContext,
      resumeContext: input.resumeContext,
      preloadedContext: input.preloadedContext,
      goal: input.goal,
    });
  }

  const firstName = splitFullName(input.recipientName).firstName || 'there';
  const company = input.companyName || guessCompanyNameFromDomain(input.companyUrl) || 'your team';
  const blurb = input.companyBlurb.trim().replace(/\.$/, '');
  const intro = input.senderIntro.trim().replace(/\.$/, '');
  const senderName = input.senderName.trim() || '[Your Name]';
  const linkLine = input.senderLink.trim() ? `\n${input.senderLink.trim()}` : '';
  const isUltraShort = input.length === 'ultra-short';

  const extra = (input.extraContext || '').trim().replace(/\.$/, '');
  const introSentence = intro
    ? `${intro}.`
    : `I'm reaching out because what you're building overlaps with what I'm focused on.`;

  const subjectByGoal: Record<EmailGoal, string> = {
    chat: `quick question re: ${company.toLowerCase()}`,
    feedback: `quick question about ${company.toLowerCase()}`,
    role: `${company.toLowerCase()} — quick note`,
    partnership: `idea for ${company.toLowerCase()}`,
    custom: `quick note`,
  };

  const askByGoal: Record<EmailGoal, string> = {
    chat: 'Open to a quick 10-minute chat next week?',
    feedback: 'Would love your quick take if you have a minute to reply.',
    role: 'Are you open to a brief intro chat about working with the team?',
    partnership: 'Worth a quick 10-minute chat to see if there is a fit?',
    custom: 'Open to connecting briefly this week?',
  };

  const subject = subjectByGoal[input.goal];
  const ask = askByGoal[input.goal];

  let opener: string;
  if (extra) {
    const hookSentence = `${extra.charAt(0).toUpperCase() + extra.slice(1)}.`;
    opener = blurb
      ? `${hookSentence} Liked what ${company} is doing (${blurb.charAt(0).toLowerCase() + blurb.slice(1)}).`
      : hookSentence;
  } else {
    opener = blurb
      ? `Came across ${company} recently — ${blurb.charAt(0).toLowerCase() + blurb.slice(1)}.`
      : `Came across ${company} recently and wanted to reach out briefly.`;
  }

  const body = isUltraShort
    ? `Hi ${firstName},\n\n${opener} ${introSentence}\n\n${ask}\n\nBest,\n${senderName}${linkLine}`
    : `Hi ${firstName},\n\n${opener}\n\n${introSentence}\n\n${ask}\n\nThanks,\n${senderName}${linkLine}`;

  return { subject, body };
}

export interface LinkedInLookupResult {
  enriched: boolean;
  fullName: string;
  role?: string;
  companyName?: string;
  companyUrl?: string;
  companyDomain?: string;
  email?: string;
  provider?: string;
  notice?: string;
}

export function parseNameFromLinkedInUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let slug = '';
  try {
    const parsed = new URL(candidate);
    if (!/(^|\.)linkedin\.com$/i.test(parsed.hostname)) return '';
    const match = parsed.pathname.match(/^\/in\/([^/?#]+)/i);
    if (!match?.[1]) return '';
    slug = decodeURIComponent(match[1]);
  } catch {
    return '';
  }

  const cleaned = slug
    .replace(/-[0-9a-f]{6,}$/i, '')
    .replace(/-\d{3,}$/g, '');
  const parts = cleaned
    .split(/[-_]+/)
    .map((part) => part.replace(/[^a-zA-Z]/g, ''))
    .filter(Boolean);
  if (parts.length > 2 && /\d/.test(slug.split('-').pop() || '')) {
    parts.pop();
  }
  return parts
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

export async function lookupLinkedInProfile(
  url: string,
  workspace: WorkspaceId = 'default'
): Promise<LinkedInLookupResult> {
  const fallbackName = parseNameFromLinkedInUrl(url);
  if (!fallbackName) {
    throw new Error('Enter a valid LinkedIn profile URL (linkedin.com/in/...).');
  }

  const baseUrl = getBaseUrl(undefined, workspace);
  if (!baseUrl) {
    return {
      enriched: false,
      fullName: fallbackName,
      notice:
        'Filled name from LinkedIn URL. Connect backend with APOLLO_API_KEY or PDL_API_KEY for full company & email lookup.',
    };
  }

  try {
    const res = await fetch(`${baseUrl}/api/linkedin-lookup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
    });
    if (!res.ok) {
      const errBody = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(errBody.error || `LinkedIn lookup failed (HTTP ${res.status})`);
    }
    return (await res.json()) as LinkedInLookupResult;
  } catch (err) {
    if (err instanceof Error && err.message.includes('valid LinkedIn')) {
      throw err;
    }
    return {
      enriched: false,
      fullName: fallbackName,
      notice:
        'Could not reach enrichment API — filled name from LinkedIn URL.',
    };
  }
}

export async function generateColdEmail(
  input: GenerateEmailInput,
  workspace: WorkspaceId = 'default'
): Promise<GenerateEmailResult> {
  const baseUrl = getBaseUrl(undefined, workspace);

  if (baseUrl) {
    try {
      const res = await fetch(`${baseUrl}/api/generate-email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...input,
          template: undefined,
          templateSubject: input.template?.subject,
          templateContent: input.template?.content,
        }),
      });

      if (res.ok) {
        const data = (await res.json()) as { subject: string; body: string };
        return {
          subject: data.subject,
          body: data.body,
          mode: 'ai',
        };
      }

      if (res.status === 501) {
        const template = buildTemplateEmail(input);
        return {
          ...template,
          mode: 'template',
          notice: 'Backend reached, but no AI API key is set on the server yet — using template mode.',
        };
      }

      const errBody = (await res.json().catch(() => ({}))) as { error?: string };
      const template = buildTemplateEmail(input);
      return {
        ...template,
        mode: 'template',
        notice: errBody.error || `AI endpoint error (HTTP ${res.status}) — fell back to template.`,
      };
    } catch {
      const template = buildTemplateEmail(input);
      return {
        ...template,
        mode: 'template',
        notice: 'Could not reach backend API — using template mode.',
      };
    }
  }

  return {
    ...buildTemplateEmail(input),
    mode: 'template',
  };
}
