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
import {
  extractDomain,
  generateEmailCandidates,
  guessCompanyNameFromDomain,
  splitFullName,
} from './emailPatterns';
import { storage } from './storage';
import {
  interpolateVars,
  parseTemplateMarkdown,
  renderTemplateLocally,
  TemplateVariables,
} from './templateEngine';

export const GEMINI_PRIMARY_MODEL = 'gemini-3.5-flash-lite';
const GEMINI_FALLBACK_MODEL = 'gemini-2.5-flash-lite';
export const LOCAL_LINKEDIN_SCRAPER_URL = 'http://127.0.0.1:8787';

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
  recipientRoleDescription?: string;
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

export interface LinkedInLookupResult {
  enriched: boolean;
  fullName: string;
  role?: string;
  roleDescription?: string;
  companyName?: string;
  companyUrl?: string;
  companyBlurb?: string;
  companyDomain?: string;
  about?: string;
  email?: string;
  provider?: string;
  notice?: string;
}

async function callGeminiDirect(
  apiKey: string,
  systemPrompt: string,
  userPrompt: string,
  useSearch = false
): Promise<{ text: string; model: string }> {
  const models = [GEMINI_PRIMARY_MODEL, GEMINI_FALLBACK_MODEL];
  let lastError = 'Gemini request failed.';

  for (const model of models) {
    const payload: Record<string, unknown> = {
      contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
      generationConfig: { temperature: 0.4 },
    };
    if (systemPrompt) {
      payload.systemInstruction = { parts: [{ text: systemPrompt }] };
    }
    if (useSearch) {
      payload.tools = [{ google_search: {} }];
    }

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify(payload),
      }
    );

    if (res.ok) {
      const data = (await res.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
      };
      const text =
        data.candidates?.[0]?.content?.parts
          ?.map((part) => part.text || '')
          .join('')
          .trim() || '';
      if (!text) {
        throw new Error('Gemini returned an empty response.');
      }
      return { text, model };
    }

    const errJson = (await res.json().catch(() => ({}))) as {
      error?: { message?: string };
    };
    lastError =
      errJson.error?.message || `Gemini returned HTTP ${res.status}.`;

    if (res.status !== 404 && res.status !== 400) {
      break;
    }
  }

  throw new Error(lastError);
}

async function callGemini(
  systemPrompt: string,
  userPrompt: string,
  workspace: WorkspaceId,
  options?: { useSearch?: boolean }
): Promise<{ text: string; model: string }> {
  const browserKey = storage.getGeminiApiKey(workspace);
  if (browserKey) {
    return callGeminiDirect(
      browserKey,
      systemPrompt,
      userPrompt,
      Boolean(options?.useSearch)
    );
  }

  // Dev-only proxy reading local `.env` (never active on GitHub Pages)
  if (import.meta.env.DEV) {
    const res = await fetch('/__local_gemini/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemPrompt,
        userPrompt,
        useSearch: Boolean(options?.useSearch),
      }),
    });
    if (res.ok) {
      return (await res.json()) as { text: string; model: string };
    }
    if (res.status !== 501 && res.status !== 404) {
      const errBody = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(errBody.error || `Gemini error (HTTP ${res.status})`);
    }
  }

  throw new Error('NO_GEMINI_KEY');
}

export async function testGeminiApiKey(
  apiKey: string
): Promise<{ ok: boolean; model: string }> {
  const cleaned = apiKey.trim();
  if (!cleaned) {
    throw new Error('Enter a Gemini API key first.');
  }
  const { model } = await callGeminiDirect(
    cleaned,
    '',
    'Reply with exactly: OK',
    false
  );
  return { ok: true, model };
}

