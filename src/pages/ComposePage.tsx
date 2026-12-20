import React, { useEffect, useState } from 'react';
import {
  EmailCandidate,
  EmailDraft,
  EmailGoal,
  EmailLength,
  GenerationMode,
  SenderProfile,
} from '../types';
import {
  fetchCompanyBlurb,
  findEmailCandidates,
  generateColdEmail,
} from '../services/api';
import {
  countWords,
  extractDomain,
  guessCompanyNameFromDomain,
} from '../services/emailPatterns';
import {
  Search,
  Globe,
  Sparkles,
  Copy,
  Check,
  ExternalLink,
  Mail,
  Bookmark,
  RefreshCw,
  Loader2,
  RotateCcw,
} from 'lucide-react';

interface ComposePageProps {
  profile: SenderProfile;
  activeDraft: EmailDraft | null;
  onSaveDraft: (draft: EmailDraft) => void;
  onClearActiveDraft: () => void;
  onNotify: (message: string) => void;
}

const GOALS: Array<{ id: EmailGoal; label: string }> = [
  { id: 'chat', label: 'Quick chat' },
  { id: 'feedback', label: 'Feedback' },
  { id: 'role', label: 'Role / Hiring' },
  { id: 'partnership', label: 'Partnership' },
  { id: 'custom', label: 'Custom' },
];

const LENGTHS: Array<{ id: EmailLength; label: string }> = [
  { id: 'ultra-short', label: 'Ultra-short (~60w)' },
  { id: 'short', label: 'Short (~100w)' },
];

