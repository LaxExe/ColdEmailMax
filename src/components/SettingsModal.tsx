import React, { useState } from 'react';
import {
  ApiHealth,
  CustomLinkTag,
  SenderProfile,
  WorkspaceId,
} from '../types';
import {
  GEMINI_PRIMARY_MODEL,
  testGeminiApiKey,
} from '../services/api';
import { storage } from '../services/storage';
import {
  X,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Plus,
  Trash2,
  Eye,
  EyeOff,
} from 'lucide-react';

interface SettingsModalProps {
  workspace: WorkspaceId;
  profile: SenderProfile;
  apiHealth: ApiHealth | null;
  onClose: () => void;
  onSaveProfile: (profile: SenderProfile) => void;
  onApiHealthChanged: (health: ApiHealth | null) => void;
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
  onApiHealthChanged,
  onClearAll,
  onNotify,
}) => {
  const [name, setName] = useState(profile.name);
  const [intro, setIntro] = useState(profile.intro);
  const [githubUrl, setGithubUrl] = useState(profile.githubUrl);
  const [websiteUrl, setWebsiteUrl] = useState(profile.websiteUrl || profile.link);
  const [linkedinUrl, setLinkedinUrl] = useState(profile.linkedinUrl);
  const [resumeUrl, setResumeUrl] = useState(profile.resumeUrl);
  const [customLinks, setCustomLinks] = useState<CustomLinkTag[]>(
    profile.customLinks || []
  );
  const [newTagKey, setNewTagKey] = useState('');
  const [newTagUrl, setNewTagUrl] = useState('');

  const [geminiKey, setGeminiKey] = useState(() =>
    storage.getGeminiApiKey(workspace)
  );
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const [isConfirming, setIsConfirming] = useState(false);
  const [confirmText, setConfirmText] = useState('');

  const handleAddCustomLink = () => {
    const cleanKey = newTagKey
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '_')
      .replace(/^_+|_+$/g, '');
    const cleanUrl = newTagUrl.trim();
    if (!cleanKey || !cleanUrl) return;
    setCustomLinks((prev) => [
      ...prev.filter((item) => item.key !== cleanKey),
      { key: cleanKey, url: cleanUrl },
    ]);
    setNewTagKey('');
    setNewTagUrl('');
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanWebsite = websiteUrl.trim();
    onSaveProfile({
      name: name.trim(),
      intro: intro.trim(),
      link: cleanWebsite,
      githubUrl: githubUrl.trim(),
      websiteUrl: cleanWebsite,
      linkedinUrl: linkedinUrl.trim(),
      resumeUrl: resumeUrl.trim(),
      customLinks,
    });
    onNotify('Profile and link tags saved locally.');
  };

  const handleSaveAndTestKey = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = geminiKey.trim();

    if (!cleaned) {
      storage.saveGeminiApiKey('', workspace);
      onApiHealthChanged(null);
      setTestResult({ ok: true, message: 'Removed key — using template mode.' });
      return;
    }

    setTesting(true);
    setTestResult(null);
    try {
      const result = await testGeminiApiKey(cleaned);
      storage.saveGeminiApiKey(cleaned, workspace);
      onApiHealthChanged({
        ok: true,
        configured: true,
        model: result.model,
        source: 'browser',
      });
      setTestResult({
        ok: true,
        message: `Connected (${result.model})`,
      });
    } catch (err) {
      setTestResult({
        ok: false,
        message:
          err instanceof Error ? err.message : 'Failed to verify Gemini key.',
      });
    } finally {
      setTesting(false);
    }
  };

  const handleRemoveKey = () => {
    storage.saveGeminiApiKey('', workspace);
    setGeminiKey('');
    onApiHealthChanged(null);
    setTestResult({ ok: true, message: 'Key removed from this browser.' });
  };

  const canDelete = confirmText.trim().toLowerCase() === CONFIRM_WORD;

  const handleDeleteAll = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canDelete) return;
    onClearAll();
    setName('');
    setIntro('');
    setGithubUrl('');
    setWebsiteUrl('');
    setLinkedinUrl('');
    setResumeUrl('');
    setCustomLinks([]);
    setGeminiKey('');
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
          {/* Sender Profile & Link Tags */}
          <form onSubmit={handleSaveProfile} className="p-4 space-y-3">
            <div className="text-xs font-semibold text-neutral-900">
              Your intro &amp; link tags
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              <div>
                <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                  GitHub URL{' '}
                  <code className="text-[10px] text-neutral-400">
                    &#123;&#123;github_url&#125;&#125;
                  </code>
                </label>
                <input
                  type="text"
                  value={githubUrl}
                  onChange={(e) => setGithubUrl(e.target.value)}
                  placeholder="https://github.com/you"
                  className={`${inputClass} font-mono text-xs`}
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                  Website URL{' '}
                  <code className="text-[10px] text-neutral-400">
                    &#123;&#123;website_url&#125;&#125;
                  </code>
                </label>
                <input
                  type="text"
                  value={websiteUrl}
                  onChange={(e) => setWebsiteUrl(e.target.value)}
                  placeholder="https://yoursite.com"
                  className={`${inputClass} font-mono text-xs`}
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                  LinkedIn URL{' '}
                  <code className="text-[10px] text-neutral-400">
                    &#123;&#123;linkedin_url&#125;&#125;
                  </code>
                </label>
                <input
                  type="text"
                  value={linkedinUrl}
                  onChange={(e) => setLinkedinUrl(e.target.value)}
                  placeholder="https://linkedin.com/in/you"
                  className={`${inputClass} font-mono text-xs`}
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                  Resume URL{' '}
                  <code className="text-[10px] text-neutral-400">
                    &#123;&#123;resume_link&#125;&#125;
                  </code>
                </label>
                <input
                  type="text"
                  value={resumeUrl}
                  onChange={(e) => setResumeUrl(e.target.value)}
                  placeholder="https://.../resume.pdf"
                  className={`${inputClass} font-mono text-xs`}
                />
              </div>
            </div>

            {/* Custom Link Tags */}
            <div className="pt-2 space-y-2 border-t border-line/60">
              <div className="text-[11px] font-medium text-neutral-600">
                Custom link tags
              </div>

              {customLinks.length > 0 && (
                <div className="space-y-1.5">
                  {customLinks.map((item) => (
                    <div
                      key={item.key}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md bg-subtle border border-line text-[11px] font-mono"
                    >
                      <span className="text-neutral-900 font-semibold flex-shrink-0">
                        {`{{${item.key}}}`}
                      </span>
                      <span className="text-neutral-500 truncate flex-1">
                        {item.url}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setCustomLinks((prev) =>
                            prev.filter((entry) => entry.key !== item.key)
                          )
                        }
                        className="p-0.5 text-neutral-400 hover:text-red-600"
                        title="Remove tag"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-1.5">
                <input
                  type="text"
                  value={newTagKey}
                  onChange={(e) => setNewTagKey(e.target.value)}
                  placeholder="tag_name (e.g. demo_url)"
                  className={`${inputClass} font-mono text-xs sm:w-40`}
                />
                <input
                  type="text"
                  value={newTagUrl}
                  onChange={(e) => setNewTagUrl(e.target.value)}
                  placeholder="https://..."
                  className={`${inputClass} font-mono text-xs flex-1`}
                />
                <button
                  type="button"
                  onClick={handleAddCustomLink}
                  disabled={!newTagKey.trim() || !newTagUrl.trim()}
                  className="inline-flex items-center justify-center gap-1 px-2.5 py-2 text-xs font-medium text-neutral-900 bg-white hover:bg-subtle border border-line rounded-md disabled:opacity-40 flex-shrink-0"
                >
                  <Plus className="w-3 h-3" />
                  <span>Add</span>
                </button>
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                className="px-3.5 py-1.5 text-xs font-semibold text-white bg-neutral-900 hover:bg-neutral-800 rounded-md transition-colors"
              >
                Save profile &amp; tags
              </button>
            </div>
          </form>

          {/* Gemini API (GitHub Pages client-local key) */}
          <form onSubmit={handleSaveAndTestKey} className="p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-neutral-900">
                Gemini API ({GEMINI_PRIMARY_MODEL})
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
                  ? apiHealth.source === 'local-env'
                    ? 'local .env'
                    : apiHealth.model
                  : 'Template mode'}
              </span>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <input
                  type={showKey ? 'text' : 'password'}
                  value={geminiKey}
                  onChange={(e) => setGeminiKey(e.target.value)}
                  placeholder="AIza... (stored only in this browser)"
                  autoComplete="off"
                  className={`${inputClass} font-mono pr-9`}
                />
                <button
                  type="button"
                  onClick={() => setShowKey((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-900"
                  aria-label={showKey ? 'Hide key' : 'Show key'}
                >
                  {showKey ? (
                    <EyeOff className="w-3.5 h-3.5" />
                  ) : (
                    <Eye className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
              <button
                type="submit"
                disabled={testing}
                className="flex-shrink-0 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-neutral-900 hover:bg-neutral-800 rounded-md transition-colors disabled:opacity-50"
              >
                {testing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Save &amp; test</span>
              </button>
            </div>

            {storage.getGeminiApiKey(workspace) && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleRemoveKey}
                  className="text-[11px] font-mono text-neutral-500 hover:text-red-600 underline"
                >
                  Remove saved key
                </button>
              </div>
            )}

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
              Uses Google&apos;s cheapest Flash-Lite model (
              <code className="text-neutral-700">gemini-3.5-flash-lite</code>,
              with <code className="text-neutral-700">gemini-2.5-flash-lite</code>{' '}
              fallback). Your key stays strictly in this browser&apos;s{' '}
              <code className="text-neutral-700">localStorage</code> —{' '}
              <code className="text-neutral-700">.env</code> is never committed
              or exposed on GitHub Pages.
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
                  Resets saved profile, link tags, Gemini key, and custom
                  templates for this workspace.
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
