import React from 'react';

const ANATOMY = [
  {
    step: '01',
    title: 'Subject',
    detail: '2 to 5 lowercase words that look like an internal note (e.g. "quick question re: stripe").',
  },
  {
    step: '02',
    title: 'Light hook',
    detail: 'One brief sentence showing you know what the company does — no creepy over-research.',
  },
  {
    step: '03',
    title: '1-line intro',
    detail: 'Who you are and why you are reaching out, stated plainly in a single sentence.',
  },
  {
    step: '04',
    title: 'Low-friction ask',
    detail: 'One concrete, easy-to-answer question or a 10-minute chat ask.',
  },
];

const CHECKLIST = [
  'Keep it plain text — skip banners, tracking pixels, and attachments on the first email.',
  'Stay under 95 words so the entire message reads cleanly on a phone screen.',
  'Cut filler like "I hope this email finds you well" and hype adjectives.',
  'Verify the domain accepts mail (MX check) before sending to reduce bounces.',
  'Send one short follow-up in the same thread after 4–5 business days if there is no reply.',
];

export const GuidePage: React.FC = () => {
  return (
    <div className="space-y-8 animate-fadeIn">
      <div className="pb-4 border-b border-line">
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-neutral-900">
          Guide
        </h1>
      </div>

      {/* Anatomy */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-neutral-900">
          Anatomy of a cold email
        </h2>
        <div className="bg-white rounded-md border border-line divide-y divide-line">
          {ANATOMY.map((item) => (
            <div key={item.step} className="p-4 flex items-start gap-4">
              <span className="font-mono text-xs font-semibold text-neutral-400 pt-0.5 flex-shrink-0">
                {item.step}
              </span>
              <div className="space-y-0.5">
                <div className="text-sm font-semibold text-neutral-900">
                  {item.title}
                </div>
                <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed">
                  {item.detail}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Don't Over-Personalize */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-neutral-900">
          Why brief beats overly specific
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white rounded-md border border-line p-4 space-y-2">
            <div className="inline-flex text-[11px] font-mono font-semibold uppercase px-2 py-0.5 rounded-full bg-red-50 text-red-600 border border-red-200/60">
              Too much
            </div>
            <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed">
              &ldquo;I noticed on your Q3 changelog you shipped webhook retries on
              Tuesday and your podcast from 2023 mentioned latency...&rdquo;
            </p>
          </div>
          <div className="bg-white rounded-md border border-line p-4 space-y-2">
            <div className="inline-flex text-[11px] font-mono font-semibold uppercase px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80">
              Just right
            </div>
            <p className="text-xs sm:text-sm text-neutral-900 leading-relaxed">
              &ldquo;Came across Acme recently — really clean approach to payment
              reconciliation for small teams.&rdquo;
            </p>
          </div>
        </div>
      </section>

      {/* Email Finding */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-neutral-900">
          Finding email addresses
        </h2>
        <div className="bg-white rounded-md border border-line p-4 space-y-2 text-xs sm:text-sm text-neutral-600 leading-relaxed">
          <p>
            Most startups use <code className="text-neutral-900 bg-subtle px-1 py-0.5 rounded border border-line">first@company.com</code>.
            Larger companies usually use{' '}
            <code className="text-neutral-900 bg-subtle px-1 py-0.5 rounded border border-line">first.last@company.com</code>{' '}
            or <code className="text-neutral-900 bg-subtle px-1 py-0.5 rounded border border-line">flast@company.com</code>.
          </p>
          <p>
            Use the <strong className="text-neutral-900 font-semibold">Find</strong> button on the Compose page to generate ranked guesses from the recipient name and domain.
          </p>
        </div>
      </section>

      {/* Sending Checklist */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-neutral-900">
          Deliverability checklist
        </h2>
        <div className="bg-white rounded-md border border-line divide-y divide-line">
          {CHECKLIST.map((item, idx) => (
            <div key={idx} className="px-4 py-3 flex items-start gap-3 text-xs sm:text-sm text-neutral-700">
              <span className="font-mono text-[11px] text-neutral-400 pt-0.5">
                {idx + 1}.
              </span>
              <span>{item}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
