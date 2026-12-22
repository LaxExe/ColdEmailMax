import { EmailGoal, EmailTemplate, TemplateSegment } from '../types';

export interface TemplateVariables {
  recipient_first_name: string;
  recipient_name: string;
  company: string;
  sender_name: string;
  sender_link: string;
}

export interface LocalTemplateRenderInput {
  recipientName: string;
  recipientRole?: string;
  companyName: string;
  companyBlurb: string;
  senderName: string;
  senderIntro: string;
  senderLink: string;
  extraContext?: string;
  resumeContext?: string;
  preloadedContext?: string;
  goal: EmailGoal;
}

export interface ParsedFrontmatter {
  name?: string;
  description?: string;
  subject?: string;
  body: string;
}

const TOKEN_REGEX =
  /\[fixed\]([\s\S]*?)\[\/fixed\]|<!--\s*fixed\s*-->([\s\S]*?)<!--\s*\/fixed\s*-->|\{\{\s*ai:\s*([\s\S]*?)\s*\}\}|\[ai\]([\s\S]*?)\[\/ai\]/gi;

export function parseFrontmatter(raw: string): ParsedFrontmatter {
  const normalized = raw.replace(/\r\n/g, '\n');
  const match = normalized.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!match) {
    return { body: normalized.trim() };
  }

  const headerLines = match[1].split('\n');
  const meta: { name?: string; description?: string; subject?: string } = {};

  for (const line of headerLines) {
    const idx = line.indexOf(':');
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim().toLowerCase();
    const val = line
      .slice(idx + 1)
      .trim()
      .replace(/^["']|["']$/g, '');
    if (key === 'name' && val) meta.name = val;
    if (key === 'description' && val) meta.description = val;
    if (key === 'subject' && val) meta.subject = val;
  }

  return {
    ...meta,
    body: match[2].trim(),
  };
}

export function parseTemplateMarkdown(raw: string): TemplateSegment[] {
  const { body } = parseFrontmatter(raw);
  const segments: TemplateSegment[] = [];
  let lastIndex = 0;
  let slotIndex = 0;

  TOKEN_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = TOKEN_REGEX.exec(body)) !== null) {
    if (match.index > lastIndex) {
      const text = body.slice(lastIndex, match.index);
      if (text) {
        segments.push({ type: 'text', content: text });
      }
    }

    if (match[1] !== undefined || match[2] !== undefined) {
      segments.push({
        type: 'fixed',
        content: (match[1] ?? match[2] ?? '').replace(/^\n+|\n+$/g, ''),
      });
    } else if (match[3] !== undefined || match[4] !== undefined) {
      segments.push({
        type: 'ai',
        content: (match[3] ?? match[4] ?? '').trim(),
        slotIndex,
      });
      slotIndex += 1;
    }

    lastIndex = TOKEN_REGEX.lastIndex;
  }

  if (lastIndex < body.length) {
    const tail = body.slice(lastIndex);
    if (tail) {
      segments.push({ type: 'text', content: tail });
    }
  }

  return segments;
}

export function countTemplateSegments(content: string): {
  fixedCount: number;
  aiCount: number;
} {
  const segments = parseTemplateMarkdown(content);
  let fixedCount = 0;
  let aiCount = 0;
  for (const seg of segments) {
    if (seg.type === 'fixed') fixedCount += 1;
    if (seg.type === 'ai') aiCount += 1;
  }
  return { fixedCount, aiCount };
}

export function interpolateVars(text: string, vars: TemplateVariables): string {
  return text
    .replace(/\{\{\s*recipient_first_name\s*\}\}/gi, vars.recipient_first_name)
    .replace(/\{\{\s*recipient_name\s*\}\}/gi, vars.recipient_name)
    .replace(/\{\{\s*company\s*\}\}/gi, vars.company)
    .replace(/\{\{\s*sender_name\s*\}\}/gi, vars.sender_name)
    .replace(/\{\{\s*sender_link\s*\}\}/gi, vars.sender_link);
}

function normalizeSentence(text: string): string {
  const trimmed = text.trim().replace(/\.+$/, '');
  if (!trimmed) return '';
  return `${trimmed.charAt(0).toUpperCase() + trimmed.slice(1)}.`;
}

