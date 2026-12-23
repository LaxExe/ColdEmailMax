import {
  ContextDoc,
  EmailTemplate,
  SenderProfile,
  WorkspaceId,
} from '../types';

const DEFAULT_PROFILE: SenderProfile = {
  name: '',
  intro: '',
  link: '',
  githubUrl: '',
  websiteUrl: '',
  linkedinUrl: '',
  resumeUrl: '',
  customLinks: [],
};

const ACTIVE_USERNAME_KEY = 'cold-email-max:active-username:v1';

// Passcode / Gemini API key is strictly in-memory (cleared on tab close, refresh, or page swap).
let ephemeralGeminiApiKey = '';

function keyFor(workspace: WorkspaceId, name: string): string {
  const scope = (workspace || 'default').trim().toLowerCase() || 'default';
  return `cold-email-max:${scope}:${name}:v1`;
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
  getUsername(): string {
    try {
      return (window.localStorage.getItem(ACTIVE_USERNAME_KEY) || '')
        .trim()
        .toLowerCase();
    } catch {
      return '';
    }
  },

  saveUsername(username: string): void {
    try {
      const cleaned = username
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, '');
      if (cleaned) {
        window.localStorage.setItem(ACTIVE_USERNAME_KEY, cleaned);
      } else {
        window.localStorage.removeItem(ACTIVE_USERNAME_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  },

  getProfile(workspace: WorkspaceId = 'default'): SenderProfile {
    const data = safeRead<Partial<SenderProfile>>(
      keyFor(workspace, 'profile'),
      DEFAULT_PROFILE
    );
    const legacyLink = typeof data.link === 'string' ? data.link : '';
    const websiteUrl =
      typeof data.websiteUrl === 'string' ? data.websiteUrl : legacyLink;
    const customLinks = Array.isArray(data.customLinks)
      ? data.customLinks.filter(
          (item): item is { key: string; url: string } =>
            Boolean(item) &&
            typeof item.key === 'string' &&
            typeof item.url === 'string'
        )
      : [];

    return {
      name: typeof data.name === 'string' ? data.name : '',
      intro: typeof data.intro === 'string' ? data.intro : '',
      link: legacyLink || websiteUrl,
      githubUrl: typeof data.githubUrl === 'string' ? data.githubUrl : '',
      websiteUrl,
      linkedinUrl: typeof data.linkedinUrl === 'string' ? data.linkedinUrl : '',
      resumeUrl: typeof data.resumeUrl === 'string' ? data.resumeUrl : '',
      customLinks,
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

  getLocalContextDocs(workspace: WorkspaceId = 'default'): ContextDoc[] {
    const list = safeRead<ContextDoc[]>(keyFor(workspace, 'local-context'), []);
    return Array.isArray(list) ? list : [];
  },

  saveLocalContextDocs(workspace: WorkspaceId, docs: ContextDoc[]): void {
    safeWrite(keyFor(workspace, 'local-context'), docs);
  },

  getPresetToggles(workspace: WorkspaceId = 'default'): Record<string, boolean> {
    return safeRead<Record<string, boolean>>(
      keyFor(workspace, 'preset-toggles'),
      {}
    );
  },

  savePresetToggles(
    workspace: WorkspaceId,
    toggles: Record<string, boolean>
  ): void {
    safeWrite(keyFor(workspace, 'preset-toggles'), toggles);
  },

  getCustomTemplates(workspace: WorkspaceId = 'default'): EmailTemplate[] {
    const list = safeRead<EmailTemplate[]>(keyFor(workspace, 'templates'), []);
    return Array.isArray(list) ? list : [];
  },

  saveCustomTemplates(
    workspace: WorkspaceId,
    templates: EmailTemplate[]
  ): void {
    safeWrite(keyFor(workspace, 'templates'), templates);
  },

  getGeminiApiKey(_workspace: WorkspaceId = 'default'): string {
    return ephemeralGeminiApiKey;
  },

  saveGeminiApiKey(key: string, workspace: WorkspaceId = 'default'): void {
    ephemeralGeminiApiKey = key.trim();
    // Ensure no legacy persisted API key remains in localStorage
    try {
      window.localStorage.removeItem(keyFor(workspace, 'gemini-key'));
    } catch {
      // Ignore storage errors
    }
  },

  clearGeminiApiKey(): void {
    ephemeralGeminiApiKey = '';
  },

  clearAll(workspace: WorkspaceId = 'default'): void {
    ephemeralGeminiApiKey = '';
    try {
      window.localStorage.removeItem(keyFor(workspace, 'profile'));
      window.localStorage.removeItem(keyFor(workspace, 'api-url'));
      window.localStorage.removeItem(keyFor(workspace, 'gemini-key'));
      window.localStorage.removeItem(keyFor(workspace, 'local-context'));
      window.localStorage.removeItem(keyFor(workspace, 'preset-toggles'));
      window.localStorage.removeItem(keyFor(workspace, 'templates'));
    } catch {
      // Ignore storage errors
    }
  },
};
