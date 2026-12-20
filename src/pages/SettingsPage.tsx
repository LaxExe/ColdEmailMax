import React, { useState } from 'react';
import { ApiHealth, SenderProfile, WorkspaceId } from '../types';
import { checkApiHealth } from '../services/api';
import { storage } from '../services/storage';
import { Loader2, CheckCircle2, AlertCircle } from 'lucide-react';

interface SettingsPageProps {
  workspace: WorkspaceId;
  profile: SenderProfile;
  apiHealth: ApiHealth | null;
  draftsCount: number;
  onSaveProfile: (profile: SenderProfile) => void;
  onApiUrlChanged: (health: ApiHealth | null) => void;
  onClearAll: () => void;
  onNotify: (message: string) => void;
}

const CONFIRM_WORD = 'delete';

export const SettingsPage: React.FC<SettingsPageProps> = ({
  workspace,
  profile,
  apiHealth,
  draftsCount,
  onSaveProfile,
  onApiUrlChanged,
  onClearAll,
  onNotify,
}) => {
  const [name, setName] = useState(profile.name);
  const [intro, setIntro] = useState(profile.intro);
  const [link, setLink] = useState(profile.link);

  const [apiUrl, setApiUrl] = useState(() => storage.getApiUrlOverride(workspace));
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const [isConfirming, setIsConfirming] = useState(false);
  const [confirmText, setConfirmText] = useState('');

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveProfile({
      name: name.trim(),
      intro: intro.trim(),
      link: link.trim(),
    });
    onNotify('Profile saved locally.');
  };

  const handleSaveAndTestApi = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = apiUrl.trim().replace(/\/+$/, '');
    storage.saveApiUrlOverride(cleaned, workspace);

    if (!cleaned) {
      setTestResult({ ok: true, message: 'Cleared — using template mode.' });
      onApiUrlChanged(null);
      return;
    }

    setTesting(true);
    setTestResult(null);
    try {
      const health = await checkApiHealth(cleaned, workspace);
      onApiUrlChanged(health);
      if (health?.ok && health.configured) {
        setTestResult({
          ok: true,
          message: `Connected — AI provider: ${health.aiProvider}`,
        });
      } else if (health?.ok) {
        setTestResult({
          ok: true,
          message: 'Backend reached, but no AI API key is set on the server yet.',
        });
      } else {
        setTestResult({ ok: false, message: 'Unexpected health response.' });
      }
    } catch (err) {
      onApiUrlChanged(null);
      setTestResult({
        ok: false,
        message: err instanceof Error ? err.message : 'Failed to reach API.',
      });
    } finally {
      setTesting(false);
    }
  };

  const canDelete = confirmText.trim().toLowerCase() === CONFIRM_WORD;

  const handleDeleteAll = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canDelete) return;
    onClearAll();
    setName('');
    setIntro('');
    setLink('');
    setApiUrl('');
    setTestResult(null);
    setIsConfirming(false);
    setConfirmText('');
    onNotify('All local data cleared.');
  };

  const inputClass =
    'w-full px-3 py-2 text-xs sm:text-sm bg-subtle border border-line rounded-md text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:bg-white focus:border-neutral-900 transition-colors';

  return (
    <div className="space-y-8 animate-fadeIn">
      <div className="pb-4 border-b border-line">
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-neutral-900">
          Settings
        </h1>
      </div>

      {/* Sender Profile */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-neutral-900">Your intro</h2>
        <form
          onSubmit={handleSaveProfile}
          className="bg-white rounded-md border border-line p-4 space-y-3"
        >
          <div>
            <label
              htmlFor="profile-name"
              className="block text-[11px] font-medium text-neutral-600 mb-1"
            >
              Name
            </label>
            <input
              id="profile-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Jordan Lee"
              className={inputClass}
            />
          </div>

          <div>
            <label
              htmlFor="profile-intro"
              className="block text-[11px] font-medium text-neutral-600 mb-1"
            >
              Short 1-line intro
            </label>
            <textarea
              id="profile-intro"
              rows={2}
              value={intro}
              onChange={(e) => setIntro(e.target.value)}
              placeholder="I'm a software engineering student building lightweight web tools."
              className={`${inputClass} resize-none`}
            />
          </div>

          <div>
            <label
              htmlFor="profile-link"
              className="block text-[11px] font-medium text-neutral-600 mb-1"
            >
              Optional link or signature
            </label>
            <input
              id="profile-link"
              type="text"
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder="https://yoursite.com"
              className={`${inputClass} font-mono`}
            />
          </div>

          <div className="pt-1 flex justify-end">
            <button
              type="submit"
              className="px-3.5 py-1.5 text-xs font-semibold text-white bg-neutral-900 hover:bg-neutral-800 rounded-md transition-colors"
            >
              Save profile
            </button>
          </div>
        </form>
      </section>

      {/* Backend API */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-neutral-900">
          Backend API (server-side keys)
        </h2>
        <div className="bg-white rounded-md border border-line divide-y divide-line text-sm">
          <div className="p-4 flex items-center justify-between gap-4">
            <span className="text-xs sm:text-sm text-neutral-600">Status</span>
            <span className="inline-flex items-center gap-1.5 text-xs font-mono font-medium text-neutral-800">
              <span
                className={`w-2 h-2 rounded-full ${
                  apiHealth?.ok && apiHealth?.configured
                    ? 'bg-emerald-500'
                    : 'bg-neutral-300'
                }`}
              />
              {apiHealth?.ok && apiHealth?.configured
                ? `Connected (${apiHealth.aiProvider})`
                : 'Template mode'}
            </span>
          </div>

          <form onSubmit={handleSaveAndTestApi} className="p-4 space-y-3">
            <div>
              <label
                htmlFor="api-base-url"
                className="block text-[11px] font-medium text-neutral-600 mb-1"
              >
                API base URL
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  id="api-base-url"
                  type="text"
                  value={apiUrl}
                  onChange={(e) => setApiUrl(e.target.value)}
                  placeholder="https://your-api-proxy.vercel.app"
                  className={`${inputClass} font-mono`}
                />
                <button
                  type="submit"
                  disabled={testing}
                  className="flex-shrink-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-neutral-900 bg-subtle hover:bg-neutral-100 border border-line rounded-md transition-colors disabled:opacity-50"
                >
                  {testing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Test connection</span>
                </button>
              </div>
            </div>

            {testResult && (
              <div
                className={`flex items-center gap-2 text-xs font-mono px-3 py-2 rounded-md border ${
                  testResult.ok
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
                    : 'bg-red-50 text-red-700 border-red-200/80'
                }`}
              >
                {testResult.ok ? (
                  <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />
                ) : (
                  <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                )}
                <span>{testResult.message}</span>
              </div>
            )}

            <p className="text-xs text-neutral-500 leading-relaxed">
              AI API keys (<code className="text-neutral-700">GEMINI_API_KEY</code>,{' '}
              <code className="text-neutral-700">OPENAI_API_KEY</code>, or{' '}
              <code className="text-neutral-700">ANTHROPIC_API_KEY</code>) are set strictly in your
              backend host environment and are never stored or bundled in the browser.
            </p>
          </form>
        </div>
      </section>

      {/* Danger Zone */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-red-600">Danger zone</h2>
        <div className="bg-white rounded-md border border-red-300 text-sm">
          <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="font-semibold text-neutral-900">
                Clear all local data
              </div>
              <p className="text-xs text-neutral-500 mt-0.5">
                Removes your saved intro, API URL override, and {draftsCount} saved{' '}
                {draftsCount === 1 ? 'draft' : 'drafts'} from this browser.
              </p>
            </div>
            {!isConfirming && (
              <button
                type="button"
                onClick={() => setIsConfirming(true)}
                className="px-3 py-1.5 text-xs font-medium text-red-600 bg-subtle hover:bg-red-600 hover:text-white border border-line hover:border-red-600 rounded-md transition-colors flex-shrink-0 self-start sm:self-auto"
              >
                Clear data
              </button>
            )}
          </div>

          {isConfirming && (
            <form
              onSubmit={handleDeleteAll}
              className="p-4 border-t border-red-300 space-y-3"
            >
              <label htmlFor="confirm-delete" className="block text-xs text-neutral-900">
                Type <code className="font-semibold">{CONFIRM_WORD}</code> to confirm.
              </label>
              <input
                id="confirm-delete"
                type="text"
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                className="w-full max-w-xs px-3 py-1.5 text-xs font-mono bg-white border border-line rounded-md focus:outline-none focus:border-red-600"
                autoFocus
              />
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={!canDelete}
                  className="px-3 py-1.5 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-md transition-colors disabled:opacity-40"
                >
                  Confirm delete
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsConfirming(false);
                    setConfirmText('');
                  }}
                  className="px-3 py-1.5 text-xs font-medium text-neutral-700 bg-subtle hover:bg-neutral-100 border border-line rounded-md transition-colors"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      </section>
    </div>
  );
};
