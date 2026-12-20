import { detectConfiguredProvider, generateText } from './_ai';
import { handleOptions, jsonResponse } from './_cors';

interface GenerateEmailPayload {
  recipientName?: string;
  recipientRole?: string;
  recipientEmail?: string;
  companyName?: string;
  companyUrl?: string;
  companyBlurb?: string;
  senderName?: string;
  senderIntro?: string;
  extraContext?: string;
  contextTrigger?: string | null;
  preloadedContext?: string;
  resumeContext?: string;
  goal?: string;
  length?: 'ultra-short' | 'short';
}

const GOAL_INSTRUCTIONS: Record<string, string> = {
  chat: 'Ask for a brief 10-15 minute chat or quick call.',
  feedback: 'Ask a concise question or for quick feedback.',
  role: 'Express brief interest in relevant roles or working with the team.',
  partnership: 'Suggest exploring a simple, low-risk collaboration.',
  custom: 'Keep the call-to-action direct and low-friction.',
};

function parseSubjectAndBody(raw: string): { subject: string; body: string } {
  const trimmed = raw.trim();
  // Try JSON parse first
  try {
    const jsonMatch = trimmed.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]) as { subject?: string; body?: string };
      if (parsed.subject && parsed.body) {
        return {
          subject: parsed.subject.trim(),
          body: parsed.body.trim(),
        };
      }
    }
  } catch {
    // Fall back to line-based parsing
  }

  const subjectMatch = trimmed.match(/^subject:\s*(.+)$/im);
  if (subjectMatch) {
    const subject = subjectMatch[1].trim();
    const body = trimmed
      .replace(/^subject:\s*.+\n?/im, '')
      .replace(/^body:\s*/im, '')
      .trim();
    return { subject, body };
  }

  return { subject: 'quick question', body: trimmed };
}

export async function OPTIONS(request: Request): Promise<Response> {
  return handleOptions(request);
}

export async function POST(request: Request): Promise<Response> {
  const provider = detectConfiguredProvider();
  if (!provider) {
    return jsonResponse(
      request,
      {
        error:
          'No server-side AI API key configured yet. Set GEMINI_API_KEY, OPENAI_API_KEY, or ANTHROPIC_API_KEY on the backend host.',
      },
      501
    );
  }

  let payload: GenerateEmailPayload;
  try {
    payload = (await request.json()) as GenerateEmailPayload;
  } catch {
    return jsonResponse(request, { error: 'Invalid JSON body.' }, 400);
  }

  const isUltraShort = payload.length === 'ultra-short';
  const maxWords = isUltraShort ? 70 : 110;
  const goalGuide = GOAL_INSTRUCTIONS[payload.goal || 'chat'] || GOAL_INSTRUCTIONS.chat;

  const hasExtraContext = Boolean(payload.extraContext?.trim());
  const hasPreloadedContext = Boolean(payload.preloadedContext?.trim());
  const hasResumeContext = Boolean(payload.resumeContext?.trim());

  const systemPrompt = [
    'You write concise, natural cold emails that actually get replies.',
    `Rules:`,
    `- Maximum ${maxWords} words in the email body.`,
    '- Plain text only, zero emojis, zero hype ("I hope this email finds you well", "thrilled", "game-changer", "synergy").',
    '- Light, understated mention of what the company does — never over-specific or creepy.',
    '- Short 1-sentence sender intro.',
    hasExtraContext
      ? '- Open the email right after the greeting using the Additional context as the natural hook (e.g. a LinkedIn post, team hiring, or open role), then flow smoothly into the 1-sentence intro and ask without repeating the company blurb awkwardly.'
      : '- Keep it standard and minimal-context — do not invent specific open roles or fake observations.',
    hasPreloadedContext
      ? '- From the sender background notes, pick only 1-2 directly relevant details. Never dump a full bio or resume.'
      : '',
    hasResumeContext
      ? '- From the sender resume notes, reference at most 1-2 directly relevant skills or experiences naturally. Never recite the resume.'
      : '',
    '- One clear, low-friction call to action.',
    '- Subject line: 2 to 5 words, lowercase or natural sentence case.',
    '- Respond ONLY with valid JSON: {"subject": "...", "body": "..."}.',
  ]
    .filter(Boolean)
    .join('\n');

  const userPrompt = [
    `Recipient name: ${payload.recipientName || 'there'}`,
    payload.recipientRole ? `Recipient role: ${payload.recipientRole}` : '',
    `Company: ${payload.companyName || 'the company'}`,
    payload.companyUrl ? `Company URL: ${payload.companyUrl}` : '',
    payload.companyBlurb ? `Brief company blurb: ${payload.companyBlurb}` : '',
    `Sender name: ${payload.senderName || ''}`,
    `Sender intro: ${payload.senderIntro || ''}`,
    payload.contextTrigger ? `Hook type: ${payload.contextTrigger}` : '',
    hasExtraContext ? `Additional context (use as opening hook): ${payload.extraContext!.trim()}` : '',
    hasPreloadedContext
      ? `Sender background notes (pick at most 1-2 relevant details):\n${payload.preloadedContext!.trim().slice(0, 3000)}`
      : '',
    hasResumeContext
      ? `Sender resume highlights (reference at most 1-2 relevant points):\n${payload.resumeContext!.trim().slice(0, 4000)}`
      : '',
    `Goal: ${goalGuide}`,
  ]
    .filter(Boolean)
    .join('\n');

  try {
    const raw = await generateText(systemPrompt, userPrompt);
    const { subject, body } = parseSubjectAndBody(raw);
    return jsonResponse(request, {
      subject,
      body,
      provider,
    });
  } catch (err) {
    return jsonResponse(
      request,
      {
        error:
          err instanceof Error ? err.message : 'Failed to generate email via AI provider.',
      },
      502
    );
  }
}
