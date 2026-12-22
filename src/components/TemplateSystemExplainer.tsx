import React, { useState } from 'react';
import { Lock, Sparkles, Braces, ChevronDown, ChevronRight } from 'lucide-react';

interface TemplateSystemExplainerProps {
  compact?: boolean;
}

const VARIABLES = [
  '{{resume_link}}',
  '{{github_url}}',
  '{{website_url}}',
  '{{linkedin_url}}',
  '{{recipient_first_name}}',
  '{{company}}',
  '{{sender_name}}',
];

export const TemplateSystemExplainer: React.FC<TemplateSystemExplainerProps> = ({
  compact = false,
}) => {
  const [showExample, setShowExample] = useState(false);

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
            profile, auto-scanned company info, additional context, and best
            matching resume highlights.
          </p>
        </div>

        {/* Variables */}
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold text-neutral-700">
            <Braces className="w-3 h-3" />
            <span>Link &amp; text tags</span>
          </div>
          <p className="text-xs text-neutral-600 leading-relaxed">
            Replaced automatically before sending. Add custom link tags anytime
            in Settings.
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
        <div className="bg-subtle/40">
          <button
            type="button"
            onClick={() => setShowExample((prev) => !prev)}
            className="w-full px-4 py-2.5 flex items-center justify-between gap-2 text-xs font-mono text-neutral-700 hover:text-neutral-900 hover:bg-subtle transition-colors"
          >
            <span className="font-medium">
              {showExample ? 'Show less' : 'Show more'} · Example flow
            </span>
            {showExample ? (
              <ChevronDown className="w-3.5 h-3.5 text-neutral-500" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5 text-neutral-500" />
            )}
          </button>

          {showExample && (
            <div className="px-4 pb-4 pt-1 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs animate-fadeIn">
              <pre className="p-3 rounded-md bg-white border border-line font-mono text-[11px] leading-relaxed text-neutral-800 overflow-x-auto whitespace-pre-wrap">{`[fixed]Hi {{recipient_first_name}},[/fixed]

{{ai: 1 short natural opening hook}}

[fixed]Resume: {{resume_link}}
GitHub: {{github_url}}
Open to a quick 10-min chat?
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
                    Resume / GitHub links + chat ask
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
