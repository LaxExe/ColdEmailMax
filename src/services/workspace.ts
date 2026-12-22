import {
  AppRoute,
  ContextDoc,
  EmailTemplate,
  ResumeAttachment,
  SenderProfile,
  WorkspaceId,
} from '../types';
import { parseFrontmatter } from './templateEngine';

interface PresetManifest {
  profile?: Partial<SenderProfile>;
  resume?: {
    title?: string;
    file?: string;
    pdfUrl?: string;
  };
  templates?: Array<{
    id: string;
    file: string;
  }>;
  documents?: Array<{
    id: string;
    title: string;
    file: string;
    enabledByDefault?: boolean;
  }>;
}

export interface LoadedPreset {
  profile: Partial<SenderProfile>;
  resume: ResumeAttachment | null;
  templates: EmailTemplate[];
  documents: ContextDoc[];
}

export function getAppBasePath(): string {
  const base = import.meta.env.BASE_URL || '/';
  return base.endsWith('/') ? base : `${base}/`;
}

export function detectRoute(): AppRoute {
  const pathname = window.location.pathname || '';
  const hash = (window.location.hash || '').toLowerCase();
  if (/\/storage\/?$/i.test(pathname) || hash === '#storage' || hash === '#/storage') {
    return 'storage';
  }
  return 'compose';
}

export function detectWorkspace(): WorkspaceId {
  const pathname = window.location.pathname || '';
  const hash = (window.location.hash || '').toLowerCase();
  if (/\/lakshman(\/|$)/i.test(pathname) || hash === '#lakshman' || hash === '#/lakshman') {
    return 'lakshman';
  }
  if (/\/karthik(\/|$)/i.test(pathname) || hash === '#karthik' || hash === '#/karthik') {
    return 'karthik';
  }
  return 'default';
}

export function buildRouteUrl(route: AppRoute, workspace: WorkspaceId): string {
  const base = getAppBasePath();
  if (route === 'storage') {
    if (workspace === 'lakshman') return `${base}lakshman/storage/`;
    if (workspace === 'karthik') return `${base}karthik/storage/`;
    return `${base}storage/`;
  }
  if (workspace === 'lakshman') return `${base}lakshman/`;
  if (workspace === 'karthik') return `${base}karthik/`;
  return base;
}

export async function loadWorkspacePreset(
  workspace: WorkspaceId
): Promise<LoadedPreset> {
  if (workspace === 'default') {
    return { profile: {}, resume: null, templates: [], documents: [] };
  }

  const presetRoot = `${getAppBasePath()}presets/${workspace}/`;

  try {
    const manifestRes = await fetch(`${presetRoot}manifest.json`, {
      cache: 'no-cache',
    });
    if (!manifestRes.ok) {
      return { profile: {}, resume: null, templates: [], documents: [] };
    }
    const manifest = (await manifestRes.json()) as PresetManifest;
    const entries = Array.isArray(manifest.documents) ? manifest.documents : [];
    const templateEntries = Array.isArray(manifest.templates)
      ? manifest.templates
      : [];

    const [docs, resume, templates] = await Promise.all([
      Promise.all(
        entries.map(async (entry): Promise<ContextDoc | null> => {
          try {
            const docRes = await fetch(`${presetRoot}${entry.file}`, {
              cache: 'no-cache',
            });
            if (!docRes.ok) return null;
            const content = (await docRes.text()).trim();
            return {
              id: entry.id,
              title: entry.title,
              content,
              source: 'preset',
              enabled: Boolean(entry.enabledByDefault),
            };
          } catch {
            return null;
          }
        })
      ),
      (async (): Promise<ResumeAttachment | null> => {
        if (!manifest.resume?.file) return null;
        try {
          const resumeRes = await fetch(`${presetRoot}${manifest.resume.file}`, {
            cache: 'no-cache',
          });
          if (!resumeRes.ok) return null;
          const content = (await resumeRes.text()).trim();
          return {
            fileName: manifest.resume.title || manifest.resume.file,
            content,
            source: 'preset',
            pdfUrl: manifest.resume.pdfUrl?.trim() || undefined,
          };
        } catch {
          return null;
        }
      })(),
      Promise.all(
        templateEntries.map(async (entry): Promise<EmailTemplate | null> => {
          try {
            const tplRes = await fetch(`${presetRoot}${entry.file}`, {
              cache: 'no-cache',
            });
            if (!tplRes.ok) return null;
            const raw = await tplRes.text();
            const parsed = parseFrontmatter(raw);
            return {
              id: entry.id,
              name: parsed.name || entry.id,
              description: parsed.description || 'Preloaded preset template.',
              subject: parsed.subject || 'quick question re: {{company}}',
              content: parsed.body,
              source: 'preset',
              updatedAt: new Date().toISOString(),
            };
          } catch {
            return null;
          }
        })
      ),
    ]);

    return {
      profile: manifest.profile || {},
      resume,
      templates: templates.filter((tpl): tpl is EmailTemplate => tpl !== null),
      documents: docs.filter((doc): doc is ContextDoc => doc !== null),
    };
  } catch {
    return { profile: {}, resume: null, templates: [], documents: [] };
  }
}
