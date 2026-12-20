import React, { useState } from 'react';
import { DraftStatus, EmailDraft } from '../types';
import { countWords } from '../services/emailPatterns';
import { Copy, Check, Trash2, ArrowUpRight } from 'lucide-react';

interface HistoryPageProps {
  drafts: EmailDraft[];
  onOpenDraft: (draft: EmailDraft) => void;
  onUpdateStatus: (id: string, status: DraftStatus) => void;
  onDeleteDraft: (id: string) => void;
  onNotify: (message: string) => void;
}

const STATUS_CYCLE: DraftStatus[] = ['draft', 'sent', 'replied'];

const STATUS_STYLES: Record<DraftStatus, string> = {
  draft: 'bg-neutral-100 text-neutral-700 border-line',
  sent: 'bg-amber-50 text-amber-700 border-amber-200/80',
  replied: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
};

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

export const HistoryPage: React.FC<HistoryPageProps> = ({
  drafts,
  onOpenDraft,
  onUpdateStatus,
  onDeleteDraft,
  onNotify,
}) => {
  const [filter, setFilter] = useState<'all' | DraftStatus>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const visibleDrafts =
    filter === 'all' ? drafts : drafts.filter((d) => d.status === filter);

  const cycleStatus = (draft: EmailDraft) => {
    const idx = STATUS_CYCLE.indexOf(draft.status);
    const next = STATUS_CYCLE[(idx + 1) % STATUS_CYCLE.length];
    onUpdateStatus(draft.id, next);
  };

  const handleCopy = async (draft: EmailDraft) => {
    const text = draft.subject
      ? `Subject: ${draft.subject}\n\n${draft.body}`
      : draft.body;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(draft.id);
      onNotify('Copied draft to clipboard.');
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      onNotify('Could not access clipboard.');
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-line">
        <div className="flex items-center gap-2.5">
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-neutral-900">
            History
          </h1>
          <span className="text-xs font-mono font-medium px-2 py-0.5 rounded-full bg-neutral-100 border border-line text-neutral-700">
            {drafts.length}
          </span>
        </div>

        <div className="flex items-center gap-1 p-1 bg-neutral-100 border border-line rounded-md self-start sm:self-auto">
          {(['all', 'draft', 'sent', 'replied'] as const).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`px-2.5 py-1 text-xs rounded-md capitalize transition-all ${
                filter === key
                  ? 'bg-white text-neutral-900 shadow-sm font-semibold'
                  : 'text-neutral-500 hover:text-neutral-900'
              }`}
            >
              {key}
            </button>
          ))}
        </div>
      </div>

      {visibleDrafts.length === 0 ? (
        <div className="bg-white rounded-md border border-line p-10 text-center text-xs text-neutral-500 font-mono">
          {drafts.length === 0 ? 'No saved drafts yet.' : `No ${filter} emails.`}
        </div>
      ) : (
        <div className="bg-white rounded-md border border-line divide-y divide-line">
          {visibleDrafts.map((draft) => {
            const words = countWords(draft.body);
            return (
              <div
                key={draft.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-subtle/50 transition-colors"
              >
                <div className="min-w-0 space-y-1 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-neutral-900 truncate">
                      {draft.recipientName || draft.recipientEmail || 'Untitled'}
                    </span>
                    {draft.companyDomain && (
                      <span className="text-[11px] font-mono text-neutral-500 bg-subtle border border-line px-1.5 py-0.5 rounded-md">
                        {draft.companyDomain}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => cycleStatus(draft)}
                      className={`text-[10px] font-mono font-semibold uppercase px-2 py-0.5 rounded-full border transition-colors ${STATUS_STYLES[draft.status]}`}
                      title="Click to cycle status"
                    >
                      {draft.status}
                    </button>
                  </div>

                  <div className="text-xs text-neutral-700 truncate">
                    {draft.subject || '(no subject)'}
                  </div>

                  <div className="flex items-center gap-3 text-[11px] font-mono text-neutral-400">
                    <span>{words}w</span>
                    <span>{formatDate(draft.updatedAt)}</span>
                    {draft.recipientEmail && (
                      <span className="truncate max-w-[200px]">
                        {draft.recipientEmail}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenDraft(draft)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-neutral-900 bg-white hover:bg-neutral-100 border border-line rounded-md transition-colors"
                  >
                    <span>Open</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopy(draft)}
                    className="p-1.5 text-neutral-500 hover:text-neutral-900 bg-white hover:bg-neutral-100 border border-line rounded-md transition-colors"
                    title="Copy draft"
                  >
                    {copiedId === draft.id ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteDraft(draft.id)}
                    className="p-1.5 text-neutral-400 hover:text-red-600 bg-white hover:bg-red-50 border border-line hover:border-red-200 rounded-md transition-colors"
                    title="Delete draft"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
