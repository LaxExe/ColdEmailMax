import {
  AppRoute,
  ContextDoc,
  CustomLinkTag,
  EmailTemplate,
  ResumeAttachment,
  SenderProfile,
} from '../types';
import { parseFrontmatter } from './templateEngine';

interface PresetLinksFile {
  github_url?: string;
  website_url?: string;
  linkedin_url?: string;
  resume_link?: string;
  custom_tags?: Array<{ key?: string; url?: string }>;
}

interface PresetResumeEntry {
  id: string;
  title?: string;
  kind?: string;
  file: string;
  pdfUrl?: string;
}

interface PresetManifest {
  profile?: Partial<SenderProfile>;
  linksFile?: string;
  resumes?: PresetResumeEntry[];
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

export interface LoadedUserPreset {
  found: boolean;
  username: string;
  profile: Partial<SenderProfile>;
  resumes: ResumeAttachment[];
  templates: EmailTemplate[];
  documents: ContextDoc[];
}

export function getAppBasePath(): string {
  const base = import.meta.env.BASE_URL || '/';
  return base.endsWith('/') ? base : `${base}/`;
}

export function normalizeUsername(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '');
}

export function detectRoute(): AppRoute {
  const pathname = window.location.pathname || '';
  const hash = (window.location.hash || '').toLowerCase();
  if (
    /\/\.?agents\/?$/i.test(pathname) ||
    hash === '#agents' ||
    hash === '#/agents' ||
    hash === '#.agents' ||
    hash === '#/.agents'
  ) {
    return 'agents';
  }
  if (
    /\/storage\/?$/i.test(pathname) ||
    hash === '#storage' ||
    hash === '#/storage'
  ) {
    return 'storage';
  }
  return 'compose';
}

export function buildRouteUrl(route: AppRoute): string {
  const base = getAppBasePath();
  if (route === 'agents') return `${base}agents/`;
  if (route === 'storage') return `${base}storage/`;
  return base;
}

export async function loadUserPreset(
  rawUsername: string
): Promise<LoadedUserPreset> {
  const username = normalizeUsername(rawUsername);
  if (!username) {
    return {
      found: false,
      username: '',
      profile: {},
      resumes: [],
      templates: [],
      documents: [],
    };
  }

  const presetRoot = `${getAppBasePath()}users/${encodeURIComponent(username)}/`;

  try {
    const manifestRes = await fetch(`${presetRoot}manifest.json`, {
      cache: 'no-cache',
    });
    if (!manifestRes.ok) {
      return {
        found: false,
        username,
        profile: {},
        resumes: [],
        templates: [],
        documents: [],
      };
    }

    const contentType = manifestRes.headers.get('content-type') || '';
    if (contentType.includes('text/html')) {
      return {
        found: false,
        username,
        profile: {},
        resumes: [],
        templates: [],
        documents: [],
      };
    }

    const manifest = (await manifestRes.json()) as PresetManifest;
    const entries = Array.isArray(manifest.documents) ? manifest.documents : [];
    const templateEntries = Array.isArray(manifest.templates)
      ? manifest.templates
      : [];
    const resumeEntries: PresetResumeEntry[] = Array.isArray(manifest.resumes)
      ? manifest.resumes
      : manifest.resume?.file
      ? [
          {
            id: 'default',
            title: manifest.resume.title || manifest.resume.file,
            kind: 'General',
            file: manifest.resume.file,
            pdfUrl: manifest.resume.pdfUrl,
          },
        ]
      : [];
    const linksFile = manifest.linksFile || 'context/links.json';

    const [docs, resumes, templates, linksData] = await Promise.all([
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
      Promise.all(
        resumeEntries.map(async (entry): Promise<ResumeAttachment | null> => {
          try {
            const resumeRes = await fetch(`${presetRoot}${entry.file}`, {
              cache: 'no-cache',
            });
            if (!resumeRes.ok) return null;
            const content = (await resumeRes.text()).trim();
            return {
              id: entry.id,
              fileName: entry.title || entry.file,
              kind: entry.kind || entry.title || 'Resume',
              content,
              source: 'preset',
              pdfUrl: entry.pdfUrl?.trim() || undefined,
              filePath: entry.file,
            };
          } catch {
            return null;
          }
        })
      ),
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
              description: parsed.description || 'Preloaded user template.',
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
      (async (): Promise<PresetLinksFile | null> => {
        try {
          const linksRes = await fetch(`${presetRoot}${linksFile}`, {
            cache: 'no-cache',
          });
          if (!linksRes.ok) return null;
          return (await linksRes.json()) as PresetLinksFile;
        } catch {
          return null;
        }
      })(),
    ]);

    const presetCustomTags: CustomLinkTag[] = Array.isArray(
      linksData?.custom_tags
    )
      ? linksData!.custom_tags
          .filter(
            (item): item is { key: string; url: string } =>
              Boolean(item?.key?.trim()) && Boolean(item?.url?.trim())
          )
          .map((item) => ({
            key: item.key
              .trim()
              .toLowerCase()
              .replace(/[^a-z0-9_]/g, '_')
              .replace(/^_+|_+$/g, ''),
            url: item.url.trim(),
          }))
          .filter((item) => item.key && item.url)
      : [];

    const baseProfile = manifest.profile || {};
    const websiteUrl =
      linksData?.website_url?.trim() ||
      baseProfile.websiteUrl?.trim() ||
      baseProfile.link?.trim() ||
      '';

    const loadedResumes = resumes.filter(
      (item): item is ResumeAttachment => item !== null
    );

    const mergedProfile: Partial<SenderProfile> = {
      ...baseProfile,
      githubUrl:
        linksData?.github_url?.trim() || baseProfile.githubUrl?.trim() || '',
      websiteUrl,
      link: websiteUrl,
      linkedinUrl:
        linksData?.linkedin_url?.trim() ||
        baseProfile.linkedinUrl?.trim() ||
        '',
      resumeUrl:
        linksData?.resume_link?.trim() ||
        loadedResumes[0]?.pdfUrl?.trim() ||
        baseProfile.resumeUrl?.trim() ||
        '',
      customLinks: presetCustomTags,
    };

    return {
      found: true,
      username,
      profile: mergedProfile,
      resumes: loadedResumes,
      templates: templates.filter((tpl): tpl is EmailTemplate => tpl !== null),
      documents: docs.filter((doc): doc is ContextDoc => doc !== null),
    };
  } catch {
    return {
      found: false,
      username,
      profile: {},
      resumes: [],
      templates: [],
      documents: [],
    };
  }
}
