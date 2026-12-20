export type Page = 'compose' | 'templates' | 'history' | 'guide' | 'settings';

export type WorkspaceId = 'default' | 'lakshman';

export type EmailLength = 'ultra-short' | 'short';

export type EmailGoal = 'chat' | 'feedback' | 'role' | 'partnership' | 'custom';

export type ContextTrigger = 'linkedin' | 'hiring' | 'open-role' | 'news' | null;

export type DraftStatus = 'draft' | 'sent' | 'replied';

export type GenerationMode = 'ai' | 'template';

export interface SenderProfile {
  name: string;
  intro: string;
  link: string;
}

export interface ContextDoc {
  id: string;
  title: string;
  content: string;
  source: 'preset' | 'local';
  enabled: boolean;
}

export interface ResumeAttachment {
  fileName: string;
  content: string;
  source: 'custom' | 'preset';
  fileSize?: number;
  pdfUrl?: string;
}

export interface EmailTemplate {
  id: string;
  name: string;
  description: string;
  subject: string;
  content: string;
  source: 'builtin' | 'preset' | 'custom';
  updatedAt: string;
}

export interface TemplateSegment {
  type: 'fixed' | 'ai' | 'text';
  content: string;
  slotIndex?: number;
}

export interface EmailCandidate {
  email: string;
  pattern: string;
  confidence: 'high' | 'medium' | 'low';
}

export interface EmailDraft {
  id: string;
  recipientName: string;
  recipientRole: string;
  recipientEmail: string;
  recipientLinkedIn?: string;
  companyName: string;
  companyUrl: string;
  companyDomain: string;
  companyBlurb: string;
  goal: EmailGoal;
  length: EmailLength;
  subject: string;
  body: string;
  extraContext?: string;
  contextTrigger?: ContextTrigger;
  templateId?: string;
  status: DraftStatus;
  mode: GenerationMode;
  createdAt: string;
  updatedAt: string;
}

export interface ApiHealth {
  ok: boolean;
  aiProvider: 'gemini' | 'openai' | 'anthropic' | null;
  configured: boolean;
}
