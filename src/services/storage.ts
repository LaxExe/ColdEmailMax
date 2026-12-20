import { EmailDraft, SenderProfile } from '../types';

const PROFILE_KEY = 'cold-email-max:profile:v1';
const DRAFTS_KEY = 'cold-email-max:drafts:v1';
const API_URL_KEY = 'cold-email-max:api-url:v1';

const DEFAULT_PROFILE: SenderProfile = {
  name: '',
  intro: '',
  link: '',
};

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
  getProfile(): SenderProfile {
    const data = safeRead<Partial<SenderProfile>>(PROFILE_KEY, DEFAULT_PROFILE);
    return {
      name: typeof data.name === 'string' ? data.name : '',
      intro: typeof data.intro === 'string' ? data.intro : '',
      link: typeof data.link === 'string' ? data.link : '',
    };
  },

  saveProfile(profile: SenderProfile): void {
    safeWrite(PROFILE_KEY, profile);
  },

  getDrafts(): EmailDraft[] {
    const list = safeRead<EmailDraft[]>(DRAFTS_KEY, []);
    return Array.isArray(list) ? list : [];
  },

  saveDrafts(drafts: EmailDraft[]): void {
    safeWrite(DRAFTS_KEY, drafts);
  },

  upsertDraft(draft: EmailDraft): EmailDraft[] {
    const current = storage.getDrafts();
    const index = current.findIndex((item) => item.id === draft.id);
    const updated =
      index >= 0
        ? current.map((item) => (item.id === draft.id ? draft : item))
        : [draft, ...current];
    storage.saveDrafts(updated);
    return updated;
  },

  deleteDraft(id: string): EmailDraft[] {
    const updated = storage.getDrafts().filter((item) => item.id !== id);
    storage.saveDrafts(updated);
    return updated;
  },

  getApiUrlOverride(): string {
    try {
      return (window.localStorage.getItem(API_URL_KEY) || '').trim();
    } catch {
      return '';
    }
  },

  saveApiUrlOverride(url: string): void {
    try {
      const cleaned = url.trim().replace(/\/+$/, '');
      if (cleaned) {
        window.localStorage.setItem(API_URL_KEY, cleaned);
      } else {
        window.localStorage.removeItem(API_URL_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  },

  getEffectiveApiBaseUrl(): string {
    const override = storage.getApiUrlOverride();
    if (override) return override;
    const envUrl = (import.meta.env.VITE_API_BASE_URL || '').trim();
    return envUrl.replace(/\/+$/, '');
  },

  clearAll(): void {
    try {
      window.localStorage.removeItem(PROFILE_KEY);
      window.localStorage.removeItem(DRAFTS_KEY);
      window.localStorage.removeItem(API_URL_KEY);
    } catch {
      // Ignore storage errors
    }
  },
};