const ROLE_DOMAIN_KEYWORDS = [
  'frontend',
  'backend',
  'fullstack',
  'full-stack',
  'systems',
  'distributed',
  'infrastructure',
  'infra',
  'cloud',
  'platform',
  'ml',
  'ai',
  'llm',
  'data',
  'mobile',
  'ios',
  'android',
  'react',
  'typescript',
  'python',
  'go',
  'rust',
  'java',
  'api',
  'product',
  'design',
  'intern',
  'internship',
  'ship',
  'built',
];

function extractCandidateLines(text: string): string[] {
  if (!text.trim()) return [];
  return text
    .split(/\n+/)
    .map((line) => line.replace(/^[-*•\d.)\s]+/, '').trim())
    .filter((line) => {
      if (line.length < 20 || line.length > 180) return false;
      if (line.startsWith('#')) return false;
      const lower = line.toLowerCase();
      // Ignore starter placeholder instructions
      if (
        lower.startsWith('replace this file') ||
        lower.startsWith('optional preset') ||
        lower.startsWith('any updates pushed') ||
        lower.startsWith('keep each bullet') ||
        lower.startsWith('whenever no custom resume') ||
        lower.startsWith('whenever you don\'t upload')
      ) {
        return false;
      }
      return true;
    });
}

function tokenize(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .split(/[^a-z0-9-]+/)
      .filter((w) => w.length >= 3)
  );
}

