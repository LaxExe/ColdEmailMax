import React, { useState } from 'react';
import {
  AGENT_SPEC_PROMPT,
  EXAMPLE_LEAD_JSON_STRING,
  LEAD_SCHEMA_FIELDS,
} from '../services/leadSchema';
import leadJsonSpecMd from '../../AGENTS.md?raw';
import {
  ArrowLeft,
  Bot,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileJson,
  FileText,
} from 'lucide-react';

interface AgentsPageProps {
  onBackToCompose: () => void;
  onNotify: (message: string) => void;
}

export const AgentsPage: React.FC<AgentsPageProps> = ({
  onBackToCompose,
  onNotify,
}) => {
  const [copiedKey, setCopiedKey] = useState<'spec' | 'json' | 'md' | null>(
    null
  );

  const handleCopy = async (kind: 'spec' | 'json' | 'md', text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(kind);
      onNotify(
        kind === 'spec'
          ? 'Copied full .agents spec to clipboard.'
          : kind === 'md'
          ? 'Copied lead-json-spec.md to clipboard.'
          : 'Copied example JSON to clipboard.'
      );
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      onNotify('Could not access clipboard.');
    }
  };

  const handleDownloadMd = () => {
    const blob = new Blob([leadJsonSpecMd], {
      type: 'text/markdown;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'AGENTS.md';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    onNotify('Downloaded AGENTS.md.');
  };

  const rawMdUrl = `${import.meta.env.BASE_URL}agents/lead-json-spec.md`;

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-line">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center justify-center w-7 h-7 rounded-md bg-neutral-900 text-white">
              <Bot className="w-4 h-4" />
            </span>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight font-mono text-neutral-900">
              .agents
            </h1>
            <span className="text-[11px] font-mono font-medium px-2 py-0.5 rounded-full bg-neutral-100 border border-line text-neutral-700">
              {LEAD_SCHEMA_FIELDS.length} fields
            </span>
          </div>
          <p className="text-xs text-neutral-500">
            Exact JSON schema and extraction rules for AI agents or scrapers.
            Paste the resulting JSON directly into Compose — no local server
            required.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => void handleCopy('spec', AGENT_SPEC_PROMPT)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-neutral-900 hover:bg-neutral-800 rounded-md transition-colors"
          >
            {copiedKey === 'spec' ? (
              <Check className="w-3.5 h-3.5" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            <span>
              {copiedKey === 'spec' ? 'Copied Spec' : 'Copy Agent Spec'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => void handleCopy('json', EXAMPLE_LEAD_JSON_STRING)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-800 bg-white hover:bg-subtle border border-line rounded-md transition-colors"
          >
            {copiedKey === 'json' ? (
              <Check className="w-3.5 h-3.5" />
            ) : (
              <FileJson className="w-3.5 h-3.5" />
            )}
            <span>{copiedKey === 'json' ? 'Copied JSON' : 'Copy Example JSON'}</span>
          </button>

          <button
            type="button"
            onClick={onBackToCompose}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-700 bg-white hover:bg-subtle border border-line rounded-md transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Compose</span>
          </button>
        </div>
      </div>

      {/* Field-by-field JSON specification */}
      <section className="bg-white rounded-md border border-line overflow-hidden">
        <div className="px-4 py-3 border-b border-line bg-subtle/60 flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-neutral-900 tracking-tight">
            Required &amp; Optional JSON Fields
          </span>
          <span className="text-[11px] font-mono text-neutral-500">
            Flat JSON object · UTF-8 strings
          </span>
        </div>

        <div className="divide-y divide-line">
          {LEAD_SCHEMA_FIELDS.map((field) => (
            <div
              key={field.key}
              className="p-4 grid grid-cols-1 md:grid-cols-12 gap-2.5 md:gap-4 items-start"
            >
              <div className="md:col-span-4 space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <code className="text-xs font-mono font-semibold text-neutral-900 bg-subtle border border-line px-1.5 py-0.5 rounded">
                    &quot;{field.key}&quot;
                  </code>
                  <span
                    className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${
                      field.required
                        ? 'bg-neutral-900 text-white border-neutral-900'
                        : 'bg-white text-neutral-500 border-line'
                    }`}
                  >
                    {field.required ? 'recommended' : 'optional'}
                  </span>
                </div>
                <div className="text-[11px] font-mono text-neutral-400">
                  {field.type} · {field.source}
                </div>
              </div>

              <div className="md:col-span-8 space-y-1.5">
                <p className="text-xs text-neutral-800 leading-relaxed">
                  {field.description}
                </p>
                <div className="text-[11px] font-mono text-neutral-600 bg-subtle/70 border border-line/80 rounded px-2.5 py-1.5 break-all">
                  <span className="text-neutral-400">example: </span>
                  &quot;{field.example}&quot;
                </div>
                {field.aliases.length > 0 && (
                  <div className="text-[10px] font-mono text-neutral-400">
                    Also accepts:{' '}
                    {field.aliases.map((alias) => `"${alias}"`).join(', ')}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Example JSON + Ready-to-paste Agent Prompt */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="bg-white rounded-md border border-line overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-line bg-subtle/60 flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-neutral-900">
              Example JSON Payload
            </span>
            <button
              type="button"
              onClick={() => void handleCopy('json', EXAMPLE_LEAD_JSON_STRING)}
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-mono text-neutral-700 bg-white hover:bg-subtle border border-line rounded transition-colors"
            >
              {copiedKey === 'json' ? (
                <Check className="w-3 h-3" />
              ) : (
                <Copy className="w-3 h-3" />
              )}
              <span>{copiedKey === 'json' ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
          <pre className="p-4 text-[11px] sm:text-xs font-mono text-neutral-800 leading-relaxed overflow-x-auto flex-1 bg-white">
            {EXAMPLE_LEAD_JSON_STRING}
          </pre>
        </section>

        <section className="bg-white rounded-md border border-line overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-line bg-subtle/60 flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-neutral-900">
              Agent Prompt / Instructions
            </span>
            <button
              type="button"
              onClick={() => void handleCopy('spec', AGENT_SPEC_PROMPT)}
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-mono text-neutral-700 bg-white hover:bg-subtle border border-line rounded transition-colors"
            >
              {copiedKey === 'spec' ? (
                <Check className="w-3 h-3" />
              ) : (
                <Copy className="w-3 h-3" />
              )}
              <span>{copiedKey === 'spec' ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
          <pre className="p-4 text-[11px] font-mono text-neutral-700 leading-relaxed whitespace-pre-wrap overflow-x-auto flex-1 bg-white">
            {AGENT_SPEC_PROMPT}
          </pre>
        </section>
      </div>

      {/* Full Markdown Spec File (.agents/lead-json-spec.md) */}
      <section className="bg-white rounded-md border border-line overflow-hidden">
        <div className="px-4 py-3 border-b border-line bg-subtle/60 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileText className="w-3.5 h-3.5 text-neutral-700" />
            <code className="text-xs font-mono font-semibold text-neutral-900">
              AGENTS.md
            </code>
            <span className="text-[10px] font-mono text-neutral-500">
              End-to-end agent workflow &amp; JSON format
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => void handleCopy('md', leadJsonSpecMd)}
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-mono text-neutral-700 bg-white hover:bg-subtle border border-line rounded transition-colors"
            >
              {copiedKey === 'md' ? (
                <Check className="w-3 h-3" />
              ) : (
                <Copy className="w-3 h-3" />
              )}
              <span>{copiedKey === 'md' ? 'Copied' : 'Copy .md'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadMd}
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-mono text-neutral-700 bg-white hover:bg-subtle border border-line rounded transition-colors"
            >
              <Download className="w-3 h-3" />
              <span>Download</span>
            </button>
            <a
              href={rawMdUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-mono text-neutral-700 bg-white hover:bg-subtle border border-line rounded transition-colors"
            >
              <ExternalLink className="w-3 h-3" />
              <span>Raw .md</span>
            </a>
          </div>
        </div>
        <pre className="p-4 text-[11px] font-mono text-neutral-800 leading-relaxed whitespace-pre-wrap overflow-x-auto max-h-[520px] overflow-y-auto bg-white">
          {leadJsonSpecMd}
        </pre>
      </section>
    </div>
  );
};
