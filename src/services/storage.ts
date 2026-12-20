import {
  ContextDoc,
  EmailDraft,
  EmailTemplate,
  SenderProfile,
  WorkspaceId,
} from '../types';

const DEFAULT_PROFILE: SenderProfile = {
  name: '',
  intro: '',
  link: '',
};

function keyFor(workspace: WorkspaceId, name: string): string {
  return `cold-email-max:${workspace}:${name}:v1`;
}

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export const storage = {
  getProfile(workspace: WorkspaceId = 'default'): SenderProfile {
    const data = safeRead<Partial<SenderProfile>>(keyFor(workspace, 'profile'), DEFAULT_PROFILE);
    return {
      name: typeof data.name === 'string' ? data.name : '',
      intro: typeof data.intro === 'string' ? data.intro : '',
      link: typeof data.link === 'string' ? data.link : '',
    };
  },

  hasSavedProfile(workspace: WorkspaceId = 'default'): boolean {
    try {
      return window.localStorage.getItem(keyFor(workspace, 'profile')) !== null;
    } catch {
      return false;
    }
  },

  saveProfile(profile: SenderProfile, workspace: WorkspaceId = 'default'): void {
    safeWrite(keyFor(workspace, 'profile'), profile);
  },

  getDrafts(workspace: WorkspaceId = 'default'): EmailDraft[] {
    const list = safeRead<EmailDraft[]>(keyFor(workspace, 'drafts'), []);
    return Array.isArray(list) ? list : [];
  },

  saveDrafts(drafts: EmailDraft[], workspace: WorkspaceId = 'default'): void {
    safeWrite(keyFor(workspace, 'drafts'), drafts);
  },

  upsertDraft(draft: EmailDraft, workspace: WorkspaceId = 'default'): EmailDraft[] {
    const current = storage.getDrafts(workspace);
    const index = current.findIndex((item) => item.id === draft.id);
    const updated =
      index >= 0
        ? current.map((item) => (item.id === draft.id ? draft : item))
        : [draft, ...current];
    storage.saveDrafts(updated, workspace);
    return updated;
  },

  deleteDraft(id: string, workspace: WorkspaceId = 'default'): EmailDraft[] {
    const updated = storage.getDrafts(workspace).filter((item) => item.id !== id);
    storage.saveDrafts(updated, workspace);
    return updated;
  },

  getLocalContextDocs(workspace: WorkspaceId = 'default'): ContextDoc[] {
    const list = safeRead<ContextDoc[]>(keyFor(workspace, 'local-context'), []);
    return Array.isArray(list) ? list : [];
  },

  saveLocalContextDocs(workspace: WorkspaceId, docs: ContextDoc[]): void {
    safeWrite(keyFor(workspace, 'local-context'), docs);
  },

  getPresetToggles(workspace: WorkspaceId = 'default'): Record<string, boolean> {
    return safeRead<Record<string, boolean>>(keyFor(workspace, 'preset-toggles'), {});
  },

  savePresetToggles(workspace: WorkspaceId, toggles: Record<string, boolean>): void {
    safeWrite(keyFor(workspace, 'preset-toggles'), toggles);
  },

  getCustomTemplates(workspace: WorkspaceId = 'default'): EmailTemplate[] {
    const list = safeRead<EmailTemplate[]>(keyFor(workspace, 'templates'), []);
    return Array.isArray(list) ? list : [];
  },

  saveCustomTemplates(workspace: WorkspaceId, templates: EmailTemplate[]): void {
    safeWrite(keyFor(workspace, 'templates'), templates);
  },

  getApiUrlOverride(workspace: WorkspaceId = 'default'): string {
    try {
      return (window.localStorage.getItem(keyFor(workspace, 'api-url')) || '').trim();
    } catch {
      return '';
    }
  },

  saveApiUrlOverride(url: string, workspace: WorkspaceId = 'default'): void {
    try {
      const cleaned = url.trim().replace(/\/+$/, '');
      if (cleaned) {
        window.localStorage.setItem(keyFor(workspace, 'api-url'), cleaned);
      } else {
        window.localStorage.removeItem(keyFor(workspace, 'api-url'));
      }
    } catch {
      // Ignore storage errors
    }
  },

  getEffectiveApiBaseUrl(workspace: WorkspaceId = 'default'): string {
    const override = storage.getApiUrlOverride(workspace);
    if (override) return override;
    const envUrl = (import.meta.env.VITE_API_BASE_URL || '').trim();
    return envUrl.replace(/\/+$/, '');
  },

  clearAll(workspace: WorkspaceId = 'default'): void {
    try {
      window.localStorage.removeItem(keyFor(workspace, 'profile'));
      window.localStorage.removeItem(keyFor(workspace, 'drafts'));
      window.localStorage.removeItem(keyFor(workspace, 'api-url'));
      window.localStorage.removeItem(keyFor(workspace, 'local-context'));
      window.localStorage.removeItem(keyFor(workspace, 'preset-toggles'));
      window.localStorage.removeItem(keyFor(workspace, 'templates'));
    } catch {
      // Ignore storage errors
    }
  },
};
