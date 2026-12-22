import React, { useState } from 'react';
import { ApiHealth, SenderProfile, WorkspaceId } from '../types';
import { checkApiHealth } from '../services/api';
import { storage } from '../services/storage';
import { X, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';

interface SettingsModalProps {
  workspace: WorkspaceId;
  profile: SenderProfile;
  apiHealth: ApiHealth | null;
  onClose: () => void;
  onSaveProfile: (profile: SenderProfile) => void;
  onApiUrlChanged: (health: ApiHealth | null) => void;
  onClearAll: () => void;
  onNotify: (message: string) => void;
}

const CONFIRM_WORD = 'delete';

export const SettingsModal: React.FC<SettingsModalProps> = ({
  workspace,
  profile,
  apiHealth,
  onClose,
  onSaveProfile,
  onApiUrlChanged,
  onClearAll,
  onNotify,
}) => {
  const [name, setName] = useState(profile.name);
  const [intro, setIntro] = useState(profile.intro);
  const [link, setLink] = useState(profile.link);

  const [apiUrl, setApiUrl] = useState(() =>
    storage.getApiUrlOverride(workspace)
  );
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
    <div
      className="fixed inset-0 z-50 bg-neutral-900/40 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[92vh] bg-white rounded-t-2xl sm:rounded-lg border border-line shadow-modal flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-line flex items-center justify-between gap-2 bg-subtle/60 flex-shrink-0">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-neutral-900">Settings</h2>
            {workspace !== 'default' && (
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white border border-line text-neutral-600">
                @{workspace}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-neutral-500 hover:text-neutral-900 rounded-md hover:bg-neutral-100 transition-colors"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto divide-y divide-line pb-safe">
          {/* Sender Profile */}
          <form onSubmit={handleSaveProfile} className="p-4 space-y-3">
            <div className="text-xs font-semibold text-neutral-900">
              Your intro
            </div>
            <div>
              <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Jordan Lee"
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                Short 1-line intro
              </label>
              <textarea
                rows={2}
                value={intro}
                onChange={(e) => setIntro(e.target.value)}
                placeholder="I'm building fast developer tools."
                className={`${inputClass} resize-none`}
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                Optional link
              </label>
              <input
                type="text"
                value={link}
                onChange={(e) => setLink(e.target.value)}
                placeholder="https://yoursite.com"
                className={`${inputClass} font-mono`}
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                className="px-3.5 py-1.5 text-xs font-semibold text-white bg-neutral-900 hover:bg-neutral-800 rounded-md transition-colors"
              >
                Save profile
              </button>
            </div>
          </form>

          {/* Backend API */}
          <form onSubmit={handleSaveAndTestApi} className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-neutral-900">
                Backend API (server-side keys)
              </span>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-neutral-700">
                <span
                  className={`w-2 h-2 rounded-full ${
                    apiHealth?.ok && apiHealth?.configured
                      ? 'bg-emerald-500'
                      : 'bg-neutral-300'
                  }`}
                />
                {apiHealth?.ok && apiHealth?.configured
                  ? apiHealth.aiProvider
                  : 'Template mode'}
              </span>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={apiUrl}
                onChange={(e) => setApiUrl(e.target.value)}
                placeholder="https://your-api-proxy.vercel.app"
                className={`${inputClass} font-mono`}
              />
              <button
                type="submit"
                disabled={testing}
                className="flex-shrink-0 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-neutral-900 bg-subtle hover:bg-neutral-100 border border-line rounded-md transition-colors disabled:opacity-50"
              >
                {testing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Test</span>
              </button>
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
            <p className="text-[11px] text-neutral-500 leading-relaxed">
              AI keys (<code className="text-neutral-700">GEMINI_API_KEY</code>,{' '}
              <code className="text-neutral-700">OPENAI_API_KEY</code>,{' '}
              <code className="text-neutral-700">ANTHROPIC_API_KEY</code>) stay
              strictly on the server.
            </p>
          </form>

          {/* Danger Zone */}
          <div className="p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-red-600">
                  Clear local data
                </div>
                <p className="text-[11px] text-neutral-500">
                  Resets saved profile, API URL, and custom templates for this
                  workspace.
                </p>
              </div>
              {!isConfirming && (
                <button
                  type="button"
                  onClick={() => setIsConfirming(true)}
                  className="px-2.5 py-1.5 text-xs font-medium text-red-600 bg-subtle hover:bg-red-600 hover:text-white border border-line hover:border-red-600 rounded-md transition-colors flex-shrink-0"
                >
                  Clear
                </button>
              )}
            </div>

            {isConfirming && (
              <form onSubmit={handleDeleteAll} className="space-y-2">
                <label className="block text-xs text-neutral-900">
                  Type <code className="font-semibold">{CONFIRM_WORD}</code> to
                  confirm.
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={confirmText}
                    onChange={(e) => setConfirmText(e.target.value)}
                    className="w-40 px-2.5 py-1.5 text-xs font-mono bg-white border border-line rounded-md focus:outline-none focus:border-red-600"
                    autoFocus
                  />
                  <button
                    type="submit"
                    disabled={!canDelete}
                    className="px-3 py-1.5 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-md disabled:opacity-40"
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsConfirming(false);
                      setConfirmText('');
                    }}
                    className="px-2.5 py-1.5 text-xs font-medium text-neutral-600 hover:text-neutral-900"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
