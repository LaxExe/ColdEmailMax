export interface LeadJsonPayload {
  linkedin_url: string;
  name: string;
  email: string;
  secondary_email: string;
  role: string;
  company_name: string;
  company_url: string;
  company_summary: string;
  additional_context: string;
  useful_company_summary: string;
}

export interface LeadSchemaFieldSpec {
  key: keyof LeadJsonPayload;
  label: string;
  type: 'string (url)' | 'string' | 'string (email)';
  required: boolean;
  source: string;
  description: string;
  example: string;
  aliases: string[];
}

export const LEAD_SCHEMA_FIELDS: LeadSchemaFieldSpec[] = [
  {
    key: 'linkedin_url',
    label: 'LinkedIn URL',
    type: 'string (url)',
    required: false,
    source: 'Profile URL / general search',
    description: 'Full LinkedIn profile URL (https://www.linkedin.com/in/...), if available.',
    example: 'https://www.linkedin.com/in/alex-rivera/',
    aliases: ['linkedinUrl', 'linkedin', 'profile_url', 'url'],
  },
  {
    key: 'name',
    label: 'Full Name',
    type: 'string',
    required: true,
    source: 'General research / profile',
    description: "Recipient's full name (first + last name).",
    example: 'Alex Rivera',
    aliases: ['fullName', 'full_name', 'recipientName', 'recipient_name'],
  },
  {
    key: 'email',
    label: 'Primary Email',
    type: 'string (email)',
    required: false,
    source: 'Work email / directory / general research',
    description: 'Primary work email address for the recipient.',
    example: 'alex@acme.com',
    aliases: ['primary_email', 'work_email', 'recipientEmail', 'recipient_email'],
  },
  {
    key: 'secondary_email',
    label: 'Optional Email 2',
    type: 'string (email)',
    required: false,
    source: 'Alternate / backup email',
    description: 'Optional second email address (personal, backup, or alternate work alias).',
    example: 'alex.rivera@acme.com',
    aliases: [
      'secondaryEmail',
      'email_2',
      'email2',
      'alt_email',
      'altEmail',
      'optional_email',
      'backup_email',
    ],
  },
  {
    key: 'role',
    label: 'Most Recent Job Role',
    type: 'string',
    required: true,
    source: 'General research / most recent experience',
    description: "Recipient's most recent / current job title.",
    example: 'Staff Software Engineer',
    aliases: ['position_title', 'title', 'job_title', 'recipientRole', 'recipient_role'],
  },
  {
    key: 'company_name',
    label: 'Most Recent Employer',
    type: 'string',
    required: true,
    source: 'General research / current employer',
    description: "Name of the recipient's most recent / current employer.",
    example: 'Acme',
    aliases: ['company', 'companyName', 'employer', 'institution_name'],
  },
  {
    key: 'company_url',
    label: 'Company Website URL',
    type: 'string (url)',
    required: true,
    source: 'General research / company site',
    description: "Official website URL of the recipient's employer.",
    example: 'https://acme.com',
    aliases: ['companyUrl', 'website', 'website_url', 'company_website'],
  },
  {
    key: 'company_summary',
    label: 'Company Summary',
    type: 'string',
    required: true,
    source: 'General research (website, docs, press, LinkedIn)',
    description:
      'Concise summary of what the company builds and does based on general research (not limited to LinkedIn About/bio).',
    example:
      'Acme builds developer infrastructure for real-time AI inference and model deployment.',
    aliases: [
      'companySummary',
      'company_blurb',
      'companyBlurb',
      'companyAbout',
      'company_about',
      'about_us',
      'blurb',
    ],
  },
  {
    key: 'additional_context',
    label: 'Additional Context',
    type: 'string',
    required: false,
    source: 'Posts, hiring signals, news, talks, or mutual hook',
    description:
      'Optional hook for the email opener from general research (recent post, blog, launch, hiring signal, open role, or news).',
    example: 'Saw your recent post about scaling GPU inference queues.',
    aliases: ['additionalContext', 'extra_context', 'extraContext', 'hook', 'notes'],
  },
  {
    key: 'useful_company_summary',
    label: 'Useful Company Summary',
    type: 'string',
    required: true,
    source: 'General research connecting additional_context to the company',
    description:
      'Synthesized research explaining how the additional_context relates to the company, its product direction, or current team priorities.',
    example:
      "Acme recently expanded its low-latency GPU serving platform, making inference queue scaling and reliability a core priority for Alex's infrastructure team.",
    aliases: [
      'usefulCompanySummary',
      'useful_summary',
      'company_context_summary',
      'contextual_company_summary',
    ],
  },
];

export const EXAMPLE_LEAD_JSON: LeadJsonPayload = {
  linkedin_url: 'https://www.linkedin.com/in/alex-rivera/',
  name: 'Alex Rivera',
  email: 'alex@acme.com',
  secondary_email: 'alex.rivera@acme.com',
  role: 'Staff Software Engineer',
  company_name: 'Acme',
  company_url: 'https://acme.com',
  company_summary:
    'Acme builds developer infrastructure for real-time AI inference and model deployment.',
  additional_context:
    'Saw your recent post about scaling GPU inference queues.',
  useful_company_summary:
    "Acme recently expanded its low-latency GPU serving platform, making inference queue scaling and reliability a core priority for Alex's infrastructure team.",
};

export const EXAMPLE_LEAD_JSON_STRING = JSON.stringify(
  EXAMPLE_LEAD_JSON,
  null,
  2
);

export const AGENT_SPEC_PROMPT = `# Cold Email Max — Agent Workflow

1. Land on the Cold Email Max page.
2. In Secure Credentials at the top, fill Username and Passcode (API key), then click Submit to load that user's preloaded context, resumes, and templates.
3. Do general research (website, news, blogs, posts, LinkedIn, etc. — not limited to LinkedIn About/bio) and paste a single flat Lead JSON object into the Lead JSON field:

\`\`\`json
${EXAMPLE_LEAD_JSON_STRING}
\`\`\`

4. Select the desired Template button (or Other) and optionally upload a resume (otherwise the preloaded resume is used automatically).
5. Click Generate email. The current tab transitions to the Generated Email JSON page:

\`\`\`json
{
  "to": "lakshman.r.2008@gmail.com",
  "subject": "<subject> |--> <email1> <email2>",
  "body": "..."
}
\`\`\`

6. Read that output JSON and execute/send the email in your inbox.`;

function pickString(
  obj: Record<string, unknown>,
  keys: string[]
): string | undefined {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === 'string') {
      return val.trim();
    }
  }
  return undefined;
}

export function parseLeadJson(raw: string): {
  ok: true;
  data: Partial<LeadJsonPayload>;
  matchedKeys: string[];
} | {
  ok: false;
  error: string;
} {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: 'Paste or type a JSON object first.' };
  }

  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  let parsed: unknown;
  try {
    parsed = JSON.parse(unfenced);
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? `Invalid JSON: ${err.message}`
          : 'Invalid JSON syntax.',
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'JSON root must be an object ({ ... }).' };
  }

  const record = parsed as Record<string, unknown>;
  const data: Partial<LeadJsonPayload> = {};
  const matchedKeys: string[] = [];

  for (const field of LEAD_SCHEMA_FIELDS) {
    const value = pickString(record, [field.key, ...field.aliases]);
    if (value !== undefined) {
      data[field.key] = value;
      if (value.length > 0) {
        matchedKeys.push(field.key);
      }
    }
  }

  return { ok: true, data, matchedKeys };
}
