import React from 'react';
import { Lock, Sparkles, Braces } from 'lucide-react';

interface TemplateSystemExplainerProps {
  compact?: boolean;
}

const VARIABLES = [
  '{{recipient_first_name}}',
  '{{recipient_name}}',
  '{{company}}',
  '{{sender_name}}',
  '{{sender_link}}',
];

export const TemplateSystemExplainer: React.FC<TemplateSystemExplainerProps> = ({
  compact = false,
}) => {
  return (
    <section className="bg-white rounded-md border border-line divide-y divide-line">
      <div className="px-4 py-3 bg-subtle/60 flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-neutral-900 tracking-tight">
          How this template system works
        </span>
        <span className="text-[10px] font-mono text-neutral-500 uppercase">
          Markdown
        </span>
      </div>

      <div
        className={`p-4 grid grid-cols-1 ${
          compact ? 'gap-3' : 'md:grid-cols-3 gap-4'
        }`}
      >
        {/* Fixed */}
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold text-neutral-900">
            <Lock className="w-3 h-3" />
            <span>[fixed]...[/fixed]</span>
          </div>
          <p className="text-xs text-neutral-600 leading-relaxed">
            Locks your exact wording. The server splices these lines back in
            verbatim so AI never rewrites or softens them.
          </p>
        </div>

        {/* AI */}
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold text-amber-800">
            <Sparkles className="w-3 h-3" />
            <span>&#123;&#123;ai: instruction&#125;&#125;</span>
          </div>
          <p className="text-xs text-neutral-600 leading-relaxed">
            Marks an editable slot. AI fills only this spot using the LinkedIn
            profile, auto-scanned company info, additional context, and resume.
          </p>
        </div>

        {/* Variables */}
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold text-neutral-700">
            <Braces className="w-3 h-3" />
            <span>Variables</span>
          </div>
          <p className="text-xs text-neutral-600 leading-relaxed">
            Replaced automatically before sending — works inside both fixed and
            regular lines.
          </p>
          <div className="flex flex-wrap gap-1 pt-0.5">
            {VARIABLES.map((token) => (
              <code
                key={token}
                className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-subtle border border-line text-neutral-700"
              >
                {token}
              </code>
            ))}
          </div>
        </div>
      </div>

      {!compact && (
        <div className="p-4 bg-subtle/40 space-y-2">
          <div className="text-[10px] font-mono font-semibold uppercase tracking-wide text-neutral-500">
            Example flow
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <pre className="p-3 rounded-md bg-white border border-line font-mono text-[11px] leading-relaxed text-neutral-800 overflow-x-auto whitespace-pre-wrap">{`[fixed]Hi {{recipient_first_name}},[/fixed]

{{ai: 1 short natural opening hook}}

[fixed]Open to a quick 10-min chat?
Best, {{sender_name}}[/fixed]`}</pre>
            <div className="space-y-1.5">
              <div className="px-2.5 py-1.5 rounded-md border border-line border-l-4 border-l-neutral-900 bg-white">
                <div className="text-[9px] font-mono font-semibold uppercase text-neutral-700">
                  Fixed · Locked
                </div>
                <div className="text-neutral-900">Hi Alex,</div>
              </div>
              <div className="px-2.5 py-1.5 rounded-md border border-dashed border-amber-300 bg-amber-50/60">
                <div className="text-[9px] font-mono font-semibold uppercase text-amber-800">
                  AI Editable · Slot 1
                </div>
                <div className="text-amber-900">
                  1 short natural opening hook
                </div>
              </div>
              <div className="px-2.5 py-1.5 rounded-md border border-line border-l-4 border-l-neutral-900 bg-white">
                <div className="text-[9px] font-mono font-semibold uppercase text-neutral-700">
                  Fixed · Locked
                </div>
                <div className="text-neutral-900">
                  Open to a quick 10-min chat? Best, Jordan
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