export async function checkApiHealth(
  workspace: WorkspaceId = 'default'
): Promise<ApiHealth | null> {
  const browserKey = storage.getGeminiApiKey(workspace);
  if (browserKey) {
    return {
      ok: true,
      configured: true,
      model: GEMINI_PRIMARY_MODEL,
      source: 'browser',
    };
  }

  if (import.meta.env.DEV) {
    try {
      const res = await fetch('/__local_gemini/health', { method: 'GET' });
      if (res.ok) {
        const data = (await res.json()) as ApiHealth;
        if (data.configured) return data;
      }
    } catch {
      // Dev proxy unavailable
    }
  }

  return null;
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

  const fallback: CompanyInfoResult = {
    companyName: guessedName || 'Company',
    domain,
    url: normalizedUrl,
    blurb: guessedName ? `building at ${guessedName}` : '',
    summarizedByAi: false,
    source: 'local',
  };

  if (!domain) return fallback;

  const health = await checkApiHealth(workspace);
  if (!health?.configured) return fallback;

  const systemPrompt =
    'Given a company URL and domain, write a single casual, understated sentence (max 18 words) describing what the company does. Avoid buzzwords and hype. Respond ONLY with valid JSON: {"companyName": "...", "blurb": "..."}.';
  const userPrompt = `Company URL: ${normalizedUrl}\nDomain: ${domain}`;

  try {
    let text = '';
    try {
      const res = await callGemini(systemPrompt, userPrompt, workspace, {
        useSearch: true,
      });
      text = res.text;
    } catch {
      const res = await callGemini(systemPrompt, userPrompt, workspace, {
        useSearch: false,
      });
      text = res.text;
    }

    const match = text.match(/\{[\s\S]*\}/);
    if (match) {
      const parsed = JSON.parse(match[0]) as {
        companyName?: string;
        blurb?: string;
      };
      if (parsed.blurb?.trim()) {
        return {
          companyName: parsed.companyName?.trim() || guessedName || 'Company',
          domain,
          url: normalizedUrl,
          blurb: parsed.blurb.trim(),
          summarizedByAi: true,
          source: 'api',
        };
      }
    }
  } catch {
    // Fall back cleanly to domain name extraction
  }

  return fallback;
}

export async function findEmailCandidates(
  fullName: string,
  urlOrDomain: string
): Promise<FindEmailResult> {
  const domain = extractDomain(urlOrDomain);
  return {
    domain,
    hasMx: null,
    candidates: generateEmailCandidates(fullName, domain),
    source: 'local',
  };
}

export function parseNameFromLinkedInUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const candidate = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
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
  url: string
): Promise<LinkedInLookupResult> {
  const trimmed = url.trim();
  const normalizedUrl = trimmed
    ? /^https?:\/\//i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`
    : '';
  const fallbackName = parseNameFromLinkedInUrl(normalizedUrl);
  if (!fallbackName) {
    throw new Error('Enter a valid LinkedIn profile URL (linkedin.com/in/...).');
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 75000);

  try {
    const res = await fetch(`${LOCAL_LINKEDIN_SCRAPER_URL}/scrape`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: normalizedUrl }),
      signal: controller.signal,
    });

    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      name?: string;
      company?: string;
      companyUrl?: string;
      companyAbout?: string;
      role?: string;
      description?: string;
      about?: string;
      error?: string;
    };

    if (res.ok && data.ok) {
      const fullName = data.name?.trim() || fallbackName;
      const role = data.role?.trim() || undefined;
      const companyName = data.company?.trim() || undefined;
      const companyUrl = data.companyUrl?.trim() || undefined;
      const companyBlurb = data.companyAbout?.trim() || undefined;
      const roleDescription = data.description?.trim() || undefined;
      const about = data.about?.trim() || undefined;

      const filledParts = [
        fullName ? 'name' : '',
        companyName ? 'employer' : '',
        companyUrl ? 'company URL' : '',
        companyBlurb ? 'company bio' : '',
        role ? 'role' : '',
        roleDescription ? 'description' : '',
      ].filter(Boolean);

      return {
        enriched: true,
        fullName,
        role,
        roleDescription,
        companyName,
        companyUrl,
        companyBlurb,
        about,
        provider: 'local-flask',
        notice:
          filledParts.length > 0
            ? `Scraped ${filledParts.join(', ')} from LinkedIn.`
            : 'LinkedIn profile scraped.',
      };
    }

    return {
      enriched: false,
      fullName: fallbackName,
      notice: data.error
        ? `${data.error} — filled name from URL.`
        : `Local scraper returned HTTP ${res.status} — filled name from URL.`,
    };
  } catch {
    return {
      enriched: false,
      fullName: fallbackName,
      notice:
        'Local Flask scraper not reachable on :8787 — filled name from URL.',
    };
  } finally {
    window.clearTimeout(timeoutId);
  }
}

function parseSubjectAndBody(raw: string): { subject: string; body: string } {
  const trimmed = raw.trim();
  try {
    const match = trimmed.match(/\{[\s\S]*\}/);
    if (match) {
      const parsed = JSON.parse(match[0]) as {
        subject?: string;
        body?: string;
      };
      if (parsed.subject && parsed.body) {
        return { subject: parsed.subject.trim(), body: parsed.body.trim() };
      }
    }
  } catch {
    // Fall back to line parsing
  }

  const subjectMatch = trimmed.match(/^subject:\s*(.+)$/im);
  if (subjectMatch) {
    return {
      subject: subjectMatch[1].trim(),
      body: trimmed
        .replace(/^subject:\s*.+\n?/im, '')
        .replace(/^body:\s*/im, '')
        .trim(),
    };
  }
  return { subject: 'quick question', body: trimmed };
}

