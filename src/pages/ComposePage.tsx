import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ContextDoc,
  ContextTrigger,
  EmailCandidate,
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
  parseNameFromLinkedInUrl,
} from '../services/api';
import {
  countWords,
  extractDomain,
  guessCompanyNameFromDomain,
} from '../services/emailPatterns';
import { countTemplateSegments } from '../services/templateEngine';
import { useVoiceInput } from '../hooks/useVoiceInput';
import {
  Search,
  Sparkles,
  Copy,
  Check,
  ExternalLink,
  Mail,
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
  Pencil,
  Eye,
} from 'lucide-react';

interface ComposePageProps {
  workspace: WorkspaceId;
  profile: SenderProfile;
  presetResume: ResumeAttachment | null;
  contextDocs: ContextDoc[];
  templates: EmailTemplate[];
  selectedTemplateId: string;
  onSelectTemplateId: (id: string) => void;
  onEditTemplate: (template: EmailTemplate | null) => void;
  onOpenStorage: () => void;
  onToggleContextDoc: (id: string) => void;
  onAddLocalContextDoc: (title: string, content: string) => void;
  onDeleteLocalContextDoc: (id: string) => void;
  onNotify: (message: string) => void;
}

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
  {
    id: 'hiring',
    label: 'Team hiring',
    starter: 'Noticed your team has already been hiring for summer ',
  },
  {
    id: 'open-role',
    label: 'Open role',
    starter: 'Saw the open position on your team for ',
  },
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
  onEditTemplate,
  onOpenStorage,
  onToggleContextDoc,
  onAddLocalContextDoc,
  onDeleteLocalContextDoc,
  onNotify,
}) => {
  // Step 01: Person
  const [recipientLinkedIn, setRecipientLinkedIn] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [recipientRole, setRecipientRole] = useState('');
  const [recipientRoleDescription, setRecipientRoleDescription] = useState('');
  const [recipientEmail, setRecipientEmail] = useState('');
  const [showOptionalPerson, setShowOptionalPerson] = useState(false);
  const [isLookingUpLinkedIn, setIsLookingUpLinkedIn] = useState(false);
  const [candidates, setCandidates] = useState<EmailCandidate[]>([]);
  const [mxStatus, setMxStatus] = useState<boolean | null>(null);
  const [showCandidates, setShowCandidates] = useState(false);
  const [isFinding, setIsFinding] = useState(false);

  // Step 02: Company
  const [companyUrl, setCompanyUrl] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [companyBlurb, setCompanyBlurb] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [scanStatus, setScanStatus] = useState<'idle' | 'api' | 'local'>('idle');
  const lastScannedDomainRef = useRef('');

  // Step 03: Additional context
  const [extraContext, setExtraContext] = useState('');
  const [contextTrigger, setContextTrigger] = useState<ContextTrigger>(null);
  const extraContextRef = useRef<HTMLTextAreaElement>(null);

  // Step 04: Template & length
  const [length, setLength] = useState<EmailLength>('ultra-short');

  // Step 05: Resume & preloaded context
  const resumeInputRef = useRef<HTMLInputElement>(null);
  const [customResume, setCustomResume] = useState<ResumeAttachment | null>(null);
  const [usePresetResume, setUsePresetResume] = useState(true);
  const [isDraggingResume, setIsDraggingResume] = useState(false);
  const [showResumeText, setShowResumeText] = useState(false);

  const [showPreloaded, setShowPreloaded] = useState(workspace !== 'default');
  const [expandedDocIds, setExpandedDocIds] = useState<Record<string, boolean>>({});
  const [addingContext, setAddingContext] = useState(false);
  const [newDocTitle, setNewDocTitle] = useState('');
  const [newDocContent, setNewDocContent] = useState('');
  const [viewingResume, setViewingResume] = useState<ResumeAttachment | null>(null);
  const [showContextModal, setShowContextModal] = useState(false);

  // Draft output
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [mode, setMode] = useState<GenerationMode>('template');
  const [isGenerating, setIsGenerating] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleVoiceChunk = useCallback((chunk: string) => {
    setExtraContext((prev) => {
      const base = prev.trimEnd();
      return base ? `${base} ${chunk}` : chunk;
    });
  }, []);

  const voice = useVoiceInput({ onTranscript: handleVoiceChunk });

  const domain = extractDomain(companyUrl);
  const wordCount = countWords(body);
  const isWordCountTight = wordCount === 0 || wordCount <= 95;

  const activeResume: ResumeAttachment | null =
    customResume ?? (usePresetResume ? presetResume : null);

  const selectedTemplate =
    templates.find((t) => t.id === selectedTemplateId) || null;
  const selectedTemplateCounts = selectedTemplate
    ? countTemplateSegments(selectedTemplate.content)
    : null;

  // Step completion indicators
  const step1Done = Boolean(recipientLinkedIn.trim() || recipientName.trim());
  const step2Done = Boolean(
    companyName.trim() || (companyUrl.trim() && companyBlurb.trim())
  );
  const step3Done = Boolean(extraContext.trim());
  const step4Done = Boolean(selectedTemplateId);
  const step5Done = Boolean(activeResume);

  // Auto-extract name from LinkedIn URL when typing/pasting
  useEffect(() => {
    if (!recipientLinkedIn.trim()) return;
    const parsed = parseNameFromLinkedInUrl(recipientLinkedIn);
    if (parsed && !recipientName.trim()) {
      setRecipientName(parsed);
    }
  }, [recipientLinkedIn]);

  // Auto-scan Company URL after 700ms debounce when domain changes
  const runCompanyScan = useCallback(
    async (rawUrl: string, silent = true) => {
      const targetDomain = extractDomain(rawUrl);
      if (!targetDomain || !targetDomain.includes('.')) return;
      if (silent && targetDomain === lastScannedDomainRef.current) return;

      lastScannedDomainRef.current = targetDomain;
      setIsScanning(true);
      try {
        const info = await fetchCompanyBlurb(rawUrl, workspace);
        setCompanyName(info.companyName);
        setCompanyBlurb(info.blurb);
        setScanStatus(info.source);
        if (!silent) {
          onNotify(
            info.source === 'api'
              ? info.summarizedByAi
                ? 'Company summarized via AI.'
                : 'Company info scanned.'
              : 'Filled company name from domain.'
          );
        }
      } catch (err) {
        if (!silent) {
          onNotify(
            err instanceof Error ? err.message : 'Failed to scan company URL.'
          );
        }
      } finally {
        setIsScanning(false);
      }
    },
    [workspace, onNotify]
  );

  useEffect(() => {
    const trimmed = companyUrl.trim();
    const targetDomain = extractDomain(trimmed);
    if (!targetDomain || !targetDomain.includes('.') || targetDomain === lastScannedDomainRef.current) {
      return;
    }
    const timer = window.setTimeout(() => {
      void runCompanyScan(trimmed, true);
    }, 700);
    return () => window.clearTimeout(timer);
  }, [companyUrl, runCompanyScan]);

  const handleLinkedInLookup = async () => {
    if (!recipientLinkedIn.trim()) {
      onNotify('Paste a LinkedIn profile URL first.');
      return;
    }
    setIsLookingUpLinkedIn(true);
    try {
      const info = await lookupLinkedInProfile(recipientLinkedIn);
      if (info.fullName) setRecipientName(info.fullName);
      if (info.role) setRecipientRole(info.role);
      if (info.roleDescription) setRecipientRoleDescription(info.roleDescription);
      if (info.companyName) setCompanyName(info.companyName);
      if (info.companyBlurb) {
        setCompanyBlurb(info.companyBlurb);
        setScanStatus('api');
        if (info.companyUrl) {
          const scrapedDomain = extractDomain(info.companyUrl);
          if (scrapedDomain) {
            lastScannedDomainRef.current = scrapedDomain;
          }
        }
      }
      if (info.companyUrl) {
        setCompanyUrl(info.companyUrl);
      }
      if (info.email) setRecipientEmail(info.email);
      if (info.enriched || info.role || info.roleDescription) {
        setShowOptionalPerson(true);
      }

      if (info.notice) {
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

  const handleResumeFile = async (file: File | null | undefined) => {
    if (!file) return;
    const isTextReadable =
      /\.(txt|md)$/i.test(file.name) || file.type.startsWith('text/');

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
    onNotify(
      `Attached ${file.name} — optionally paste key text for AI tailoring.`
    );
  };

  const handleGenerate = async () => {
    setIsGenerating(true);
    try {
      const resolvedCompany =
        companyName.trim() || guessCompanyNameFromDomain(companyUrl) || '';
      if (resolvedCompany && !companyName.trim()) {
        setCompanyName(resolvedCompany);
      }

      const inferredGoal =
        contextTrigger === 'open-role' || contextTrigger === 'hiring'
          ? 'role'
          : 'chat';

      const activePreloaded =
        workspace !== 'default'
          ? contextDocs
              .filter((doc) => doc.enabled && doc.content.trim())
              .map((doc) => `### ${doc.title}\n${doc.content.trim()}`)
              .join('\n\n')
          : '';

      const customLinksMap: Record<string, string> = {};
      for (const item of profile.customLinks || []) {
        if (item.key.trim()) {
          customLinksMap[item.key.trim()] = item.url.trim();
        }
      }

      const resolvedResumeLink = customResume
        ? profile.resumeUrl.trim() || customResume.fileName
        : usePresetResume && presetResume
        ? presetResume.pdfUrl ||
          profile.resumeUrl.trim() ||
          `${window.location.origin}${import.meta.env.BASE_URL}presets/${workspace}/resume.md`
        : profile.resumeUrl.trim();

      const result = await generateColdEmail(
        {
          recipientName,
          recipientRole,
          recipientRoleDescription: recipientRoleDescription.trim() || undefined,
          recipientEmail,
          companyName: resolvedCompany,
          companyUrl,
          companyBlurb,
          senderName: profile.name,
          senderIntro: profile.intro,
          senderLink: profile.websiteUrl || profile.link,
          resumeLink: resolvedResumeLink || undefined,
          githubUrl: profile.githubUrl || undefined,
          websiteUrl: profile.websiteUrl || profile.link || undefined,
          linkedinUrl: profile.linkedinUrl || undefined,
          customLinks:
            Object.keys(customLinksMap).length > 0 ? customLinksMap : undefined,
          extraContext: extraContext.trim() || undefined,
          contextTrigger: contextTrigger || undefined,
          preloadedContext: activePreloaded || undefined,
          resumeContext: activeResume?.content.trim() || undefined,
          template: selectedTemplate,
          goal: inferredGoal,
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

  const handleReset = () => {
    setRecipientLinkedIn('');
    setRecipientName('');
    setRecipientRole('');
    setRecipientRoleDescription('');
    setRecipientEmail('');
    setCompanyUrl('');
    setCompanyName('');
    setCompanyBlurb('');
    setScanStatus('idle');
    lastScannedDomainRef.current = '';
    setExtraContext('');
    setContextTrigger(null);
    setCandidates([]);
    setShowCandidates(false);
    setMxStatus(null);
    setCustomResume(null);
    setShowResumeText(false);
    setSubject('');
    setBody('');
  };

  const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(
    recipientEmail.trim()
  )}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  const mailtoUrl = `mailto:${encodeURIComponent(
    recipientEmail.trim()
  )}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  const inputClass =
    'w-full px-3 py-2 text-xs sm:text-sm bg-subtle border border-line rounded-md text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:bg-white focus:border-neutral-900 transition-colors';

  const labelClass = 'block text-[11px] font-medium text-neutral-600 mb-1';

  const stepBadge = (num: string, done: boolean) => (
    <span
      className={`inline-flex items-center justify-center w-5 h-5 rounded-md font-mono text-[10px] font-semibold flex-shrink-0 transition-colors ${
        done
          ? 'bg-neutral-900 text-white'
          : 'bg-subtle text-neutral-500 border border-line'
      }`}
    >
      {done ? <Check className="w-3 h-3 stroke-[2.5]" /> : num}
    </span>
  );

  const hasAnyInput = Boolean(
    recipientLinkedIn || recipientName || companyUrl || extraContext || body
  );

  return (
    <div className="space-y-5 animate-fadeIn">
      <div className="flex items-center justify-between gap-4 pb-3 border-b border-line">
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-neutral-900">
          Cold Email Builder
        </h1>
        {hasAnyInput && (
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-neutral-600 hover:text-neutral-900 bg-white border border-line rounded-md hover:bg-subtle transition-colors"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column: 5-Step Guided Flow */}
        <section className="lg:col-span-5 bg-white rounded-md border border-line divide-y divide-line">
          {/* Step 01: Person (LinkedIn) */}
          <div className="p-4 space-y-3">
            <div className="flex items-center gap-2">
              {stepBadge('01', step1Done)}
              <span className="text-xs font-semibold text-neutral-900 tracking-tight">
                Person
              </span>
            </div>

            <div className="flex items-center gap-2">
              <input
                id="recipient-linkedin"
                type="text"
                value={recipientLinkedIn}
                onChange={(e) => setRecipientLinkedIn(e.target.value)}
                onBlur={() => {
                  const parsed = parseNameFromLinkedInUrl(recipientLinkedIn);
                  if (parsed && !recipientName.trim()) {
                    setRecipientName(parsed);
                  }
                }}
                placeholder="Paste LinkedIn URL (linkedin.com/in/...)"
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

            <div className="flex items-center gap-2">
              <input
                id="recipient-email"
                type="email"
                value={recipientEmail}
                onChange={(e) => setRecipientEmail(e.target.value)}
                placeholder="Email address (optional)"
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
              <div className="p-2.5 bg-subtle/60 border border-line rounded-md space-y-1.5">
                <div className="flex items-center justify-between text-[10px] font-mono text-neutral-500">
                  <span>{domain}</span>
                  {mxStatus !== null && (
                    <span
                      className={`px-1.5 py-0.5 rounded-full font-medium ${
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
                        className={`px-2 py-1 text-[10px] font-mono rounded-md border transition-colors ${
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

            {/* Optional name & role toggle */}
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setShowOptionalPerson((prev) => !prev)}
                className="inline-flex items-center gap-1 text-[11px] font-mono text-neutral-500 hover:text-neutral-900 transition-colors"
              >
                {showOptionalPerson ? (
                  <ChevronDown className="w-3 h-3" />
                ) : (
                  <ChevronRight className="w-3 h-3" />
                )}
                <span>Name &amp; role (optional)</span>
                {(recipientName.trim() || recipientRole.trim()) &&
                  !showOptionalPerson && (
                    <span className="ml-1 text-[10px] px-1.5 py-0.5 rounded bg-subtle border border-line text-neutral-700 truncate max-w-[160px]">
                      {[recipientName.trim(), recipientRole.trim()]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  )}
              </button>

              {showOptionalPerson && (
                <div className="p-3 bg-subtle/60 border border-line rounded-md space-y-2.5">
                  <div>
                    <label htmlFor="recipient-name" className={labelClass}>
                      Full name (optional — auto-filled from LinkedIn)
                    </label>
                    <input
                      id="recipient-name"
                      type="text"
                      value={recipientName}
                      onChange={(e) => setRecipientName(e.target.value)}
                      placeholder="Alex Rivera"
                      className={`${inputClass} bg-white`}
                    />
                  </div>

                  <div>
                    <label htmlFor="recipient-role" className={labelClass}>
                      Role (optional — auto-filled when available)
                    </label>
                    <input
                      id="recipient-role"
                      type="text"
                      value={recipientRole}
                      onChange={(e) => setRecipientRole(e.target.value)}
                      placeholder="Head of Engineering"
                      className={`${inputClass} bg-white`}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="recipient-role-description"
                      className={labelClass}
                    >
                      Most recent role description (optional — auto-filled from
                      LinkedIn)
                    </label>
                    <textarea
                      id="recipient-role-description"
                      rows={3}
                      value={recipientRoleDescription}
                      onChange={(e) =>
                        setRecipientRoleDescription(e.target.value)
                      }
                      placeholder="Summary of their most recent role & responsibilities..."
                      className={`${inputClass} bg-white resize-y`}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Step 02: Company (Auto-scans) */}
          <div className="p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {stepBadge('02', step2Done)}
                <span className="text-xs font-semibold text-neutral-900 tracking-tight">
                  Company
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                {isScanning ? (
                  <span className="inline-flex items-center gap-1 text-[10px] font-mono text-neutral-500">
                    <Loader2 className="w-3 h-3 animate-spin" />
                    Scanning...
                  </span>
                ) : scanStatus !== 'idle' ? (
                  <span className="text-[10px] font-mono text-neutral-500">
                    {scanStatus === 'api' ? 'Auto-scanned' : 'From domain'}
                  </span>
                ) : null}
                {companyUrl.trim() && (
                  <button
                    type="button"
                    onClick={() => void runCompanyScan(companyUrl, false)}
                    disabled={isScanning}
                    className="p-1 text-neutral-400 hover:text-neutral-900 rounded hover:bg-subtle transition-colors"
                    title="Re-scan company URL"
                  >
                    <RefreshCw
                      className={`w-3 h-3 ${isScanning ? 'animate-spin' : ''}`}
                    />
                  </button>
                )}
              </div>
            </div>

            <input
              id="company-url"
              type="text"
              value={companyUrl}
              onChange={(e) => setCompanyUrl(e.target.value)}
              onBlur={() => {
                if (companyUrl.trim()) {
                  void runCompanyScan(companyUrl, true);
                }
              }}
              placeholder="Paste company URL (https://company.com)"
              className={inputClass}
            />

            {(companyName || companyBlurb) && (
              <div className="space-y-2">
                <input
                  type="text"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Company name"
                  className={`${inputClass} py-1.5 text-xs font-medium`}
                />
                <textarea
                  id="company-blurb"
                  rows={2}
                  value={companyBlurb}
                  onChange={(e) => setCompanyBlurb(e.target.value)}
                  placeholder="Brief 1-line summary (auto-filled when scanned)."
                  className={`${inputClass} py-1.5 text-xs resize-none`}
                />
              </div>
            )}
          </div>

          {/* Step 03: Additional context */}
          <div className="p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {stepBadge('03', step3Done)}
                <span className="text-xs font-semibold text-neutral-900 tracking-tight">
                  Additional context
                </span>
              </div>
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
                        : 'Speak your hook or context'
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
                rows={2}
                value={extraContext}
                onChange={(e) => setExtraContext(e.target.value)}
                placeholder="e.g. Saw your LinkedIn post, noticed summer hiring, or spotted an open role."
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

          {/* Step 04: Template & length */}
          <div className="p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {stepBadge('04', step4Done)}
                <span className="text-xs font-semibold text-neutral-900 tracking-tight">
                  Template &amp; length
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onEditTemplate(selectedTemplate)}
                  className="inline-flex items-center gap-1 text-[11px] font-mono text-neutral-600 hover:text-neutral-900 underline"
                >
                  <Pencil className="w-2.5 h-2.5" />
                  <span>{selectedTemplate ? 'Edit' : 'New'}</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenStorage}
                  className="text-[11px] font-mono text-neutral-500 hover:text-neutral-900 underline"
                >
                  {workspace !== 'default' ? `/${workspace}/storage` : '/storage'}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <select
                id="compose-template"
                value={selectedTemplateId}
                onChange={(e) => onSelectTemplateId(e.target.value)}
                className={inputClass}
              >
                <option value="">Standard (no template)</option>
                {templates.map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>
                    {tpl.name} (
                    {tpl.source === 'preset'
                      ? 'Preset'
                      : tpl.source === 'custom'
                      ? 'Custom'
                      : 'General'}
                    )
                  </option>
                ))}
              </select>
              {selectedTemplateCounts && (
                <div className="text-[10px] font-mono text-neutral-500">
                  {selectedTemplateCounts.fixedCount} fixed ·{' '}
                  {selectedTemplateCounts.aiCount} AI editable
                </div>
              )}
            </div>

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

          {/* Step 05: Resume (+ Preloaded context for /lakshman and /karthik) */}
          <div className="p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {stepBadge('05', step5Done)}
                <span className="text-xs font-semibold text-neutral-900 tracking-tight">
                  Resume
                </span>
              </div>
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
                    <button
                      type="button"
                      onClick={() => setViewingResume(customResume)}
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-mono text-neutral-600 hover:text-neutral-900 bg-white border border-line rounded transition-colors"
                      title="View resume content"
                    >
                      <Eye className="w-2.5 h-2.5" />
                      <span>View</span>
                    </button>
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
              <div
                role="button"
                tabIndex={0}
                onClick={() => {
                  if (!presetResume) resumeInputRef.current?.click();
                }}
                onKeyDown={(e) => {
                  if (!presetResume && (e.key === 'Enter' || e.key === ' ')) {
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
                className={`p-3 rounded-md border border-dashed transition-colors ${
                  isDraggingResume
                    ? 'border-neutral-900 bg-neutral-100'
                    : 'border-line bg-subtle/50 hover:bg-subtle hover:border-neutral-400'
                } ${presetResume ? 'space-y-2.5' : 'py-4 text-center cursor-pointer'}`}
              >
                {presetResume ? (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <input
                          type="checkbox"
                          checked={usePresetResume}
                          onChange={() => setUsePresetResume((prev) => !prev)}
                          className="w-3.5 h-3.5 rounded border-line accent-neutral-900 flex-shrink-0 cursor-pointer"
                        />
                        <FileText className="w-4 h-4 text-neutral-600 flex-shrink-0" />
                        <span className="text-xs font-medium text-neutral-900 truncate">
                          {presetResume.fileName}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setViewingResume(presetResume);
                          }}
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-mono text-neutral-700 hover:text-neutral-900 bg-white border border-line rounded transition-colors"
                          title="View preloaded resume"
                        >
                          <Eye className="w-2.5 h-2.5" />
                          <span>View</span>
                        </button>
                        {presetResume.pdfUrl && (
                          <a
                            href={presetResume.pdfUrl}
                            target="_blank"
                            rel="noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-mono text-neutral-700 hover:text-neutral-900 bg-white border border-line rounded transition-colors"
                            title="Open preloaded PDF"
                          >
                            <ExternalLink className="w-2.5 h-2.5" />
                            <span>PDF</span>
                          </a>
                        )}
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded border border-line bg-white text-neutral-600">
                          Preloaded
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        resumeInputRef.current?.click();
                      }}
                      className="w-full pt-2 border-t border-line/70 flex items-center justify-center gap-1.5 text-[11px] font-mono text-neutral-500 hover:text-neutral-900 transition-colors"
                    >
                      <Upload className="w-3 h-3" />
                      <span>Linked from /{workspace} · drop or click to replace</span>
                    </button>
                  </>
                ) : (
                  <>
                    <Upload className="w-4 h-4 text-neutral-400 mx-auto mb-1" />
                    <div className="text-xs font-medium text-neutral-700">
                      Drop resume (PDF, TXT, MD) or click to upload
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Compact collapsible Preloaded context (/lakshman & /karthik) */}
            {workspace !== 'default' && (
              <div className="pt-1 space-y-2">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setShowPreloaded((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 text-[11px] font-mono text-neutral-500 hover:text-neutral-900 transition-colors"
                  >
                    {showPreloaded ? (
                      <ChevronDown className="w-3 h-3" />
                    ) : (
                      <ChevronRight className="w-3 h-3" />
                    )}
                    <span>Preloaded context</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-neutral-100 border border-line text-neutral-700">
                      {contextDocs.filter((d) => d.enabled).length}/
                      {contextDocs.length}
                    </span>
                  </button>
                  {showPreloaded && (
                    <button
                      type="button"
                      onClick={() => setAddingContext((prev) => !prev)}
                      className="inline-flex items-center gap-1 text-[11px] font-mono text-neutral-600 hover:text-neutral-900"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Add note</span>
                    </button>
                  )}
                </div>

                {showPreloaded && (
                  <div className="space-y-2">
                    {addingContext && (
                      <div className="p-2.5 bg-subtle border border-line rounded-md space-y-2">
                        <input
                          type="text"
                          value={newDocTitle}
                          onChange={(e) => setNewDocTitle(e.target.value)}
                          placeholder="Note title"
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-line rounded-md focus:outline-none focus:border-neutral-900"
                        />
                        <textarea
                          rows={2}
                          value={newDocContent}
                          onChange={(e) => setNewDocContent(e.target.value)}
                          placeholder="Short background note..."
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-line rounded-md focus:outline-none focus:border-neutral-900 resize-none"
                        />
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setAddingContext(false);
                              setNewDocTitle('');
                              setNewDocContent('');
                            }}
                            className="px-2 py-1 text-[11px] text-neutral-600"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (!newDocTitle.trim() || !newDocContent.trim()) {
                                return;
                              }
                              onAddLocalContextDoc(
                                newDocTitle.trim(),
                                newDocContent.trim()
                              );
                              setAddingContext(false);
                              setNewDocTitle('');
                              setNewDocContent('');
                            }}
                            disabled={!newDocTitle.trim() || !newDocContent.trim()}
                            className="px-2.5 py-1 text-[11px] font-semibold text-white bg-neutral-900 rounded-md disabled:opacity-40"
                          >
                            Save
                          </button>
                        </div>
                      </div>
                    )}

                    {contextDocs.length > 0 && (
                      <div className="border border-line rounded-md divide-y divide-line">
                        {contextDocs.map((doc) => {
                          const expanded = Boolean(expandedDocIds[doc.id]);
                          return (
                            <div key={doc.id} className="bg-white">
                              <div className="px-2.5 py-1.5 flex items-center justify-between gap-2">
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
                                    className="text-xs font-medium text-neutral-800 truncate text-left"
                                  >
                                    {doc.title}
                                  </button>
                                </div>
                                <div className="flex items-center gap-1 flex-shrink-0">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedDocIds((prev) => ({
                                        ...prev,
                                        [doc.id]: !prev[doc.id],
                                      }))
                                    }
                                    className="p-0.5 text-neutral-400 hover:text-neutral-900 transition-colors"
                                    title={expanded ? 'Hide context' : 'View context'}
                                  >
                                    <Eye className="w-3 h-3" />
                                  </button>
                                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded border border-line bg-subtle text-neutral-500">
                                    {doc.source === 'preset' ? 'Preset' : 'Local'}
                                  </span>
                                  {doc.source === 'local' && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onDeleteLocalContextDoc(doc.id)
                                      }
                                      className="p-0.5 text-neutral-400 hover:text-red-600"
                                      title="Delete note"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                    </button>
                                  )}
                                </div>
                              </div>
                              {expanded && (
                                <div className="px-3 pb-2 pt-1 border-t border-line/60 bg-subtle/50 text-[11px] font-mono text-neutral-600 whitespace-pre-wrap max-h-28 overflow-y-auto">
                                  {doc.content}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
            {/* View all active context sent to AI */}
            {(activeResume ||
              contextDocs.length > 0 ||
              companyBlurb.trim() ||
              extraContext.trim() ||
              profile.intro.trim()) && (
              <button
                type="button"
                onClick={() => setShowContextModal(true)}
                className="inline-flex items-center gap-1.5 text-[11px] font-mono text-neutral-600 hover:text-neutral-900 underline pt-1"
              >
                <Eye className="w-3 h-3" />
                <span>View all AI context</span>
              </button>
            )}
          </div>

          {/* Primary CTA */}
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

        {/* Right Column: Unboxed Draft Output */}
        <section className="lg:col-span-7 lg:sticky lg:top-20 lg:pl-4 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-line/60">
            <span className="text-[11px] font-mono font-semibold uppercase tracking-wide text-neutral-500">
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
              <span className="text-[11px] font-mono font-medium text-neutral-500 uppercase">
                {mode === 'ai' ? 'AI' : 'Template'}
              </span>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs pb-2 border-b border-line/60">
              <span className="font-mono text-neutral-400 w-12 flex-shrink-0">
                To
              </span>
              <span className="font-mono text-neutral-800 truncate">
                {recipientEmail.trim() || '—'}
              </span>
            </div>

            <div className="flex items-center gap-2 pb-2 border-b border-line/60">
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
                className="w-full text-sm font-medium text-neutral-900 placeholder:text-neutral-300 focus:outline-none bg-transparent border-0 p-0"
              />
            </div>

            <textarea
              id="draft-body"
              rows={14}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Walk through steps 01–05 on the left, then hit Generate email."
              className="w-full text-sm sm:text-[15px] leading-relaxed text-neutral-900 placeholder:text-neutral-400 focus:outline-none bg-transparent border-0 p-0 resize-y min-h-[280px]"
            />
          </div>

          {/* Clean Action Row */}
          <div className="pt-3 border-t border-line/60 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {customResume && (
                <span className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-mono text-neutral-700 bg-subtle border border-line rounded-md">
                  <Paperclip className="w-3 h-3 text-neutral-500" />
                  <span className="truncate max-w-[140px]">
                    Attach: {customResume.fileName}
                  </span>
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
        </section>
      </div>

      {/* Resume Preview Modal */}
      {viewingResume && (
        <div
          className="fixed inset-0 z-50 bg-neutral-900/40 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fadeIn"
          onClick={() => setViewingResume(null)}
        >
          <div
            className="w-full sm:max-w-xl max-h-[85vh] bg-white rounded-t-2xl sm:rounded-lg border border-line shadow-modal flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-line flex items-center justify-between gap-2 bg-subtle/60 flex-shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <FileText className="w-4 h-4 text-neutral-700 flex-shrink-0" />
                <span className="text-sm font-semibold text-neutral-900 truncate">
                  {viewingResume.fileName}
                </span>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded border border-line bg-white text-neutral-600 uppercase">
                  {viewingResume.source}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {viewingResume.pdfUrl && (
                  <a
                    href={viewingResume.pdfUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-mono text-neutral-700 bg-white border border-line rounded-md hover:bg-subtle"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span>Open PDF</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setViewingResume(null)}
                  className="p-1 text-neutral-500 hover:text-neutral-900 rounded-md hover:bg-neutral-100"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-4 overflow-y-auto flex-1 pb-safe">
              {viewingResume.content.trim() ? (
                <pre className="text-xs font-mono text-neutral-800 whitespace-pre-wrap leading-relaxed">
                  {viewingResume.content}
                </pre>
              ) : (
                <p className="text-xs font-mono text-neutral-500">
                  No text extracted from this file yet. Paste highlights in Step
                  05 so AI can tailor the email to your resume.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Full AI Context Viewer Modal */}
      {showContextModal && (
        <div
          className="fixed inset-0 z-50 bg-neutral-900/40 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fadeIn"
          onClick={() => setShowContextModal(false)}
        >
          <div
            className="w-full sm:max-w-2xl max-h-[88vh] bg-white rounded-t-2xl sm:rounded-lg border border-line shadow-modal flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-line flex items-center justify-between gap-2 bg-subtle/60 flex-shrink-0">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-neutral-900">
                  All AI Context
                </h2>
                {workspace !== 'default' && (
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white border border-line text-neutral-600">
                    @{workspace}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setShowContextModal(false)}
                className="p-1 text-neutral-500 hover:text-neutral-900 rounded-md hover:bg-neutral-100"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto divide-y divide-line pb-safe">
              {/* Target */}
              <div className="p-4 space-y-1.5">
                <div className="text-[10px] font-mono font-semibold uppercase tracking-wide text-neutral-500">
                  Target &amp; Company
                </div>
                <div className="text-xs text-neutral-800 space-y-1">
                  <div>
                    <span className="font-mono text-neutral-400">Person: </span>
                    {recipientName.trim() || '—'}
                    {recipientRole.trim() ? ` · ${recipientRole.trim()}` : ''}
                  </div>
                  <div>
                    <span className="font-mono text-neutral-400">Company: </span>
                    {companyName.trim() || companyUrl.trim() || '—'}
                  </div>
                  {companyBlurb.trim() && (
                    <div className="text-neutral-600">{companyBlurb.trim()}</div>
                  )}
                </div>
              </div>

              {/* Additional context */}
              {extraContext.trim() && (
                <div className="p-4 space-y-1.5">
                  <div className="text-[10px] font-mono font-semibold uppercase tracking-wide text-neutral-500">
                    Additional Context {contextTrigger ? `(${contextTrigger})` : ''}
                  </div>
                  <p className="text-xs text-neutral-800 whitespace-pre-wrap">
                    {extraContext.trim()}
                  </p>
                </div>
              )}

              {/* Sender Profile */}
              {(profile.name.trim() || profile.intro.trim()) && (
                <div className="p-4 space-y-1.5">
                  <div className="text-[10px] font-mono font-semibold uppercase tracking-wide text-neutral-500">
                    Profile &amp; Intro
                  </div>
                  <div className="text-xs text-neutral-800 space-y-1">
                    {profile.name.trim() && <div>{profile.name.trim()}</div>}
                    {profile.intro.trim() && (
                      <div className="text-neutral-600">{profile.intro.trim()}</div>
                    )}
                  </div>
                </div>
              )}

              {/* Links & Tags */}
              <div className="p-4 space-y-2">
                <div className="text-[10px] font-mono font-semibold uppercase tracking-wide text-neutral-500">
                  Links &amp; Tags
                  {workspace !== 'default'
                    ? ` (public/presets/${workspace}/links.json)`
                    : ''}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] font-mono">
                  {[
                    { key: 'github_url', url: profile.githubUrl },
                    { key: 'website_url', url: profile.websiteUrl || profile.link },
                    { key: 'linkedin_url', url: profile.linkedinUrl },
                    { key: 'resume_link', url: profile.resumeUrl || presetResume?.pdfUrl || '' },
                    ...(profile.customLinks || []),
                  ].map((item) => (
                    <div
                      key={item.key}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded border border-line bg-subtle"
                    >
                      <span className="text-neutral-900 font-semibold flex-shrink-0">
                        {`{{${item.key}}}`}
                      </span>
                      <span className="text-neutral-500 truncate">
                        {item.url || '—'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Active Resume */}
              <div className="p-4 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono font-semibold uppercase tracking-wide text-neutral-500">
                    Active Resume
                  </span>
                  {activeResume && (
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded border border-line bg-subtle text-neutral-600 uppercase">
                      {activeResume.source}
                    </span>
                  )}
                </div>
                {activeResume ? (
                  <pre className="text-xs font-mono text-neutral-800 whitespace-pre-wrap leading-relaxed bg-subtle border border-line rounded-md p-3 max-h-48 overflow-y-auto">
                    {activeResume.content.trim() ||
                      `Attached file: ${activeResume.fileName} (no extracted text yet)`}
                  </pre>
                ) : (
                  <p className="text-xs font-mono text-neutral-400">
                    No active resume.
                  </p>
                )}
              </div>

              {/* Context Docs */}
              {workspace !== 'default' && (
                <div className="p-4 space-y-2.5">
                  <div className="text-[10px] font-mono font-semibold uppercase tracking-wide text-neutral-500">
                    Context Documents (
                    {contextDocs.filter((d) => d.enabled).length}/
                    {contextDocs.length} active)
                  </div>
                  {contextDocs.length === 0 ? (
                    <p className="text-xs font-mono text-neutral-400">
                      No context documents loaded.
                    </p>
                  ) : (
                    contextDocs.map((doc) => (
                      <div
                        key={doc.id}
                        className={`rounded-md border border-line p-3 space-y-1 ${
                          doc.enabled ? 'bg-white' : 'bg-subtle/50 opacity-60'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-neutral-900">
                            {doc.title}
                          </span>
                          <span className="text-[10px] font-mono text-neutral-500">
                            {doc.enabled ? 'Active' : 'Off'} · {doc.source}
                          </span>
                        </div>
                        <pre className="text-[11px] font-mono text-neutral-700 whitespace-pre-wrap leading-relaxed max-h-40 overflow-y-auto">
                          {doc.content || '(empty)'}
                        </pre>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
