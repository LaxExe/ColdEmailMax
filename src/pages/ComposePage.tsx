import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ContextDoc,
  ContextTrigger,
  EmailCandidate,
  EmailDraft,
  EmailGoal,
  EmailLength,
  EmailTemplate,
  GenerationMode,
  ResumeAttachment,
  SenderProfile,
  WorkspaceId,
} from '../types';
import {
  fetchCompanyBlurb,
  findEmailCandidates,
  generateColdEmail,
  lookupLinkedInProfile,
} from '../services/api';
import { countTemplateSegments } from '../services/templateEngine';
import {
  countWords,
  extractDomain,
  guessCompanyNameFromDomain,
} from '../services/emailPatterns';
import { useVoiceInput } from '../hooks/useVoiceInput';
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
  Mic,
  Square,
  Plus,
  Trash2,
  ChevronDown,
  ChevronRight,
  Linkedin,
  Upload,
  FileText,
  Paperclip,
  X,
} from 'lucide-react';

interface ComposePageProps {
  workspace: WorkspaceId;
  profile: SenderProfile;
  presetResume: ResumeAttachment | null;
  contextDocs: ContextDoc[];
  templates: EmailTemplate[];
  selectedTemplateId: string;
  onSelectTemplateId: (id: string) => void;
  onOpenTemplates: () => void;
  activeDraft: EmailDraft | null;
  onToggleContextDoc: (id: string) => void;
  onAddLocalContextDoc: (title: string, content: string) => void;
  onDeleteLocalContextDoc: (id: string) => void;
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

const CONTEXT_TRIGGERS: Array<{
  id: Exclude<ContextTrigger, null>;
  label: string;
  starter: string;
}> = [
  { id: 'linkedin', label: 'LinkedIn post', starter: 'Saw your LinkedIn post about ' },
  { id: 'hiring', label: 'Team hiring', starter: 'Noticed your team has already been hiring for summer ' },
  { id: 'open-role', label: 'Open role', starter: 'Saw the open position on your team for ' },
  { id: 'news', label: 'Recent news', starter: 'Saw the recent update about ' },
];

function formatFileSize(bytes?: number): string {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const ComposePage: React.FC<ComposePageProps> = ({
  workspace,
  profile,
  presetResume,
  contextDocs,
  templates,
  selectedTemplateId,
  onSelectTemplateId,
  onOpenTemplates,
  activeDraft,
  onToggleContextDoc,
  onAddLocalContextDoc,
  onDeleteLocalContextDoc,
  onSaveDraft,
  onClearActiveDraft,
  onNotify,
}) => {
  const [draftId, setDraftId] = useState<string | null>(null);
  const [recipientLinkedIn, setRecipientLinkedIn] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [recipientRole, setRecipientRole] = useState('');
  const [recipientEmail, setRecipientEmail] = useState('');
  const [companyUrl, setCompanyUrl] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [companyBlurb, setCompanyBlurb] = useState('');
  const [senderName, setSenderName] = useState(profile.name);
  const [senderIntro, setSenderIntro] = useState(profile.intro);
  const [extraContext, setExtraContext] = useState('');
  const [contextTrigger, setContextTrigger] = useState<ContextTrigger>(null);
  const [goal, setGoal] = useState<EmailGoal>('chat');
  const [length, setLength] = useState<EmailLength>('ultra-short');

  const extraContextRef = useRef<HTMLTextAreaElement>(null);
  const resumeInputRef = useRef<HTMLInputElement>(null);

  const [customResume, setCustomResume] = useState<ResumeAttachment | null>(null);
  const [usePresetResume, setUsePresetResume] = useState(true);
  const [isDraggingResume, setIsDraggingResume] = useState(false);
  const [showResumeText, setShowResumeText] = useState(false);
  const [isLookingUpLinkedIn, setIsLookingUpLinkedIn] = useState(false);

  const [expandedDocIds, setExpandedDocIds] = useState<Record<string, boolean>>({});
  const [addingContext, setAddingContext] = useState(false);
  const [newDocTitle, setNewDocTitle] = useState('');
  const [newDocContent, setNewDocContent] = useState('');

  const handleVoiceChunk = useCallback((chunk: string) => {
    setExtraContext((prev) => {
      const base = prev.trimEnd();
      return base ? `${base} ${chunk}` : chunk;
    });
  }, []);

  const handleSelectTrigger = (triggerId: Exclude<ContextTrigger, null>) => {
    const chosen = CONTEXT_TRIGGERS.find((t) => t.id === triggerId);
    if (!chosen) return;

    if (contextTrigger === triggerId) {
      setContextTrigger(null);
      if (extraContext === chosen.starter) {
        setExtraContext('');
      }
      return;
    }

    const isEmptyOrUntouchedStarter =
      !extraContext.trim() ||
      CONTEXT_TRIGGERS.some((t) => t.starter.trim() === extraContext.trim());

    setContextTrigger(triggerId);
    if (isEmptyOrUntouchedStarter) {
      setExtraContext(chosen.starter);
    }

    window.setTimeout(() => {
      const el = extraContextRef.current;
      if (el) {
        el.focus();
        const end = el.value.length;
        el.setSelectionRange(end, end);
      }
    }, 0);
  };

  const voice = useVoiceInput({ onTranscript: handleVoiceChunk });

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
    setRecipientLinkedIn(activeDraft.recipientLinkedIn || '');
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
    setExtraContext(activeDraft.extraContext || '');
    setContextTrigger(activeDraft.contextTrigger || null);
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
      const result = await findEmailCandidates(recipientName, companyUrl, workspace);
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
      const info = await fetchCompanyBlurb(companyUrl, workspace);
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

  const activeResume: ResumeAttachment | null =
    customResume ?? (usePresetResume ? presetResume : null);

  const selectedTemplate =
    templates.find((t) => t.id === selectedTemplateId) || null;
  const selectedTemplateCounts = selectedTemplate
    ? countTemplateSegments(selectedTemplate.content)
    : null;

  const handleLinkedInLookup = async () => {
    if (!recipientLinkedIn.trim()) {
      onNotify('Paste a LinkedIn profile URL first.');
      return;
    }
    setIsLookingUpLinkedIn(true);
    try {
      const info = await lookupLinkedInProfile(recipientLinkedIn, workspace);
      if (info.fullName) setRecipientName(info.fullName);
      if (info.role) setRecipientRole(info.role);
      if (info.companyName) setCompanyName(info.companyName);
      if (info.companyUrl) setCompanyUrl(info.companyUrl);
      if (info.email) setRecipientEmail(info.email);

      if (info.enriched) {
        onNotify(
          `Loaded profile via ${info.provider || 'API'}.`
        );
        if (!info.email && info.fullName && (info.companyDomain || info.companyUrl)) {
          const emailResult = await findEmailCandidates(
            info.fullName,
            info.companyDomain || info.companyUrl || '',
            workspace
          );
          setCandidates(emailResult.candidates);
          setMxStatus(emailResult.hasMx);
          setShowCandidates(true);
          if (emailResult.candidates[0]) {
            setRecipientEmail(emailResult.candidates[0].email);
          }
        }
      } else if (info.notice) {
        onNotify(info.notice);
      }
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'LinkedIn lookup failed.'
      );
    } finally {
      setIsLookingUpLinkedIn(false);
    }
  };

  const handleResumeFile = async (file: File | null | undefined) => {
    if (!file) return;
    const isTextReadable =
      /\.(txt|md)$/i.test(file.name) ||
      file.type.startsWith('text/');

    if (isTextReadable) {
      try {
        const text = (await file.text()).trim();
        setCustomResume({
          fileName: file.name,
          fileSize: file.size,
          content: text,
          source: 'custom',
        });
        setShowResumeText(false);
        onNotify(`Loaded custom resume: ${file.name}`);
      } catch {
        onNotify('Could not read resume file.');
      }
      return;
    }

    setCustomResume({
      fileName: file.name,
      fileSize: file.size,
      content: '',
      source: 'custom',
    });
    setShowResumeText(true);
    onNotify(`Attached ${file.name} — optionally paste key text for AI tailoring.`);
  };

  const handleGenerate = async () => {
    setIsGenerating(true);
    try {
      const resolvedCompany =
        companyName.trim() || guessCompanyNameFromDomain(companyUrl) || '';
      if (resolvedCompany && !companyName.trim()) {
        setCompanyName(resolvedCompany);
      }

      const activePreloaded =
        workspace === 'lakshman'
          ? contextDocs
              .filter((doc) => doc.enabled && doc.content.trim())
              .map((doc) => `### ${doc.title}\n${doc.content.trim()}`)
              .join('\n\n')
          : '';

      const result = await generateColdEmail(
        {
          recipientName,
          recipientRole,
          recipientEmail,
          companyName: resolvedCompany,
          companyUrl,
          companyBlurb,
          senderName,
          senderIntro,
          senderLink: profile.link,
          extraContext: extraContext.trim() || undefined,
          contextTrigger: contextTrigger || undefined,
          preloadedContext: activePreloaded || undefined,
          resumeContext: activeResume?.content.trim() || undefined,
          template: selectedTemplate,
          goal,
          length,
        },
        workspace
      );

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
      recipientLinkedIn: recipientLinkedIn.trim() || undefined,
      companyName:
        companyName.trim() || guessCompanyNameFromDomain(companyUrl) || '',
      companyUrl: companyUrl.trim(),
      companyDomain: domain,
      companyBlurb: companyBlurb.trim(),
      goal,
      length,
      subject: subject.trim(),
      body,
      extraContext: extraContext.trim() || undefined,
      contextTrigger: contextTrigger || undefined,
      templateId: selectedTemplate?.id || '',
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
    setRecipientLinkedIn('');
    setRecipientName('');
    setRecipientRole('');
    setRecipientEmail('');
    setCompanyUrl('');
    setCompanyName('');
    setCompanyBlurb('');
    setSubject('');
    setBody('');
    setExtraContext('');
    setContextTrigger(null);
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

            <div>
              <label htmlFor="recipient-linkedin" className={labelClass}>
                LinkedIn URL (optional)
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="recipient-linkedin"
                  type="text"
                  value={recipientLinkedIn}
                  onChange={(e) => setRecipientLinkedIn(e.target.value)}
                  placeholder="https://linkedin.com/in/alex-rivera"
                  className={inputClass}
                />
                <button
                  type="button"
                  onClick={handleLinkedInLookup}
                  disabled={isLookingUpLinkedIn}
                  className="flex-shrink-0 inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-neutral-900 bg-white hover:bg-subtle border border-line rounded-md transition-colors disabled:opacity-50"
                >
                  {isLookingUpLinkedIn ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Linkedin className="w-3.5 h-3.5" />
                  )}
                  <span>Lookup</span>
                </button>
              </div>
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

          {/* Additional context (Why now) */}
          <div className="p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-neutral-900 tracking-tight">
                Additional context
              </span>
              <div className="flex items-center gap-1.5">
                {(extraContext.trim() || contextTrigger) && (
                  <button
                    type="button"
                    onClick={() => {
                      setExtraContext('');
                      setContextTrigger(null);
                    }}
                    className="text-[11px] font-mono text-neutral-400 hover:text-neutral-900 px-1.5 py-0.5 transition-colors"
                  >
                    Clear
                  </button>
                )}
                <button
                  type="button"
                  onClick={voice.toggle}
                  disabled={!voice.isSupported}
                  title={
                    voice.isSupported
                      ? voice.isListening
                        ? 'Stop recording'
                        : 'Speak your hook or why you are reaching out'
                      : 'Voice input is not supported in this browser'
                  }
                  className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-md border transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                    voice.isListening
                      ? 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100'
                      : 'bg-white text-neutral-700 border-line hover:bg-subtle hover:text-neutral-900'
                  }`}
                >
                  {voice.isListening ? (
                    <>
                      <span className="w-1.5 h-1.5 rounded-full bg-red-600 animate-pulse" />
                      <Square className="w-2.5 h-2.5 fill-current" />
                      <span>Stop</span>
                    </>
                  ) : (
                    <>
                      <Mic className="w-3 h-3" />
                      <span>Speak</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {CONTEXT_TRIGGERS.map((chip) => {
                const active = contextTrigger === chip.id;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => handleSelectTrigger(chip.id)}
                    className={`px-2 py-1 text-[11px] rounded-md border transition-colors ${
                      active
                        ? 'bg-neutral-900 text-white border-neutral-900 font-medium'
                        : 'bg-white text-neutral-600 border-line hover:text-neutral-900 hover:bg-subtle'
                    }`}
                  >
                    {chip.label}
                  </button>
                );
              })}
            </div>

            <div>
              <textarea
                ref={extraContextRef}
                id="extra-context"
                rows={3}
                value={extraContext}
                onChange={(e) => setExtraContext(e.target.value)}
                placeholder="e.g. Saw your LinkedIn post, noticed summer hiring, or spotted an open role on your team."
                className={`${inputClass} resize-none`}
              />
              {voice.isListening && voice.interimTranscript && (
                <p className="mt-1 text-[11px] font-mono text-neutral-500 italic truncate">
                  {voice.interimTranscript}
                </p>
              )}
              {voice.error && (
                <p className="mt-1 text-[11px] font-mono text-red-600">
                  {voice.error}
                </p>
              )}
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

            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label htmlFor="compose-template" className="text-[11px] font-medium text-neutral-600">
                  Template
                </label>
                <div className="flex items-center gap-2">
                  {selectedTemplateCounts && (
                    <span className="text-[10px] font-mono text-neutral-500">
                      {selectedTemplateCounts.fixedCount} fixed · {selectedTemplateCounts.aiCount} AI
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={onOpenTemplates}
                    className="text-[11px] font-mono text-neutral-600 hover:text-neutral-900 underline"
                  >
                    Edit
                  </button>
                </div>
              </div>
              <select
                id="compose-template"
                value={selectedTemplateId}
                onChange={(e) => onSelectTemplateId(e.target.value)}
                className={inputClass}
              >
                <option value="">Standard (no template)</option>
                {templates.map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>
                    {tpl.name} ({tpl.source === 'preset' ? 'Preset' : tpl.source === 'custom' ? 'Custom' : 'Built-in'})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Resume Dropzone */}
          <div className="p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-neutral-900 tracking-tight">
                Resume
              </span>
              <input
                ref={resumeInputRef}
                type="file"
                accept=".pdf,.txt,.md,.doc,.docx"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  void handleResumeFile(file);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => resumeInputRef.current?.click()}
                className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium text-neutral-700 bg-white hover:bg-subtle border border-line rounded-md transition-colors"
              >
                <Upload className="w-3 h-3" />
                <span>{customResume ? 'Replace' : 'Upload'}</span>
              </button>
            </div>

            {customResume ? (
              <div className="p-2.5 bg-subtle border border-line rounded-md space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText className="w-4 h-4 text-neutral-700 flex-shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-neutral-900 truncate">
                        {customResume.fileName}
                      </div>
                      {customResume.fileSize ? (
                        <div className="text-[10px] font-mono text-neutral-500">
                          {formatFileSize(customResume.fileSize)}
                        </div>
                      ) : null}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-neutral-900 text-white">
                      Custom
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setCustomResume(null);
                        setShowResumeText(false);
                      }}
                      className="p-0.5 text-neutral-400 hover:text-neutral-900 transition-colors"
                      title="Remove custom resume"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {showResumeText || !customResume.content ? (
                  <div className="space-y-1">
                    <label
                      htmlFor="custom-resume-text"
                      className="block text-[10px] font-mono text-neutral-500"
                    >
                      Optional: paste resume highlights for AI tailoring
                    </label>
                    <textarea
                      id="custom-resume-text"
                      rows={3}
                      value={customResume.content}
                      onChange={(e) =>
                        setCustomResume((prev) =>
                          prev ? { ...prev, content: e.target.value } : prev
                        )
                      }
                      placeholder="Paste key bullets or skills from this PDF..."
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-line rounded-md focus:outline-none focus:border-neutral-900 resize-none"
                    />
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowResumeText(true)}
                    className="text-[10px] font-mono text-neutral-500 hover:text-neutral-900 underline"
                  >
                    Edit extracted text
                  </button>
                )}
              </div>
            ) : (
              <>
                {presetResume && (
                  <div className="px-2.5 py-2 bg-white border border-line rounded-md flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <input
                        type="checkbox"
                        checked={usePresetResume}
                        onChange={() => setUsePresetResume((prev) => !prev)}
                        className="w-3.5 h-3.5 rounded border-line accent-neutral-900 flex-shrink-0 cursor-pointer"
                      />
                      <span className="text-xs font-medium text-neutral-900 truncate">
                        {presetResume.fileName}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      {presetResume.pdfUrl && (
                        <a
                          href={presetResume.pdfUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-neutral-400 hover:text-neutral-900"
                          title="Open preloaded PDF"
                        >
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded border border-line bg-subtle text-neutral-600">
                        Preloaded
                      </span>
                    </div>
                  </div>
                )}

                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => resumeInputRef.current?.click()}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      resumeInputRef.current?.click();
                    }
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDraggingResume(true);
                  }}
                  onDragLeave={() => setIsDraggingResume(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDraggingResume(false);
                    const file = e.dataTransfer.files?.[0];
                    void handleResumeFile(file);
                  }}
                  className={`px-3 py-4 rounded-md border border-dashed text-center cursor-pointer transition-colors ${
                    isDraggingResume
                      ? 'border-neutral-900 bg-neutral-100'
                      : 'border-line bg-subtle/50 hover:bg-subtle hover:border-neutral-400'
                  }`}
                >
                  <Upload className="w-4 h-4 text-neutral-400 mx-auto mb-1" />
                  <div className="text-xs font-medium text-neutral-700">
                    {presetResume
                      ? 'Drop custom resume to override'
                      : 'Drop resume (PDF, TXT, MD) or click to upload'}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Preloaded Context (/lakshman workspace only) */}
          {workspace === 'lakshman' && (
            <div className="p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-neutral-900 tracking-tight">
                    Preloaded context
                  </span>
                  <span className="text-[10px] font-mono font-medium px-1.5 py-0.5 rounded-full bg-neutral-100 border border-line text-neutral-700">
                    {contextDocs.filter((d) => d.enabled).length}/{contextDocs.length} active
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setAddingContext((prev) => !prev)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium text-neutral-700 bg-white hover:bg-subtle border border-line rounded-md transition-colors"
                >
                  <Plus className="w-3 h-3" />
                  <span>Add</span>
                </button>
              </div>

              {addingContext && (
                <div className="p-2.5 bg-subtle border border-line rounded-md space-y-2">
                  <input
                    type="text"
                    value={newDocTitle}
                    onChange={(e) => setNewDocTitle(e.target.value)}
                    placeholder="Note title (e.g. Resume highlight)"
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-line rounded-md focus:outline-none focus:border-neutral-900"
                  />
                  <textarea
                    rows={3}
                    value={newDocContent}
                    onChange={(e) => setNewDocContent(e.target.value)}
                    placeholder="Short background note saved in this browser..."
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-line rounded-md focus:outline-none focus:border-neutral-900 resize-none"
                  />
                  <div className="flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setAddingContext(false);
                        setNewDocTitle('');
                        setNewDocContent('');
                      }}
                      className="px-2 py-1 text-[11px] font-medium text-neutral-600 hover:text-neutral-900"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!newDocTitle.trim() || !newDocContent.trim()) return;
                        onAddLocalContextDoc(newDocTitle.trim(), newDocContent.trim());
                        setAddingContext(false);
                        setNewDocTitle('');
                        setNewDocContent('');
                      }}
                      disabled={!newDocTitle.trim() || !newDocContent.trim()}
                      className="px-2.5 py-1 text-[11px] font-semibold text-white bg-neutral-900 hover:bg-neutral-800 rounded-md disabled:opacity-40"
                    >
                      Save note
                    </button>
                  </div>
                </div>
              )}

              {contextDocs.length === 0 ? (
                <div className="text-[11px] font-mono text-neutral-400">
                  No preset docs loaded.
                </div>
              ) : (
                <div className="border border-line rounded-md divide-y divide-line">
                  {contextDocs.map((doc) => {
                    const expanded = Boolean(expandedDocIds[doc.id]);
                    return (
                      <div key={doc.id} className="bg-white">
                        <div className="px-2.5 py-2 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <input
                              type="checkbox"
                              checked={doc.enabled}
                              onChange={() => onToggleContextDoc(doc.id)}
                              className="w-3.5 h-3.5 rounded border-line accent-neutral-900 flex-shrink-0 cursor-pointer"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedDocIds((prev) => ({
                                  ...prev,
                                  [doc.id]: !prev[doc.id],
                                }))
                              }
                              className="flex items-center gap-1 min-w-0 text-left"
                            >
                              {expanded ? (
                                <ChevronDown className="w-3 h-3 text-neutral-400 flex-shrink-0" />
                              ) : (
                                <ChevronRight className="w-3 h-3 text-neutral-400 flex-shrink-0" />
                              )}
                              <span className="text-xs font-medium text-neutral-900 truncate">
                                {doc.title}
                              </span>
                            </button>
                          </div>
                          <div className="flex items-center gap-1.5 flex-shrink-0">
                            <span
                              className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${
                                doc.source === 'preset'
                                  ? 'bg-subtle text-neutral-600 border-line'
                                  : 'bg-white text-neutral-500 border-line'
                              }`}
                            >
                              {doc.source === 'preset' ? 'Preset' : 'Local'}
                            </span>
                            {doc.source === 'local' && (
                              <button
                                type="button"
                                onClick={() => onDeleteLocalContextDoc(doc.id)}
                                className="p-0.5 text-neutral-400 hover:text-red-600 transition-colors"
                                title="Delete local note"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </div>
                        {expanded && (
                          <div className="px-3 pb-2.5 pt-1 border-t border-line/60 bg-subtle/50 text-[11px] font-mono text-neutral-600 whitespace-pre-wrap leading-relaxed max-h-36 overflow-y-auto">
                            {doc.content || '(empty)'}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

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
              {customResume && (
                <span className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-mono text-neutral-700 bg-white border border-line rounded-md">
                  <Paperclip className="w-3 h-3 text-neutral-500" />
                  <span className="truncate max-w-[140px]">Attach: {customResume.fileName}</span>
                </span>
              )}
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