function buildTemplateEmail(input: GenerateEmailInput): {
  subject: string;
  body: string;
} {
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
  const company =
    input.companyName || guessCompanyNameFromDomain(input.companyUrl) || 'your team';
  const blurb = input.companyBlurb.trim().replace(/\.$/, '');
  const intro = input.senderIntro.trim().replace(/\.$/, '');
  const senderName = input.senderName.trim() || '[Your Name]';
  const linkLine =
    input.websiteUrl?.trim() || input.senderLink.trim()
      ? `\n${(input.websiteUrl || input.senderLink).trim()}`
      : '';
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
    ? `Hi ${firstName},\n\n${opener} ${introSentence}\n\n${askByGoal[input.goal]}\n\nBest,\n${senderName}${linkLine}`
    : `Hi ${firstName},\n\n${opener}\n\n${introSentence}\n\n${askByGoal[input.goal]}\n\nThanks,\n${senderName}${linkLine}`;

  return { subject: subjectByGoal[input.goal], body };
}

export async function generateColdEmail(
  input: GenerateEmailInput,
  workspace: WorkspaceId = 'default'
): Promise<GenerateEmailResult> {
  const health = await checkApiHealth(workspace);
  if (!health?.configured) {
    return {
      ...buildTemplateEmail(input),
      mode: 'template',
    };
  }

  const firstName = splitFullName(input.recipientName).firstName || 'there';
  const company =
    input.companyName || guessCompanyNameFromDomain(input.companyUrl) || 'your team';
  const website = input.websiteUrl?.trim() || input.senderLink.trim();
  const maxWords = input.length === 'ultra-short' ? 70 : 110;
  const hasExtra = Boolean(input.extraContext?.trim());
  const hasPreloaded = Boolean(input.preloadedContext?.trim());
  const hasResume = Boolean(input.resumeContext?.trim());

  const vars: TemplateVariables = {
    recipient_first_name: firstName,
    recipient_name: input.recipientName.trim() || 'there',
    company,
    sender_name: input.senderName.trim() || '',
    sender_link: website,
    resume_link: input.resumeLink?.trim() || '',
    github_url: input.githubUrl?.trim() || '',
    website_url: website,
    linkedin_url: input.linkedinUrl?.trim() || '',
    customLinks: input.customLinks,
  };

  try {
    // Template mode with verbatim [fixed] block preservation
    if (input.template?.content.trim()) {
      const segments = parseTemplateMarkdown(input.template.content);
      const aiSlots = segments.filter((seg) => seg.type === 'ai');
      const fallbackSubject = interpolateVars(
        input.template.subject.trim() || `quick question re: ${company.toLowerCase()}`,
        vars
      );

      if (aiSlots.length === 0) {
        return {
          subject: fallbackSubject,
          body: segments
            .map((seg) => interpolateVars(seg.content, vars))
            .join('')
            .replace(/\n{3,}/g, '\n\n')
            .trim(),
          mode: 'ai',
        };
      }

      const outline = segments
        .map((seg) => {
          if (seg.type === 'fixed') {
            return `[FIXED - DO NOT CHANGE]\n${interpolateVars(seg.content, vars)}\n[/FIXED]`;
          }
          if (seg.type === 'ai') {
            return `<<SLOT_${seg.slotIndex}: ${seg.content}>>`;
          }
          return interpolateVars(seg.content, vars);
        })
        .join('');

      const systemPrompt = [
        'You fill ONLY the editable <<SLOT_N: ...>> placeholders inside a cold email template.',
        'Rules:',
        '- NEVER rewrite or repeat the [FIXED] text — it stays verbatim.',
        '- Plain text only, zero emojis, zero hype ("hope this finds you well", "thrilled", "synergy").',
        '- Keep every slot concise, natural, and understated.',
        '- Analyze the target role, company, and additional context, then select ONLY the 1-2 strongest, most directly relevant projects, internships, or skills from the background/resume notes. Ignore unrelated items and starter placeholder instructions.',
        `- Return ONLY valid JSON: {"subject": "...", "slots": ["<SLOT_0>", "<SLOT_1>", ...]} with exactly ${aiSlots.length} strings in "slots".`,
      ].join('\n');

      const userPrompt = [
        `Template outline:\n${outline}`,
        `Suggested subject: ${fallbackSubject}`,
        `Recipient name: ${vars.recipient_name}`,
        input.recipientRole ? `Recipient role: ${input.recipientRole}` : '',
        input.recipientRoleDescription
          ? `Recipient most recent role description: ${input.recipientRoleDescription.trim()}`
          : '',
        `Company: ${company}`,
        input.companyBlurb ? `Brief company blurb: ${input.companyBlurb}` : '',
        input.senderIntro ? `Sender intro: ${input.senderIntro}` : '',
        input.contextTrigger ? `Hook type: ${input.contextTrigger}` : '',
        hasExtra ? `Additional context: ${input.extraContext!.trim()}` : '',
        hasPreloaded
          ? `Sender background notes:\n${input.preloadedContext!.trim().slice(0, 3000)}`
          : '',
        hasResume
          ? `Sender resume highlights:\n${input.resumeContext!.trim().slice(0, 4000)}`
          : '',
      ]
        .filter(Boolean)
        .join('\n\n');

      const { text } = await callGemini(systemPrompt, userPrompt, workspace);
      let subject = fallbackSubject;
      let slots: string[] = aiSlots.map(() => '');

      const match = text.match(/\{[\s\S]*\}/);
      if (match) {
        const parsed = JSON.parse(match[0]) as {
          subject?: string;
          slots?: unknown[];
        };
        if (parsed.subject?.trim()) subject = parsed.subject.trim();
        if (Array.isArray(parsed.slots)) {
          slots = aiSlots.map((_, idx) =>
            parsed.slots?.[idx] !== undefined
              ? String(parsed.slots[idx]).trim()
              : ''
          );
        }
      }

      const body = segments
        .map((seg) =>
          seg.type === 'ai'
            ? slots[seg.slotIndex ?? 0] || ''
            : interpolateVars(seg.content, vars)
        )
        .join('')
        .replace(/\n{3,}/g, '\n\n')
        .trim();

      return { subject, body, mode: 'ai' };
    }

    // Standard freeform generation
    const systemPrompt = [
      'You write concise, natural cold emails that actually get replies.',
      'Rules:',
      `- Maximum ${maxWords} words in the email body.`,
      '- Plain text only, zero emojis, zero hype ("I hope this email finds you well", "thrilled", "game-changer", "synergy").',
      '- Light, understated mention of what the company does — never over-specific or creepy.',
      hasExtra
        ? '- Open right after the greeting using Additional context as the natural hook, then flow smoothly into the 1-line intro and ask.'
        : '- Keep it standard and minimal-context.',
      hasPreloaded || hasResume
        ? '- Analyze the target role, company, and additional context, then select ONLY the 1-2 strongest, most directly relevant projects, internships, or skills from the background/resume notes. Ignore unrelated items and starter placeholder instructions.'
        : '',
      '- One clear, low-friction call to action.',
      '- Subject line: 2 to 5 words, lowercase or natural sentence case.',
      '- Respond ONLY with valid JSON: {"subject": "...", "body": "..."}.',
    ]
      .filter(Boolean)
      .join('\n');

    const userPrompt = [
      `Recipient name: ${vars.recipient_name}`,
      input.recipientRole ? `Recipient role: ${input.recipientRole}` : '',
      input.recipientRoleDescription
        ? `Recipient most recent role description: ${input.recipientRoleDescription.trim()}`
        : '',
      `Company: ${company}`,
      input.companyUrl ? `Company URL: ${input.companyUrl}` : '',
      input.companyBlurb ? `Brief company blurb: ${input.companyBlurb}` : '',
      `Sender name: ${vars.sender_name}`,
      `Sender intro: ${input.senderIntro || ''}`,
      input.contextTrigger ? `Hook type: ${input.contextTrigger}` : '',
      hasExtra ? `Additional context: ${input.extraContext!.trim()}` : '',
      hasPreloaded
        ? `Sender background notes:\n${input.preloadedContext!.trim().slice(0, 3000)}`
        : '',
      hasResume
        ? `Sender resume highlights:\n${input.resumeContext!.trim().slice(0, 4000)}`
        : '',
    ]
      .filter(Boolean)
      .join('\n');

    const { text } = await callGemini(systemPrompt, userPrompt, workspace);
    const { subject, body } = parseSubjectAndBody(text);
    return { subject, body, mode: 'ai' };
  } catch (err) {
    return {
      ...buildTemplateEmail(input),
      mode: 'template',
      notice:
        err instanceof Error && err.message !== 'NO_GEMINI_KEY'
          ? `${err.message} — fell back to template mode.`
          : 'No Gemini API key configured — using template mode.',
    };
  }
}
