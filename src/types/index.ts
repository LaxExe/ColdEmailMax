export type AppRoute = 'compose' | 'storage';

export type WorkspaceId = 'default' | 'lakshman' | 'karthik';

export type EmailLength = 'ultra-short' | 'short';

export type EmailGoal = 'chat' | 'feedback' | 'role' | 'partnership' | 'custom';

export type ContextTrigger = 'linkedin' | 'hiring' | 'open-role' | 'news' | null;

export type GenerationMode = 'ai' | 'template';

export interface CustomLinkTag {
  key: string;
  url: string;
}

export interface SenderProfile {
  name: string;
  intro: string;
  link: string;
  githubUrl: string;
  websiteUrl: string;
  linkedinUrl: string;
  resumeUrl: string;
  customLinks: CustomLinkTag[];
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

export interface ApiHealth {
  ok: boolean;
  configured: boolean;
  model: string;
  source: 'browser' | 'local-env' | null;
}
