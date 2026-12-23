import React, { useState } from 'react';
import { ApiHealth, WorkspaceId } from '../types';
import { GEMINI_PRIMARY_MODEL } from '../services/api';
import { X } from 'lucide-react';

interface SettingsModalProps {
  workspace: WorkspaceId;
  apiHealth: ApiHealth | null;
  onClose: () => void;
  onClearAll: () => void;
  onNotify: (message: string) => void;
}

const CONFIRM_WORD = 'delete';

export const SettingsModal: React.FC<SettingsModalProps> = ({
  workspace,
  apiHealth,
  onClose,
  onClearAll,
  onNotify,
}) => {
  const [isConfirming, setIsConfirming] = useState(false);
  const [confirmText, setConfirmText] = useState('');

  const canDelete = confirmText.trim().toLowerCase() === CONFIRM_WORD;

  const handleDeleteAll = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canDelete) return;
    onClearAll();
    setIsConfirming(false);
    setConfirmText('');
    onNotify('All local data cleared.');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-neutral-900/40 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md max-h-[85vh] bg-white rounded-t-2xl sm:rounded-lg border border-line shadow-modal flex flex-col overflow-hidden"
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
          {/* Status */}
          <div className="p-4 space-y-2">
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
            <p className="text-[11px] text-neutral-500 leading-relaxed">
              Enter your Username and Passcode (API key) in{' '}
              <strong className="text-neutral-700">Secure Credentials</strong>{' '}
              at the top and click Submit. Profile intro, links, templates, and
              resumes load automatically from{' '}
              <code className="text-neutral-700">
                public/users/&lt;username&gt;/
              </code>
              .
            </p>
          </div>

          {/* Danger Zone */}
          <div className="p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-red-600">
                  Clear local data
                </div>
                <p className="text-[11px] text-neutral-500">
                  Resets saved username, session key, and custom templates for
                  this browser.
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
