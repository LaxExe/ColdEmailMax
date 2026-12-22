import React, { useMemo, useState } from 'react';
import { EmailTemplate, WorkspaceId } from '../types';
import {
  countTemplateSegments,
  parseTemplateMarkdown,
  serializeTemplateMarkdown,
} from '../services/templateEngine';
import { TemplateSystemExplainer } from '../components/TemplateSystemExplainer';
import {
  Lock,
  Sparkles,
  Plus,
  Copy,
  Check,
  Send,
  Pencil,
} from 'lucide-react';

interface StoragePageProps {
  workspace: WorkspaceId;
  templates: EmailTemplate[];
  onUseTemplate: (id: string) => void;
  onEditTemplate: (template: EmailTemplate | null) => void;
  onNotify: (message: string) => void;
}

const SOURCE_BADGE: Record<EmailTemplate['source'], string> = {
  preset: 'bg-neutral-900 text-white border-neutral-900',
  custom: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
  builtin: 'bg-subtle text-neutral-600 border-line',
};

const SOURCE_LABEL: Record<EmailTemplate['source'], string> = {
  preset: 'Preset',
  custom: 'Custom',
  builtin: 'General',
};

export const StoragePage: React.FC<StoragePageProps> = ({
  workspace,
  templates,
  onUseTemplate,
  onEditTemplate,
  onNotify,
}) => {
  const [filter, setFilter] = useState<'all' | 'workspace' | 'general'>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const visibleTemplates = useMemo(() => {
    if (workspace === 'default' || filter === 'all') return templates;
    if (filter === 'workspace') {
      return templates.filter(
        (t) => t.source === 'preset' || t.source === 'custom'
      );
    }
    return templates.filter((t) => t.source === 'builtin');
  }, [templates, workspace, filter]);

  const title =
    workspace === 'lakshman'
      ? 'Lakshman Templates'
      : workspace === 'karthik'
      ? 'Karthik Templates'
      : 'Template Storage';

  const subtitle =
    workspace !== 'default'
      ? `Preset and custom templates for /${workspace}, plus general starters.`
      : 'Simple, ready-to-use cold email templates with locked and AI-editable sections.';

  const handleCopyMarkdown = async (tpl: EmailTemplate) => {
    try {
      await navigator.clipboard.writeText(serializeTemplateMarkdown(tpl));
      setCopiedId(tpl.id);
      onNotify(`Copied "${tpl.name}" markdown.`);
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      onNotify('Could not access clipboard.');
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-line">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-neutral-900">
              {title}
            </h1>
            <span className="text-xs font-mono font-medium px-2 py-0.5 rounded-full bg-neutral-100 border border-line text-neutral-700">
              {visibleTemplates.length}
            </span>
          </div>
          <p className="text-xs text-neutral-500">{subtitle}</p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
          {workspace !== 'default' && (
            <div className="flex items-center gap-0.5 p-0.5 bg-neutral-100 border border-line rounded-md">
              {(
                [
                  { id: 'workspace', label: 'Workspace' },
                  { id: 'all', label: 'All' },
                  { id: 'general', label: 'General' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setFilter(item.id)}
                  className={`px-2.5 py-1 text-xs rounded-md transition-all ${
                    filter === item.id
                      ? 'bg-white text-neutral-900 shadow-sm font-semibold'
                      : 'text-neutral-500 hover:text-neutral-900'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={() => onEditTemplate(null)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-neutral-900 hover:bg-neutral-800 rounded-md transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New template</span>
          </button>
        </div>
      </div>

      {/* How the template system works */}
      <TemplateSystemExplainer />

      {/* Template Grid */}
      {visibleTemplates.length === 0 ? (
        <div className="bg-white rounded-md border border-line p-8 text-center text-xs font-mono text-neutral-500">
          No templates yet — click New template to create one.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visibleTemplates.map((tpl) => {
            const segments = parseTemplateMarkdown(tpl.content);
            const counts = countTemplateSegments(tpl.content);
            return (
              <article
                key={tpl.id}
                className="bg-white rounded-md border border-line flex flex-col divide-y divide-line"
              >
                <div className="p-4 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-sm font-semibold text-neutral-900">
                      {tpl.name}
                    </h2>
                    <span
                      className={`flex-shrink-0 text-[10px] font-mono px-1.5 py-0.5 rounded border ${SOURCE_BADGE[tpl.source]}`}
                    >
                      {SOURCE_LABEL[tpl.source]}
                    </span>
                  </div>
                  {tpl.description && (
                    <p className="text-xs text-neutral-500">{tpl.description}</p>
                  )}
                  <div className="flex items-center gap-2 pt-0.5 text-[10px] font-mono text-neutral-500">
                    <span className="inline-flex items-center gap-1">
                      <Lock className="w-2.5 h-2.5" />
                      {counts.fixedCount} fixed
                    </span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1">
                      <Sparkles className="w-2.5 h-2.5" />
                      {counts.aiCount} AI
                    </span>
                    <span>·</span>
                    <span className="truncate">Subj: {tpl.subject}</span>
                  </div>
                </div>

                <div className="p-3 bg-subtle/40 space-y-1.5 flex-1">
                  {segments.map((seg, idx) => {
                    if (seg.type === 'text') {
                      if (!seg.content.trim()) return null;
                      return (
                        <div
                          key={idx}
                          className="px-2.5 py-1.5 rounded border border-line bg-white text-[11px] text-neutral-700 whitespace-pre-wrap"
                        >
                          {seg.content.trim()}
                        </div>
                      );
                    }
                    if (seg.type === 'fixed') {
                      return (
                        <div
                          key={idx}
                          className="px-2.5 py-1.5 rounded border border-line border-l-[3px] border-l-neutral-900 bg-white text-[11px] text-neutral-900 whitespace-pre-wrap leading-relaxed"
                        >
                          {seg.content}
                        </div>
                      );
                    }
                    return (
                      <div
                        key={idx}
                        className="px-2.5 py-1.5 rounded border border-dashed border-amber-300 bg-amber-50/60 text-[11px] text-amber-900 leading-relaxed"
                      >
                        <span className="font-mono text-[9px] font-semibold uppercase mr-1.5 text-amber-800">
                          AI:
                        </span>
                        {seg.content}
                      </div>
                    );
                  })}
                </div>

                <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 bg-white">
                  <button
                    type="button"
                    onClick={() => onUseTemplate(tpl.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-neutral-900 hover:bg-neutral-800 rounded-md transition-colors"
                  >
                    <Send className="w-3 h-3" />
                    <span>Use in Compose</span>
                  </button>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onEditTemplate(tpl)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-neutral-700 bg-white hover:bg-subtle border border-line rounded-md transition-colors"
                    >
                      <Pencil className="w-3 h-3" />
                      <span>Customize</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCopyMarkdown(tpl)}
                      className="p-1.5 text-neutral-500 hover:text-neutral-900 bg-white hover:bg-subtle border border-line rounded-md transition-colors"
                      title="Copy markdown"
                    >
                      {copiedId === tpl.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
