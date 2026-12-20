import React, { useEffect, useMemo, useRef, useState } from 'react';
import { EmailTemplate } from '../types';
import {
  countTemplateSegments,
  parseFrontmatter,
  parseTemplateMarkdown,
  serializeTemplateMarkdown,
} from '../services/templateEngine';
import {
  Upload,
  Plus,
  Lock,
  Sparkles,
  Download,
  Copy,
  Trash2,
  Send,
  Check,
} from 'lucide-react';

interface TemplatesPageProps {
  templates: EmailTemplate[];
  selectedTemplateId: string;
  onSaveTemplate: (template: EmailTemplate) => void;
  onDeleteTemplate: (id: string) => void;
  onUseTemplate: (id: string) => void;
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
  builtin: 'Built-in',
};

const STARTER_CONTENT = `[fixed]Hi {{recipient_first_name}},[/fixed]

{{ai: 1 short natural opening hook}}

[fixed]I've completed two internships and love shipping fast, practical products.[/fixed]

{{ai: 1 concise line connecting my experience to {{company}}}}

[fixed]Open to a quick 10-minute chat next week?

Best,
{{sender_name}}[/fixed]`;

export const TemplatesPage: React.FC<TemplatesPageProps> = ({
  templates,
  selectedTemplateId,
  onSaveTemplate,
  onDeleteTemplate,
  onUseTemplate,
  onNotify,
}) => {
  const initial =
    templates.find((t) => t.id === selectedTemplateId) || templates[0] || null;

  const [activeId, setActiveId] = useState<string>(initial?.id || '');
  const [name, setName] = useState(initial?.name || '');
  const [description, setDescription] = useState(initial?.description || '');
  const [subject, setSubject] = useState(initial?.subject || '');
  const [content, setContent] = useState(initial?.content || '');
  const [savedFlash, setSavedFlash] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);

  const activeTemplate = useMemo(
    () => templates.find((t) => t.id === activeId) || null,
    [templates, activeId]
  );

  useEffect(() => {
    if (!activeId && templates[0]) {
      loadIntoEditor(templates[0]);
    }
  }, [activeId, templates]);

  const loadIntoEditor = (tpl: EmailTemplate) => {
    setActiveId(tpl.id);
    setName(tpl.name);
    setDescription(tpl.description);
    setSubject(tpl.subject);
    setContent(tpl.content);
  };

  const segments = useMemo(() => parseTemplateMarkdown(content), [content]);
  const counts = useMemo(() => countTemplateSegments(content), [content]);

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
    const next = content.slice(0, start) + inserted + content.slice(end);
    setContent(next);

    window.setTimeout(() => {
      el.focus();
      const cursorStart = start + before.length;
      const cursorEnd = cursorStart + (selected || placeholder).length;
      el.setSelectionRange(cursorStart, cursorEnd);
    }, 0);
  };

  const handleNewTemplate = () => {
    setActiveId('');
    setName('Untitled template');
    setDescription('');
    setSubject('quick question re: {{company}}');
    setContent(STARTER_CONTENT);
  };

  const handleSave = () => {
    const trimmedName = name.trim() || 'Untitled template';
    const now = new Date().toISOString();
    const isEditingCustom = activeTemplate?.source === 'custom';

    const saved: EmailTemplate = {
      id: isEditingCustom ? activeTemplate.id : `custom-${Date.now()}`,
      name: trimmedName,
      description: description.trim(),
      subject: subject.trim() || 'quick question re: {{company}}',
      content: content.trim(),
      source: 'custom',
      updatedAt: now,
    };

    onSaveTemplate(saved);
    setActiveId(saved.id);
    setSavedFlash(true);
    setTimeout(() => setSavedFlash(false), 1600);
    onNotify(
      isEditingCustom
        ? 'Updated custom template.'
        : 'Saved as a new Custom template.'
    );
  };

  const handleDuplicate = () => {
    const now = new Date().toISOString();
    const copy: EmailTemplate = {
      id: `custom-${Date.now()}`,
      name: `${name.trim() || 'Template'} (Copy)`,
      description: description.trim(),
      subject: subject.trim(),
      content: content.trim(),
      source: 'custom',
      updatedAt: now,
    };
    onSaveTemplate(copy);
    loadIntoEditor(copy);
    onNotify('Duplicated into Custom templates.');
  };

  const handleDownload = () => {
    const tpl: EmailTemplate = {
      id: activeId || 'template',
      name: name.trim() || 'template',
      description: description.trim(),
      subject: subject.trim(),
      content,
      source: 'custom',
      updatedAt: new Date().toISOString(),
    };
    const md = serializeTemplateMarkdown(tpl);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const slug =
      (name.trim() || 'template')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'template';
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slug}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleUploadMarkdown = async (file: File | null | undefined) => {
    if (!file) return;
    try {
      const raw = await file.text();
      const parsed = parseFrontmatter(raw);
      const fallbackName = file.name.replace(/\.(md|markdown|txt)$/i, '').replace(/[-_]+/g, ' ');
      const imported: EmailTemplate = {
        id: `custom-${Date.now()}`,
        name: parsed.name || fallbackName || 'Imported template',
        description: parsed.description || `Imported from ${file.name}`,
        subject: parsed.subject || 'quick question re: {{company}}',
        content: parsed.body,
        source: 'custom',
        updatedAt: new Date().toISOString(),
      };
      onSaveTemplate(imported);
      loadIntoEditor(imported);
      onNotify(`Imported template: ${imported.name}`);
    } catch {
      onNotify('Could not read markdown template file.');
    }
  };

  const handleDelete = () => {
    if (!activeTemplate || activeTemplate.source !== 'custom') return;
    onDeleteTemplate(activeTemplate.id);
    const remaining = templates.filter((t) => t.id !== activeTemplate.id);
    if (remaining[0]) {
      loadIntoEditor(remaining[0]);
    } else {
      handleNewTemplate();
    }
    onNotify('Deleted custom template.');
  };

  const inputClass =
    'w-full px-3 py-2 text-xs sm:text-sm bg-subtle border border-line rounded-md text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:bg-white focus:border-neutral-900 transition-colors';

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-line">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-neutral-900">
            Templates
          </h1>
          <p className="text-xs font-mono text-neutral-500">
            Lock exact lines with [fixed]...[/fixed] and mark editable spots with &#123;&#123;ai: instruction&#125;&#125;.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <input
            ref={uploadInputRef}
            type="file"
            accept=".md,.markdown,.txt"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              void handleUploadMarkdown(file);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => uploadInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-900 bg-white hover:bg-subtle border border-line rounded-md transition-colors"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Upload .md</span>
          </button>
          <button
            type="button"
            onClick={handleNewTemplate}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-neutral-900 hover:bg-neutral-800 rounded-md transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Template List */}
        <section className="lg:col-span-4 bg-white rounded-md border border-line divide-y divide-line">
          {templates.map((tpl) => {
            const isSelected = tpl.id === activeId;
            const tplCounts = countTemplateSegments(tpl.content);
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => loadIntoEditor(tpl)}
                className={`w-full text-left p-3.5 space-y-1.5 transition-colors ${
                  isSelected ? 'bg-subtle' : 'bg-white hover:bg-subtle/50'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs sm:text-sm font-semibold text-neutral-900 leading-snug">
                    {tpl.name}
                  </span>
                  <span
                    className={`flex-shrink-0 text-[10px] font-mono px-1.5 py-0.5 rounded border ${SOURCE_BADGE[tpl.source]}`}
                  >
                    {SOURCE_LABEL[tpl.source]}
                  </span>
                </div>
                {tpl.description && (
                  <p className="text-[11px] text-neutral-500 line-clamp-2">
                    {tpl.description}
                  </p>
                )}
                <div className="flex items-center gap-2 text-[10px] font-mono text-neutral-500">
                  <span className="inline-flex items-center gap-1">
                    <Lock className="w-2.5 h-2.5" />
                    {tplCounts.fixedCount} fixed
                  </span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1">
                    <Sparkles className="w-2.5 h-2.5" />
                    {tplCounts.aiCount} AI
                  </span>
                </div>
              </button>
            );
          })}
        </section>

        {/* Right: Markdown Editor & Parsed Preview */}
        <section className="lg:col-span-8 bg-white rounded-md border border-line divide-y divide-line">
          <div className="p-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                  Template name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Two-Internship Outreach"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                  Default subject
                </label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="quick question re: {{company}}"
                  className={`${inputClass} font-mono`}
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                Short description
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

          {/* Editor Toolbar + Textarea */}
          <div className="p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    insertSnippet('[fixed]', '[/fixed]', 'Your locked sentence here.')
                  }
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-mono font-medium bg-neutral-900 text-white rounded-md hover:bg-neutral-800 transition-colors"
                >
                  <Lock className="w-3 h-3" />
                  <span>[fixed]</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    insertSnippet('{{ai: ', '}}', '1 short sentence instruction')
                  }
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-mono font-medium bg-amber-50 text-amber-800 border border-amber-200 rounded-md hover:bg-amber-100 transition-colors"
                >
                  <Sparkles className="w-3 h-3" />
                  <span>&#123;&#123;ai: ...&#125;&#125;</span>
                </button>
                {(['{{recipient_first_name}}', '{{company}}', '{{sender_name}}'] as const).map(
                  (token) => (
                    <button
                      key={token}
                      type="button"
                      onClick={() => insertSnippet(token)}
                      className="px-2 py-1 text-[10px] font-mono text-neutral-600 bg-subtle hover:bg-neutral-100 border border-line rounded-md transition-colors"
                    >
                      {token}
                    </button>
                  )
                )}
              </div>

              <span className="text-[11px] font-mono text-neutral-500">
                {counts.fixedCount} fixed · {counts.aiCount} AI
              </span>
            </div>

            <textarea
              ref={textareaRef}
              rows={11}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="w-full px-3 py-2.5 text-xs font-mono leading-relaxed bg-subtle border border-line rounded-md text-neutral-900 focus:outline-none focus:bg-white focus:border-neutral-900 resize-y"
              placeholder="Write your markdown template using [fixed]...[/fixed] and {{ai: instruction}}..."
            />
          </div>

          {/* Live Parsed Preview */}
          <div className="p-4 space-y-2.5 bg-subtle/40">
            <div className="text-[11px] font-mono font-semibold uppercase tracking-wide text-neutral-500">
              Parsed preview
            </div>
            <div className="space-y-2">
              {segments.map((seg, idx) => {
                if (seg.type === 'text') {
                  if (!seg.content.trim()) return null;
                  return (
                    <div
                      key={idx}
                      className="px-3 py-2 rounded-md border border-line bg-white text-xs text-neutral-700 whitespace-pre-wrap"
                    >
                      {seg.content.trim()}
                    </div>
                  );
                }

                if (seg.type === 'fixed') {
                  return (
                    <div
                      key={idx}
                      className="px-3 py-2 rounded-md border border-line border-l-4 border-l-neutral-900 bg-white space-y-1"
                    >
                      <div className="inline-flex items-center gap-1 text-[10px] font-mono font-semibold uppercase text-neutral-900">
                        <Lock className="w-2.5 h-2.5" />
                        <span>Fixed · Locked</span>
                      </div>
                      <div className="text-xs text-neutral-900 whitespace-pre-wrap leading-relaxed">
                        {seg.content}
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    key={idx}
                    className="px-3 py-2 rounded-md border border-dashed border-amber-300 bg-amber-50/60 space-y-1"
                  >
                    <div className="inline-flex items-center gap-1 text-[10px] font-mono font-semibold uppercase text-amber-800">
                      <Sparkles className="w-2.5 h-2.5" />
                      <span>AI Editable · Slot {(seg.slotIndex ?? 0) + 1}</span>
                    </div>
                    <div className="text-xs text-amber-900 leading-relaxed">
                      {seg.content || '(empty instruction)'}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Actions */}
          <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-neutral-900 hover:bg-neutral-800 rounded-md transition-colors"
              >
                {savedFlash ? (
                  <Check className="w-3.5 h-3.5" />
                ) : null}
                <span>
                  {savedFlash
                    ? 'Saved'
                    : activeTemplate?.source === 'custom'
                    ? 'Save changes'
                    : 'Save as custom'}
                </span>
              </button>

              {activeId && (
                <button
                  type="button"
                  onClick={() => onUseTemplate(activeId)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-900 bg-white hover:bg-subtle border border-line rounded-md transition-colors"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Use in Compose</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleDuplicate}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-neutral-700 bg-white hover:bg-subtle border border-line rounded-md transition-colors"
                title="Duplicate"
              >
                <Copy className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Duplicate</span>
              </button>
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-neutral-700 bg-white hover:bg-subtle border border-line rounded-md transition-colors"
                title="Download .md"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">.md</span>
              </button>
              {activeTemplate?.source === 'custom' && (
                <button
                  type="button"
                  onClick={handleDelete}
                  className="p-1.5 text-neutral-400 hover:text-red-600 bg-white hover:bg-red-50 border border-line hover:border-red-200 rounded-md transition-colors"
                  title="Delete custom template"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
