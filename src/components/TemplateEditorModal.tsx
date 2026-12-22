import React, { useMemo, useRef, useState } from 'react';
import { EmailTemplate } from '../types';
import {
  countTemplateSegments,
  parseTemplateMarkdown,
} from '../services/templateEngine';
import { TemplateSystemExplainer } from './TemplateSystemExplainer';
import {
  X,
  Lock,
  Sparkles,
  Copy,
  Trash2,
  Check,
  HelpCircle,
} from 'lucide-react';

interface TemplateEditorModalProps {
  initialTemplate: EmailTemplate | null;
  customTagKeys?: string[];
  onClose: () => void;
  onSave: (template: EmailTemplate) => void;
  onDelete?: (id: string) => void;
  onDuplicate?: (template: EmailTemplate) => void;
}

const STARTER_CONTENT = `[fixed]Hi {{recipient_first_name}},[/fixed]

{{ai: 1 short natural opening hook}}

[fixed]I'm focused on building practical, fast software with small teams.[/fixed]

{{ai: 1 brief sentence connecting my background to {{company}}}}

[fixed]Open to a quick 10-minute chat next week?

Best,
{{sender_name}}[/fixed]`;

export const TemplateEditorModal: React.FC<TemplateEditorModalProps> = ({
  initialTemplate,
  customTagKeys = [],
  onClose,
  onSave,
  onDelete,
  onDuplicate,
}) => {
  const [name, setName] = useState(initialTemplate?.name || 'Custom template');
  const [description, setDescription] = useState(
    initialTemplate?.description || ''
  );
  const [subject, setSubject] = useState(
    initialTemplate?.subject || 'quick question re: {{company}}'
  );
  const [content, setContent] = useState(
    initialTemplate?.content || STARTER_CONTENT
  );
  const [showHelp, setShowHelp] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const segments = useMemo(() => parseTemplateMarkdown(content), [content]);
  const counts = useMemo(() => countTemplateSegments(content), [content]);
  const isCustom = initialTemplate?.source === 'custom';

  const insertSnippet = (before: string, after = '', placeholder = '') => {
    const el = textareaRef.current;
    if (!el) {
      setContent((prev) => `${prev}${before}${placeholder}${after}`);
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = content.slice(start, end);
    const inserted = `${before}${selected || placeholder}${after}`;
    setContent(content.slice(0, start) + inserted + content.slice(end));
    window.setTimeout(() => {
      el.focus();
      const cursorStart = start + before.length;
      el.setSelectionRange(
        cursorStart,
        cursorStart + (selected || placeholder).length
      );
    }, 0);
  };

  const handleSave = () => {
    const now = new Date().toISOString();
    const saved: EmailTemplate = {
      id: isCustom && initialTemplate ? initialTemplate.id : `custom-${Date.now()}`,
      name: name.trim() || 'Untitled template',
      description: description.trim(),
      subject: subject.trim() || 'quick question re: {{company}}',
      content: content.trim(),
      source: 'custom',
      updatedAt: now,
    };
    onSave(saved);
    setSavedFlash(true);
    window.setTimeout(() => {
      setSavedFlash(false);
      onClose();
    }, 250);
  };

  const handleDuplicate = () => {
    if (!onDuplicate) return;
    onDuplicate({
      id: `custom-${Date.now()}`,
      name: `${name.trim() || 'Template'} (Copy)`,
      description: description.trim(),
      subject: subject.trim() || 'quick question re: {{company}}',
      content: content.trim(),
      source: 'custom',
      updatedAt: new Date().toISOString(),
    });
    onClose();
  };

  const inputClass =
    'w-full px-3 py-2 text-xs sm:text-sm bg-subtle border border-line rounded-md text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:bg-white focus:border-neutral-900 transition-colors';

  return (
    <div
      className="fixed inset-0 z-50 bg-neutral-900/40 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-2xl max-h-[92vh] bg-white rounded-t-2xl sm:rounded-lg border border-line shadow-modal flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-line flex items-center justify-between gap-2 bg-subtle/60 flex-shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="text-sm font-semibold text-neutral-900 truncate">
              {initialTemplate ? 'Edit template' : 'New template'}
            </h2>
            {initialTemplate && (
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded border border-line bg-white text-neutral-600 uppercase">
                {initialTemplate.source}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowHelp((prev) => !prev)}
              className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-mono rounded-md border transition-colors ${
                showHelp
                  ? 'bg-neutral-900 text-white border-neutral-900'
                  : 'bg-white text-neutral-600 border-line hover:text-neutral-900'
              }`}
            >
              <HelpCircle className="w-3 h-3" />
              <span>How it works</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1 text-neutral-500 hover:text-neutral-900 rounded-md hover:bg-neutral-100 transition-colors"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable body */}
        <div className="overflow-y-auto divide-y divide-line flex-1">
          {showHelp && (
            <div className="p-4 bg-subtle/30">
              <TemplateSystemExplainer compact />
            </div>
          )}

          <div className="p-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                  Name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                  Subject
                </label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className={`${inputClass} font-mono`}
                />
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                Description
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="When to use this template"
                className={inputClass}
              />
            </div>
          </div>

          <div className="p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    insertSnippet(
                      '[fixed]',
                      '[/fixed]',
                      'Your locked sentence here.'
                    )
                  }
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-mono font-medium bg-neutral-900 text-white rounded-md hover:bg-neutral-800 transition-colors"
                >
                  <Lock className="w-3 h-3" />
                  <span>[fixed]</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    insertSnippet(
                      '{{ai: ',
                      '}}',
                      '1 short sentence instruction'
                    )
                  }
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-mono font-medium bg-amber-50 text-amber-800 border border-amber-200 rounded-md hover:bg-amber-100 transition-colors"
                >
                  <Sparkles className="w-3 h-3" />
                  <span>&#123;&#123;ai: ...&#125;&#125;</span>
                </button>
                {[
                  '{{resume_link}}',
                  '{{github_url}}',
                  '{{website_url}}',
                  '{{linkedin_url}}',
                  '{{recipient_first_name}}',
                  '{{company}}',
                  '{{sender_name}}',
                  ...customTagKeys.map((key) => `{{${key}}}`),
                ].map((token) => (
                  <button
                    key={token}
                    type="button"
                    onClick={() => insertSnippet(token)}
                    className="px-2 py-1 text-[10px] font-mono text-neutral-600 bg-subtle hover:bg-neutral-100 border border-line rounded-md transition-colors"
                  >
                    {token}
                  </button>
                ))}
              </div>
              <span className="text-[11px] font-mono text-neutral-500">
                {counts.fixedCount} fixed · {counts.aiCount} AI
              </span>
            </div>

            <textarea
              ref={textareaRef}
              rows={9}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="w-full px-3 py-2.5 text-xs font-mono leading-relaxed bg-subtle border border-line rounded-md text-neutral-900 focus:outline-none focus:bg-white focus:border-neutral-900 resize-y"
            />
          </div>

          <div className="p-4 space-y-2 bg-subtle/40">
            <div className="text-[10px] font-mono font-semibold uppercase tracking-wide text-neutral-500">
              Live parsed preview
            </div>
            <div className="space-y-1.5">
              {segments.map((seg, idx) => {
                if (seg.type === 'text') {
                  if (!seg.content.trim()) return null;
                  return (
                    <div
                      key={idx}
                      className="px-2.5 py-1.5 rounded-md border border-line bg-white text-xs text-neutral-700 whitespace-pre-wrap"
                    >
                      {seg.content.trim()}
                    </div>
                  );
                }
                if (seg.type === 'fixed') {
                  return (
                    <div
                      key={idx}
                      className="px-2.5 py-1.5 rounded-md border border-line border-l-4 border-l-neutral-900 bg-white space-y-0.5"
                    >
                      <div className="inline-flex items-center gap-1 text-[9px] font-mono font-semibold uppercase text-neutral-800">
                        <Lock className="w-2.5 h-2.5" />
                        <span>Fixed · Locked</span>
                      </div>
                      <div className="text-xs text-neutral-900 whitespace-pre-wrap">
                        {seg.content}
                      </div>
                    </div>
                  );
                }
                return (
                  <div
                    key={idx}
                    className="px-2.5 py-1.5 rounded-md border border-dashed border-amber-300 bg-amber-50/60 space-y-0.5"
                  >
                    <div className="inline-flex items-center gap-1 text-[9px] font-mono font-semibold uppercase text-amber-800">
                      <Sparkles className="w-2.5 h-2.5" />
                      <span>AI Editable · Slot {(seg.slotIndex ?? 0) + 1}</span>
                    </div>
                    <div className="text-xs text-amber-900">
                      {seg.content || '(empty instruction)'}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-line bg-white flex flex-wrap items-center justify-between gap-2 pb-safe flex-shrink-0">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-neutral-900 hover:bg-neutral-800 rounded-md transition-colors"
            >
              {savedFlash && <Check className="w-3.5 h-3.5" />}
              <span>
                {savedFlash
                  ? 'Saved'
                  : isCustom
                  ? 'Save changes'
                  : 'Save as custom'}
              </span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 text-xs font-medium text-neutral-600 hover:text-neutral-900"
            >
              Cancel
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            {onDuplicate && initialTemplate && (
              <button
                type="button"
                onClick={handleDuplicate}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-neutral-700 bg-white hover:bg-subtle border border-line rounded-md transition-colors"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Duplicate</span>
              </button>
            )}
            {isCustom && initialTemplate && onDelete && (
              <button
                type="button"
                onClick={() => {
                  onDelete(initialTemplate.id);
                  onClose();
                }}
                className="p-1.5 text-neutral-400 hover:text-red-600 bg-white hover:bg-red-50 border border-line hover:border-red-200 rounded-md transition-colors"
                title="Delete custom template"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
