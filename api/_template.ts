export interface ServerTemplateSegment {
  type: 'fixed' | 'ai' | 'text';
  content: string;
  slotIndex?: number;
}

export interface ServerTemplateVars {
  recipient_first_name: string;
  recipient_name: string;
  company: string;
  sender_name: string;
  sender_link: string;
  resume_link: string;
  github_url: string;
  website_url: string;
  linkedin_url: string;
  customLinks?: Record<string, string>;
}

const TOKEN_REGEX =
  /\[fixed\]([\s\S]*?)\[\/fixed\]|<!--\s*fixed\s*-->([\s\S]*?)<!--\s*\/fixed\s*-->|\{\{\s*ai:\s*([\s\S]*?)\s*\}\}|\[ai\]([\s\S]*?)\[\/ai\]/gi;

function stripFrontmatter(raw: string): string {
  const normalized = raw.replace(/\r\n/g, '\n');
  const match = normalized.match(/^---\n[\s\S]*?\n---\n?([\s\S]*)$/);
  return match ? match[1].trim() : normalized.trim();
}

export function parseTemplateSegments(raw: string): ServerTemplateSegment[] {
  const body = stripFrontmatter(raw);
  const segments: ServerTemplateSegment[] = [];
  let lastIndex = 0;
  let slotIndex = 0;

  TOKEN_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = TOKEN_REGEX.exec(body)) !== null) {
    if (match.index > lastIndex) {
      const text = body.slice(lastIndex, match.index);
      if (text) segments.push({ type: 'text', content: text });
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
    if (tail) segments.push({ type: 'text', content: tail });
  }

  return segments;
}

export function interpolateTemplateVars(
  text: string,
  vars: ServerTemplateVars
): string {
  const website = vars.website_url || vars.sender_link || '';
  let result = text
    .replace(/\{\{\s*recipient_first_name\s*\}\}/gi, vars.recipient_first_name)
    .replace(/\{\{\s*recipient_name\s*\}\}/gi, vars.recipient_name)
    .replace(/\{\{\s*company\s*\}\}/gi, vars.company)
    .replace(/\{\{\s*sender_name\s*\}\}/gi, vars.sender_name)
    .replace(/\{\{\s*sender_link\s*\}\}/gi, website)
    .replace(/\{\{\s*resume_link\s*\}\}/gi, vars.resume_link || '')
    .replace(/\{\{\s*github_url\s*\}\}/gi, vars.github_url || '')
    .replace(/\{\{\s*website_url\s*\}\}/gi, website)
    .replace(/\{\{\s*linkedin_url\s*\}\}/gi, vars.linkedin_url || '');

  if (vars.customLinks) {
    for (const [rawKey, value] of Object.entries(vars.customLinks)) {
      const safeKey = rawKey.trim().replace(/[^a-zA-Z0-9_]/g, '');
      if (!safeKey) continue;
      const pattern = new RegExp(`\\{\\{\\s*${safeKey}\\s*\\}\\}`, 'gi');
      result = result.replace(pattern, value || '');
    }
  }

  return result;
}

export function assembleTemplate(
  segments: ServerTemplateSegment[],
  slots: string[],
  vars: ServerTemplateVars
): string {
  return segments
    .map((seg) => {
      if (seg.type === 'ai') {
        const idx = seg.slotIndex ?? 0;
        const filled = slots[idx] !== undefined ? String(slots[idx]).trim() : '';
        return filled;
      }
      return interpolateTemplateVars(seg.content, vars);
    })
    .join('')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