export const ComposePage: React.FC<ComposePageProps> = ({
  profile,
  activeDraft,
  onSaveDraft,
  onClearActiveDraft,
  onNotify,
}) => {
  const [draftId, setDraftId] = useState<string | null>(null);
  const [recipientName, setRecipientName] = useState('');
  const [recipientRole, setRecipientRole] = useState('');
  const [recipientEmail, setRecipientEmail] = useState('');
  const [companyUrl, setCompanyUrl] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [companyBlurb, setCompanyBlurb] = useState('');
  const [senderName, setSenderName] = useState(profile.name);
  const [senderIntro, setSenderIntro] = useState(profile.intro);
  const [goal, setGoal] = useState<EmailGoal>('chat');
  const [length, setLength] = useState<EmailLength>('ultra-short');

  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [mode, setMode] = useState<GenerationMode>('template');

  const [candidates, setCandidates] = useState<EmailCandidate[]>([]);
  const [mxStatus, setMxStatus] = useState<boolean | null>(null);
  const [showCandidates, setShowCandidates] = useState(false);

  const [isScanning, setIsScanning] = useState(false);
  const [isFinding, setIsFinding] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setSenderName(profile.name);
    setSenderIntro(profile.intro);
  }, [profile.name, profile.intro]);

  useEffect(() => {
    if (!activeDraft) return;
    setDraftId(activeDraft.id);
    setRecipientName(activeDraft.recipientName);
    setRecipientRole(activeDraft.recipientRole);
    setRecipientEmail(activeDraft.recipientEmail);
    setCompanyUrl(activeDraft.companyUrl);
    setCompanyName(activeDraft.companyName);
    setCompanyBlurb(activeDraft.companyBlurb);
    setGoal(activeDraft.goal);
    setLength(activeDraft.length);
    setSubject(activeDraft.subject);
    setBody(activeDraft.body);
    setMode(activeDraft.mode);
    setCandidates([]);
    setShowCandidates(false);
    setMxStatus(null);
  }, [activeDraft]);

  const wordCount = countWords(body);
  const isWordCountTight = wordCount === 0 || wordCount <= 95;
  const domain = extractDomain(companyUrl);

  const handleFindEmails = async () => {
    if (!recipientName.trim() || !domain) {
      onNotify('Enter recipient name and company URL first.');
      return;
    }
    setIsFinding(true);
    try {
      const result = await findEmailCandidates(recipientName, companyUrl);
      setCandidates(result.candidates);
      setMxStatus(result.hasMx);
      setShowCandidates(true);
      if (!recipientEmail.trim() && result.candidates[0]) {
        setRecipientEmail(result.candidates[0].email);
      }
    } finally {
      setIsFinding(false);
    }
  };

  const handleScanCompany = async () => {
    if (!companyUrl.trim()) {
      onNotify('Enter a company URL to scan.');
      return;
    }
    setIsScanning(true);
    try {
      const info = await fetchCompanyBlurb(companyUrl);
      setCompanyName(info.companyName);
      setCompanyBlurb(info.blurb);
      onNotify(
        info.source === 'api'
          ? info.summarizedByAi
            ? 'Company summarized via AI.'
            : 'Company metadata scanned.'
          : 'Extracted company name from URL (connect API for live site scan).'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to scan company URL.');
    } finally {
      setIsScanning(false);
    }
  };

  const handleGenerate = async () => {
    setIsGenerating(true);
    try {
      const resolvedCompany =
        companyName.trim() || guessCompanyNameFromDomain(companyUrl) || '';
      if (resolvedCompany && !companyName.trim()) {
        setCompanyName(resolvedCompany);
      }

      const result = await generateColdEmail({
        recipientName,
        recipientRole,
        recipientEmail,
        companyName: resolvedCompany,
        companyUrl,
        companyBlurb,
        senderName,
        senderIntro,
        senderLink: profile.link,
        goal,
        length,
      });

      setSubject(result.subject);
      setBody(result.body);
      setMode(result.mode);

      if (result.notice) {
        onNotify(result.notice);
      }
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopy = async () => {
    const text = subject.trim() ? `Subject: ${subject.trim()}\n\n${body}` : body;
    if (!text.trim()) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      onNotify('Copied draft to clipboard.');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      onNotify('Could not access clipboard.');
    }
  };

  const handleSave = () => {
    if (!subject.trim() && !body.trim()) {
      onNotify('Generate or write a draft before saving.');
      return;
    }
    const now = new Date().toISOString();
    const id = draftId || `draft-${Date.now()}`;
    const saved: EmailDraft = {
      id,
      recipientName: recipientName.trim(),
      recipientRole: recipientRole.trim(),
      recipientEmail: recipientEmail.trim(),
      companyName:
        companyName.trim() || guessCompanyNameFromDomain(companyUrl) || '',
      companyUrl: companyUrl.trim(),
      companyDomain: domain,
      companyBlurb: companyBlurb.trim(),
      goal,
      length,
      subject: subject.trim(),
      body,
      status: activeDraft?.id === id ? activeDraft.status : 'draft',
      mode,
      createdAt: activeDraft?.id === id ? activeDraft.createdAt : now,
      updatedAt: now,
    };
    setDraftId(id);
    onSaveDraft(saved);
    onNotify('Saved to History.');
  };

  const handleReset = () => {
    setDraftId(null);
    setRecipientName('');
    setRecipientRole('');
    setRecipientEmail('');
    setCompanyUrl('');
    setCompanyName('');
    setCompanyBlurb('');
    setSubject('');
    setBody('');
    setCandidates([]);
    setShowCandidates(false);
    setMxStatus(null);
    onClearActiveDraft();
  };

  const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(
    recipientEmail.trim()
  )}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  const mailtoUrl = `mailto:${encodeURIComponent(
    recipientEmail.trim()
  )}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  const inputClass =
    'w-full px-3 py-2 text-xs sm:text-sm bg-subtle border border-line rounded-md text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:bg-white focus:border-neutral-900 transition-colors';

  const labelClass =
    'block text-[11px] font-medium text-neutral-600 mb-1';

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex items-end justify-between gap-4 pb-4 border-b border-line">
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-neutral-900">
          Compose
        </h1>
        {(recipientName || companyUrl || subject || body) && (
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-neutral-600 hover:text-neutral-900 bg-white border border-line rounded-md hover:bg-subtle transition-colors"
          >
            <RotateCcw className="w-3 h-3" />
            <span>New</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column: Inputs */}
        <section className="lg:col-span-5 bg-white rounded-md border border-line divide-y divide-line">
          {/* Recipient */}
          <div className="p-4 space-y-3">
            <div className="text-xs font-semibold text-neutral-900 tracking-tight">
              Recipient
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
              <div>
                <label htmlFor="recipient-name" className={labelClass}>
                  Full name
                </label>
                <input
                  id="recipient-name"
                  type="text"
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  placeholder="Alex Rivera"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="recipient-role" className={labelClass}>
                  Role (optional)
                </label>
                <input
                  id="recipient-role"
                  type="text"
                  value={recipientRole}
                  onChange={(e) => setRecipientRole(e.target.value)}
                  placeholder="Head of Engineering"
                  className={inputClass}
                />
              </div>
            </div>

            <div>
              <label htmlFor="recipient-email" className={labelClass}>
                Email address
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="recipient-email"
                  type="email"
                  value={recipientEmail}
                  onChange={(e) => setRecipientEmail(e.target.value)}
                  placeholder="alex@company.com"
                  className={`${inputClass} font-mono`}
                />
                <button
                  type="button"
                  onClick={handleFindEmails}
                  disabled={isFinding}
                  className="flex-shrink-0 inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-neutral-900 bg-white hover:bg-subtle border border-line rounded-md transition-colors disabled:opacity-50"
                >
                  {isFinding ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Search className="w-3.5 h-3.5" />
                  )}
                  <span>Find</span>
                </button>
              </div>

              {showCandidates && candidates.length > 0 && (
                <div className="mt-2.5 p-2.5 bg-subtle border border-line rounded-md space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-mono text-neutral-500">
                    <span>{domain}</span>
                    {mxStatus !== null && (
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[10px] font-medium ${
                          mxStatus
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/80'
                            : 'bg-amber-50 text-amber-700 border border-amber-200/80'
                        }`}
                      >
                        {mxStatus ? 'MX valid' : 'No MX'}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {candidates.map((cand) => {
                      const selected =
                        recipientEmail.trim().toLowerCase() === cand.email;
                      return (
                        <button
                          key={cand.email}
                          type="button"
                          onClick={() => setRecipientEmail(cand.email)}
                          className={`px-2 py-1 text-[11px] font-mono rounded-md border transition-colors ${
                            selected
                              ? 'bg-neutral-900 text-white border-neutral-900'
                              : 'bg-white text-neutral-700 border-line hover:border-neutral-400'
                          }`}
                        >
                          {cand.email}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Company */}
          <div className="p-4 space-y-3">
            <div className="text-xs font-semibold text-neutral-900 tracking-tight">
              Company
            </div>

            <div>
              <label htmlFor="company-url" className={labelClass}>
                Company URL
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="company-url"
                  type="text"
                  value={companyUrl}
                  onChange={(e) => setCompanyUrl(e.target.value)}
                  placeholder="https://company.com"
                  className={inputClass}
                />
                <button
                  type="button"
                  onClick={handleScanCompany}
                  disabled={isScanning}
                  className="flex-shrink-0 inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-neutral-900 bg-white hover:bg-subtle border border-line rounded-md transition-colors disabled:opacity-50"
                >
                  {isScanning ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Globe className="w-3.5 h-3.5" />
                  )}
                  <span>Scan</span>
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="company-blurb" className={labelClass}>
                Short company blurb
              </label>
              <textarea
                id="company-blurb"
                rows={2}
                value={companyBlurb}
                onChange={(e) => setCompanyBlurb(e.target.value)}
                placeholder="Keep it brief — 1 line on what they do."
                className={`${inputClass} resize-none`}
              />
            </div>
          </div>

          {/* Your Intro & Goal */}
          <div className="p-4 space-y-3">
            <div className="text-xs font-semibold text-neutral-900 tracking-tight">
              Your intro &amp; goal
            </div>

            <div>
              <label htmlFor="sender-name" className={labelClass}>
                Your name
              </label>
              <input
                id="sender-name"
                type="text"
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                placeholder="Jordan Lee"
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="sender-intro" className={labelClass}>
                1-line intro
              </label>
              <textarea
                id="sender-intro"
                rows={2}
                value={senderIntro}
                onChange={(e) => setSenderIntro(e.target.value)}
                placeholder="I'm a CS student building fast developer tools."
                className={`${inputClass} resize-none`}
              />
            </div>

            <div>
              <span className={labelClass}>Goal</span>
              <div className="flex flex-wrap gap-1.5">
                {GOALS.map((item) => {
                  const active = goal === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setGoal(item.id)}
                      className={`px-2.5 py-1 text-xs rounded-md border transition-colors ${
                        active
                          ? 'bg-neutral-900 text-white border-neutral-900 font-medium'
                          : 'bg-white text-neutral-600 border-line hover:text-neutral-900 hover:bg-subtle'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <span className={labelClass}>Length</span>
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-neutral-100 border border-line rounded-md">
                {LENGTHS.map((item) => {
                  const active = length === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setLength(item.id)}
                      className={`px-2.5 py-1.5 text-xs rounded-md transition-all ${
                        active
                          ? 'bg-white text-neutral-900 shadow-sm font-semibold'
                          : 'text-neutral-500 hover:text-neutral-900'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Primary Action */}
          <div className="p-4">
            <button
              type="button"
              onClick={handleGenerate}
              disabled={isGenerating}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-neutral-900 hover:bg-neutral-800 rounded-md transition-colors disabled:opacity-60 active:scale-[0.99]"
            >
              {isGenerating ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              <span>{isGenerating ? 'Generating...' : 'Generate email'}</span>
            </button>
          </div>
        </section>

        {/* Right Column: Draft Output */}
        <section className="lg:col-span-7 bg-white rounded-md border border-line divide-y divide-line">
          <div className="px-4 py-3 flex items-center justify-between gap-2 bg-subtle/60">
            <span className="text-xs font-semibold text-neutral-900 tracking-tight">
              Draft
            </span>
            <div className="flex items-center gap-2">
              <span
                className={`text-[11px] font-mono font-medium px-2 py-0.5 rounded-full border ${
                  isWordCountTight
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
                    : 'bg-amber-50 text-amber-700 border-amber-200/80'
                }`}
              >
                {wordCount} words
              </span>
              <span className="text-[11px] font-mono font-medium px-2 py-0.5 rounded-full bg-white text-neutral-600 border border-line uppercase">
                {mode === 'ai' ? 'AI' : 'Template'}
              </span>
            </div>
          </div>

          <div className="p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs pb-2 border-b border-line/70">
              <span className="font-mono text-neutral-400 w-12 flex-shrink-0">
                To
              </span>
              <span className="font-mono text-neutral-800 truncate">
                {recipientEmail.trim() || '—'}
              </span>
            </div>

            <div className="flex items-center gap-2 pb-2 border-b border-line/70">
              <label
                htmlFor="draft-subject"
                className="font-mono text-xs text-neutral-400 w-12 flex-shrink-0"
              >
                Subj
              </label>
              <input
                id="draft-subject"
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="quick question"
                className="w-full text-xs sm:text-sm font-medium text-neutral-900 placeholder:text-neutral-300 focus:outline-none bg-transparent"
              />
            </div>

            <textarea
              id="draft-body"
              rows={12}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Fill in the fields and click Generate email."
              className="w-full text-sm leading-relaxed text-neutral-900 placeholder:text-neutral-400 focus:outline-none bg-transparent resize-y min-h-[240px]"
            />
          </div>

          {/* Action Bar */}
          <div className="px-4 py-3 bg-subtle/40 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                disabled={!body.trim() && !subject.trim()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-neutral-900 hover:bg-neutral-800 rounded-md transition-colors disabled:opacity-40"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>

              <a
                href={gmailUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-900 bg-white hover:bg-subtle border border-line rounded-md transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Gmail</span>
              </a>

              <a
                href={mailtoUrl}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-900 bg-white hover:bg-subtle border border-line rounded-md transition-colors"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Mail app</span>
              </a>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-700 bg-white hover:bg-subtle border border-line rounded-md transition-colors"
              >
                <Bookmark className="w-3.5 h-3.5" />
                <span>Save</span>
              </button>

              <button
                type="button"
                onClick={handleGenerate}
                disabled={isGenerating}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-700 bg-white hover:bg-subtle border border-line rounded-md transition-colors disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${isGenerating ? 'animate-spin' : ''}`}
                />
                <span>Regenerate</span>
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
