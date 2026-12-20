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
  companyName: string;
  companyBlurb: string;
  senderName: string;
  senderIntro: string;
  senderLink: string;
  extraContext?: string;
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

function fillAiSlotLocally(
  instruction: string,
  input: LocalTemplateRenderInput
): string {
  const lower = instruction.toLowerCase();
  const company = input.companyName.trim() || 'your team';
  const blurb = input.companyBlurb.trim().replace(/\.+$/, '');
  const extra = (input.extraContext || '').trim().replace(/\.+$/, '');
  const intro = input.senderIntro.trim().replace(/\.+$/, '');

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
    return intro
      ? normalizeSentence(intro)
      : `I've been focused on building fast, practical software.`;
  }

  if (extra) return normalizeSentence(extra);
  if (blurb) return `Really liked what ${company} is doing with ${blurb.charAt(0).toLowerCase() + blurb.slice(1)}.`;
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
    template.description.trim() ? `description: ${template.description.trim()}` : '',
    `subject: ${template.subject.trim() || 'quick question'}`,
    '---',
    '',
    template.content.trim(),
    '',
  ].filter((line, idx, arr) => {
    if (line !== '') return true;
    // Preserve intentional single blank line after frontmatter and trailing newline
    return idx === arr.length - 1 || arr[idx - 1] === '---';
  });

  return lines.join('\n');
}

export const BUILTIN_TEMPLATES: EmailTemplate[] = [
  {
    id: 'builtin-two-internships',
    name: 'Two-Internship Outreach',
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
    updatedAt: '2026-12-19T00:00:00.000Z',
  },
  {
    id: 'builtin-startup-ultra-short',
    name: 'Startup Founder (Ultra-Short)',
    description: 'Under 65 words. Brief AI hook followed by a tight fixed intro and direct ask.',
    subject: '{{company}} — quick note',
    content: `[fixed]Hi {{recipient_first_name}},[/fixed]

{{ai: 1 short, understated sentence mentioning what the company does}}

[fixed]I'm a builder who ships quickly and likes working close to product. Worth a 10-minute intro chat?

Best,
{{sender_name}}[/fixed]`,
    source: 'builtin',
    updatedAt: '2026-12-19T00:00:00.000Z',
  },
  {
    id: 'builtin-warm-trigger',
    name: 'Warm Trigger (LinkedIn / News)',
    description: 'Opens with a LinkedIn post, team hiring note, or news item, then ties in cleanly.',
    subject: 'saw your post re: {{company}}',
    content: `[fixed]Hi {{recipient_first_name}},[/fixed]

{{ai: 1 concise opening sentence referencing the LinkedIn post, summer hiring, or open role from Additional context}}

[fixed]I've done two internships across full-stack and product engineering and have been keeping an eye on teams building cleanly.[/fixed]

{{ai: 1 short line bridging why I'm reaching out right now}}

[fixed]If it makes sense to connect, would you be open to a brief chat this week?

Thanks,
{{sender_name}}[/fixed]`,
    source: 'builtin',
    updatedAt: '2026-12-19T00:00:00.000Z',
  },
  {
    id: 'builtin-feedback-question',
    name: 'Quick Feedback / Question',
    description: 'Low-pressure outreach asking one focused question instead of pitching.',
    subject: 'quick question about {{company}}',
    content: `[fixed]Hi {{recipient_first_name}},[/fixed]

{{ai: 1 light, specific sentence acknowledging what they built without overdoing it}}

[fixed]I'm exploring similar problems after wrapping up two engineering internships.[/fixed]

{{ai: 1 focused, easy-to-answer question tailored to the company or role}}

[fixed]No worries if you're swamped — appreciate your time either way.

Best,
{{sender_name}}[/fixed]`,
    source: 'builtin',
    updatedAt: '2026-12-19T00:00:00.000Z',
  },
];