function pickBestContextSnippet(input: LocalTemplateRenderInput): string {
  const combined = [input.resumeContext || '', input.preloadedContext || ''].join('\n');
  const candidates = extractCandidateLines(combined);
  if (candidates.length === 0) return '';

  const targetTokens = tokenize(
    [
      input.recipientRole || '',
      input.companyName || '',
      input.companyBlurb || '',
      input.extraContext || '',
    ].join(' ')
  );

  let bestLine = '';
  let bestScore = -1;

  for (const line of candidates) {
    const lineTokens = tokenize(line);
    let score = 0;

    for (const token of lineTokens) {
      if (targetTokens.has(token)) {
        score += 3;
      } else if (ROLE_DOMAIN_KEYWORDS.includes(token)) {
        score += 1;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestLine = line;
    }
  }

  return bestScore > 0 ? bestLine.replace(/\.+$/, '') : '';
}

function fillAiSlotLocally(
  instruction: string,
  input: LocalTemplateRenderInput
): string {
  const lower = instruction.toLowerCase();
  const company = input.companyName.trim() || 'your team';
  const blurb = input.companyBlurb.trim().replace(/\.+$/, '');
  const extra = (input.extraContext || '').trim().replace(/\.+$/, '');
  const intro = input.senderIntro.trim().replace(/\.+$/, '');
  const bestContext = pickBestContextSnippet(input);

  if (
    lower.includes('hook') ||
    lower.includes('open') ||
    lower.includes('trigger') ||
    lower.includes('compliment') ||
    lower.includes('reason')
  ) {
    if (extra) {
      return normalizeSentence(extra);
    }
    if (blurb) {
      const loweredBlurb = blurb.charAt(0).toLowerCase() + blurb.slice(1);
      return `Came across ${company} recently — ${loweredBlurb}.`;
    }
    return `Came across ${company} recently and wanted to reach out briefly.`;
  }

  if (
    lower.includes('question') ||
    lower.includes('feedback') ||
    lower.includes('ask')
  ) {
    if (extra && !lower.includes('open')) {
      return normalizeSentence(extra);
    }
    if (input.goal === 'feedback') {
      return `Quick question: what has been the trickiest part of scaling ${company} so far?`;
    }
    return `Would love your quick take if you have a minute to reply.`;
  }

  if (
    lower.includes('bridge') ||
    lower.includes('connect') ||
    lower.includes('tie') ||
    lower.includes('fit') ||
    lower.includes('why')
  ) {
    if (bestContext) {
      return `Given ${company}'s focus, this felt relevant: ${bestContext.charAt(0).toLowerCase() + bestContext.slice(1)}.`;
    }
    if (blurb && extra) {
      const loweredBlurb = blurb.charAt(0).toLowerCase() + blurb.slice(1);
      return `What ${company} is doing (${loweredBlurb}) lines up closely with what I want to build next.`;
    }
    if (input.goal === 'role') {
      return `I'd love to bring that experience to what ${company} is building.`;
    }
    if (input.goal === 'partnership') {
      return `I think there could be a simple overlap worth exploring with ${company}.`;
    }
    return `I'd love to hear how your team at ${company} is thinking about what's next.`;
  }

  if (lower.includes('intro') || lower.includes('about')) {
    if (bestContext) return normalizeSentence(bestContext);
    return intro
      ? normalizeSentence(intro)
      : `I've been focused on building fast, practical software.`;
  }

  if (lower.includes('bump') || lower.includes('follow')) {
    return extra
      ? normalizeSentence(extra)
      : `Still really interested in what ${company} is building.`;
  }

  if (extra) return normalizeSentence(extra);
  if (blurb) {
    return `Really liked what ${company} is doing with ${blurb.charAt(0).toLowerCase() + blurb.slice(1)}.`;
  }
  return `Wanted to keep this brief and share a quick note on ${company}.`;
}

export function renderTemplateLocally(
  template: EmailTemplate,
  input: LocalTemplateRenderInput
): { subject: string; body: string } {
  const firstName = input.recipientName.trim().split(/\s+/)[0] || 'there';
  const vars: TemplateVariables = {
    recipient_first_name: firstName,
    recipient_name: input.recipientName.trim() || 'there',
    company: input.companyName.trim() || 'your team',
    sender_name: input.senderName.trim() || '[Your Name]',
    sender_link: input.senderLink.trim(),
  };

  const segments = parseTemplateMarkdown(template.content);
  const assembled = segments
    .map((seg) => {
      if (seg.type === 'ai') {
        return fillAiSlotLocally(seg.content, input);
      }
      return interpolateVars(seg.content, vars);
    })
    .join('')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  const subject = interpolateVars(
    template.subject.trim() || `quick note re: ${vars.company.toLowerCase()}`,
    vars
  )
    .replace(/\s+/g, ' ')
    .trim();

  return { subject, body: assembled };
}

export function serializeTemplateMarkdown(template: EmailTemplate): string {
  const lines = [
    '---',
    `name: ${template.name.trim() || 'Untitled template'}`,
    template.description.trim()
      ? `description: ${template.description.trim()}`
      : '',
    `subject: ${template.subject.trim() || 'quick question'}`,
    '---',
    '',
    template.content.trim(),
    '',
  ].filter((line, idx, arr) => {
    if (line !== '') return true;
    return idx === arr.length - 1 || arr[idx - 1] === '---';
  });

  return lines.join('\n');
}

export const BUILTIN_TEMPLATES: EmailTemplate[] = [
  {
    id: 'builtin-ultra-short-direct',
    name: 'Ultra-Short Direct',
    description: 'Under 55 words. Fast, plain, and easy to reply to from a phone.',
    subject: '{{company}} — quick note',
    content: `[fixed]Hi {{recipient_first_name}},[/fixed]

{{ai: 1 short, understated sentence mentioning what the company does}}

{{ai: 1 brief sentence introducing me and why I am reaching out}}

[fixed]Open to a quick 10-minute chat next week?

Best,
{{sender_name}}[/fixed]`,
    source: 'builtin',
    updatedAt: '2026-12-22T00:00:00.000Z',
  },
  {
    id: 'builtin-coffee-chat',
    name: 'Coffee Chat',
    description: 'Warm, low-pressure note asking for a short 10–15 minute conversation.',
    subject: 'quick chat re: {{company}}',
    content: `[fixed]Hi {{recipient_first_name}},[/fixed]

{{ai: 1 natural opening line using Additional context if present, otherwise a short note about what the company does}}

[fixed]I'm reaching out because I admire teams building thoughtfully and would love to learn from your experience.[/fixed]

[fixed]Would you have 10 minutes for a quick chat next week?

Thanks,
{{sender_name}}[/fixed]`,
    source: 'builtin',
    updatedAt: '2026-12-22T00:00:00.000Z',
  },
  {
    id: 'builtin-open-role',
    name: 'Open Role Outreach',
    description: 'Tailored note to a hiring manager or teammate after spotting an open role.',
    subject: 'quick note on the role at {{company}}',
    content: `[fixed]Hi {{recipient_first_name}},[/fixed]

{{ai: 1 short opening sentence mentioning the open role or team context}}

{{ai: 1 brief line connecting 1-2 relevant highlights from my background or resume}}

[fixed]Happy to send over anything helpful — open to a quick 10-minute intro chat?

Best,
{{sender_name}}[/fixed]`,
    source: 'builtin',
    updatedAt: '2026-12-22T00:00:00.000Z',
  },
  {
    id: 'builtin-two-internships',
    name: 'Two-Internship / Student Outreach',
    description: 'AI hook + locked 2-internship credibility block + short 10-min chat ask.',
    subject: 'quick question re: {{company}}',
    content: `[fixed]Hi {{recipient_first_name}},[/fixed]

{{ai: 1 short natural opening hook using Additional context if present, otherwise a brief 1-line mention of what the company does}}

[fixed]I've completed two software engineering internships and love shipping fast, practical products with small teams.[/fixed]

{{ai: 1 brief sentence connecting my background to the company or role without hype}}

[fixed]Open to a quick 10-minute chat next week?

Best,
{{sender_name}}[/fixed]`,
    source: 'builtin',
    updatedAt: '2026-12-22T00:00:00.000Z',
  },
  {
    id: 'builtin-warm-trigger',
    name: 'LinkedIn Post / Warm Trigger',
    description: 'Opens right away with a LinkedIn post, team hiring note, or recent news.',
    subject: 'saw your post re: {{company}}',
    content: `[fixed]Hi {{recipient_first_name}},[/fixed]

{{ai: 1 concise opening sentence referencing the LinkedIn post, team hiring, or update from Additional context}}

{{ai: 1 short line tying my intro or experience to what they shared}}

[fixed]If it makes sense to connect, would you be open to a brief chat this week?

Thanks,
{{sender_name}}[/fixed]`,
    source: 'builtin',
    updatedAt: '2026-12-22T00:00:00.000Z',
  },
  {
    id: 'builtin-feedback-question',
    name: 'Quick Feedback / Question',
    description: 'Low-pressure outreach asking one focused question instead of pitching.',
    subject: 'quick question about {{company}}',
    content: `[fixed]Hi {{recipient_first_name}},[/fixed]

{{ai: 1 light, specific sentence acknowledging what they built without overdoing it}}

{{ai: 1 focused, easy-to-answer question tailored to the company or role}}

[fixed]No worries if you're swamped — appreciate your time either way.

Best,
{{sender_name}}[/fixed]`,
    source: 'builtin',
    updatedAt: '2026-12-22T00:00:00.000Z',
  },
  {
    id: 'builtin-engineering-peer',
    name: 'Engineering Peer Note',
    description: 'Concise peer-to-peer note for reaching out to engineers or founders directly.',
    subject: 'quick hello from a fellow builder',
    content: `[fixed]Hi {{recipient_first_name}},[/fixed]

{{ai: 1 brief, non-hype line about what caught my eye at {{company}}}}

[fixed]I like keeping things simple and building fast, useful software end to end.[/fixed]

{{ai: 1 short line on why I wanted to say hi or ask about their team}}

[fixed]Best,
{{sender_name}}[/fixed]`,
    source: 'builtin',
    updatedAt: '2026-12-22T00:00:00.000Z',
  },
  {
    id: 'builtin-short-followup',
    name: 'Short Follow-Up',
    description: 'Clean 3-line bump sent 4–5 business days after the first email.',
    subject: 're: {{company}}',
    content: `[fixed]Hi {{recipient_first_name}},

Quick bump in case this got buried.[/fixed]

{{ai: 1 crisp sentence reiterating why I reached out or adding one light detail}}

[fixed]No worries if now isn't the right time.

Best,
{{sender_name}}[/fixed]`,
    source: 'builtin',
    updatedAt: '2026-12-22T00:00:00.000Z',
  },
];
