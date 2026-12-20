import { ContextDoc, SenderProfile, WorkspaceId } from '../types';

interface PresetManifest {
  profile?: Partial<SenderProfile>;
  documents?: Array<{
    id: string;
    title: string;
    file: string;
    enabledByDefault?: boolean;
  }>;
}

export interface LoadedPreset {
  profile: Partial<SenderProfile>;
  documents: ContextDoc[];
}

export function detectWorkspace(): WorkspaceId {
  const pathname = window.location.pathname || '';
  const hash = (window.location.hash || '').toLowerCase();
  if (/\/lakshman\/?$/i.test(pathname) || hash === '#lakshman' || hash === '#/lakshman') {
    return 'lakshman';
  }
  return 'default';
}

export async function loadLakshmanPreset(): Promise<LoadedPreset> {
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  const presetRoot = `${normalizedBase}presets/lakshman/`;

  try {
    const manifestRes = await fetch(`${presetRoot}manifest.json`, {
      cache: 'no-cache',
    });
    if (!manifestRes.ok) {
      return { profile: {}, documents: [] };
    }
    const manifest = (await manifestRes.json()) as PresetManifest;
    const entries = Array.isArray(manifest.documents) ? manifest.documents : [];

    const docs = await Promise.all(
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
    );

    return {
      profile: manifest.profile || {},
      documents: docs.filter((doc): doc is ContextDoc => doc !== null),
    };
  } catch {
    return { profile: {}, documents: [] };
  }
}
