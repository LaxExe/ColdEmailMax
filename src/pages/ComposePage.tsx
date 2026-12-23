import React, { useRef, useState } from 'react';
import {
  ContextDoc,
  EmailTemplate,
  GeneratedEmailJson,
  ResumeAttachment,
  SenderProfile,
  WorkspaceId,
} from '../types';
import {
  generateColdEmail,
  parseNameFromLinkedInUrl,
} from '../services/api';
import {
  EXAMPLE_LEAD_JSON_STRING,
  LeadJsonPayload,
  parseLeadJson,
} from '../services/leadSchema';
import { guessCompanyNameFromDomain } from '../services/emailPatterns';
import { isDynamicGeneralColdEmail } from '../services/templateEngine';
import { FileText, Loader2, RotateCcw, Sparkles, X } from 'lucide-react';

interface ComposePageProps {
  workspace: WorkspaceId;
  userLoaded: boolean;
  profile: SenderProfile;
  presetResumes: ResumeAttachment[];
  contextDocs: ContextDoc[];
  templates: EmailTemplate[];
  selectedTemplateId: string;
  onSelectTemplateId: (id: string) => void;
  onEmailGenerated: (payload: GeneratedEmailJson) => void;
  onOpenStorage: () => void;
  onNotify: (message: string) => void;
}

function templateHasResumeTag(template: EmailTemplate | null): boolean {
  if (!template) return false;
  return /\{\{\s*(?:resume_link|resume)\s*\}\}/i.test(
    `${template.subject}\n${template.content}`
  );
}

function resolveUserDestinationEmail(
  workspace: WorkspaceId,
  profileEmail?: string
): string {
  if (profileEmail?.trim()) return profileEmail.trim();
  const normalized = workspace.trim().toLowerCase();
  if (normalized === 'lakshman') return 'lakshman.r.2008@gmail.com';
  if (normalized === 'karthik') return 'Karthik.rnag@gmail.com';
  return '';
}

export const ComposePage: React.FC<ComposePageProps> = ({
  workspace,
  userLoaded,
  profile,
  presetResumes,
  contextDocs,
  templates,
  selectedTemplateId,
  onSelectTemplateId,
  onEmailGenerated,
  onOpenStorage,
  onNotify,
}) => {
  const [rawJsonInput, setRawJsonInput] = useState('');
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [uploadedResume, setUploadedResume] = useState<ResumeAttachment | null>(
    null
  );
  const [isGenerating, setIsGenerating] = useState(false);
  const resumeInputRef = useRef<HTMLInputElement>(null);

  const selectedTemplate =
    templates.find((t) => t.id === selectedTemplateId) || null;
  const isDynamicTemplate = isDynamicGeneralColdEmail(selectedTemplate);
  const hasResumeTag = templateHasResumeTag(selectedTemplate);
  const showResumeUpload = hasResumeTag || isDynamicTemplate;

  const handleResumeUpload = async (file: File | null | undefined) => {
    if (!file) return;
    const isTextReadable =
      /\.(txt|md)$/i.test(file.name) || file.type.startsWith('text/');
    let content = '';
    if (isTextReadable) {
      try {
        content = (await file.text()).trim();
      } catch {
        onNotify('Could not read resume file.');
        return;
      }
    }
    setUploadedResume({
      fileName: file.name,
      fileSize: file.size,
      content,
      source: 'custom',
    });
    onNotify(`Using uploaded resume: ${file.name}`);
  };

  const handleGenerate = async () => {
    let lead: Partial<LeadJsonPayload> = {};
    if (rawJsonInput.trim()) {
      const res = parseLeadJson(rawJsonInput);
      if (!res.ok) {
        setJsonError(res.error);
        onNotify(res.error);
        return;
      }
      setJsonError(null);
      lead = res.data;
    }

    setApiError(null);
    setIsGenerating(true);
    try {
      const recipientName =
        lead.name?.trim() ||
        (lead.linkedin_url ? parseNameFromLinkedInUrl(lead.linkedin_url) : '') ||
        '';
      const companyUrl = lead.company_url?.trim() || '';
      const resolvedCompany =
        lead.company_name?.trim() ||
        guessCompanyNameFromDomain(companyUrl) ||
        '';

      const experienceDoc = contextDocs.find(
        (doc) => doc.id === 'experience' && doc.enabled && doc.content.trim()
      );
      const activePreloaded = contextDocs
        .filter(
          (doc) => doc.id !== 'experience' && doc.enabled && doc.content.trim()
        )
        .map((doc) => `### ${doc.title}\n${doc.content.trim()}`)
        .join('\n\n');

      const combinedResumeContext =
        hasResumeTag || (isDynamicTemplate && uploadedResume)
          ? uploadedResume
            ? uploadedResume.content.trim() ||
              `Uploaded resume: ${uploadedResume.fileName}`
            : presetResumes
                .filter((r) => r.content.trim())
                .map((r) => `### ${r.fileName}\n${r.content.trim()}`)
                .join('\n\n')
          : '';

      const primaryResume = presetResumes[0] || null;
      const resolvedResumeLink = hasResumeTag
        ? uploadedResume
          ? uploadedResume.fileName
          : primaryResume?.pdfUrl ||
            (primaryResume && workspace !== 'default'
              ? `${window.location.origin}${import.meta.env.BASE_URL}users/${workspace}/${primaryResume.filePath || 'resumes/general.md'}`
              : '')
        : '';

      const customLinksMap: Record<string, string> = {};
      for (const item of profile.customLinks || []) {
        if (item.key.trim()) {
          customLinksMap[item.key.trim()] = item.url.trim();
        }
      }

      const result = await generateColdEmail(
        {
          recipientName,
          recipientRole: lead.role?.trim() || '',
          recipientEmail: lead.email?.trim() || '',
          companyName: resolvedCompany,
          companyUrl,
          companyBlurb: lead.company_summary?.trim() || '',
          usefulCompanySummary: lead.useful_company_summary?.trim() || undefined,
          senderName: profile.name,
          senderIntro: profile.intro,
          senderLink: profile.websiteUrl || profile.link,
          resumeLink: resolvedResumeLink || undefined,
          githubUrl: profile.githubUrl || undefined,
          websiteUrl: profile.websiteUrl || profile.link || undefined,
          linkedinUrl: profile.linkedinUrl || undefined,
          customLinks:
            Object.keys(customLinksMap).length > 0 ? customLinksMap : undefined,
          extraContext: lead.additional_context?.trim() || undefined,
          preloadedContext: activePreloaded || undefined,
          experienceContext: experienceDoc?.content.trim() || undefined,
          resumeContext: combinedResumeContext || undefined,
          resumeAttached: Boolean(uploadedResume),
          template: selectedTemplate,
          goal: 'chat',
          length: 'ultra-short',
        },
        workspace
      );

      const email1 = lead.email?.trim() || '';
      const email2 = lead.secondary_email?.trim() || '';
      const emailPair = [email1, email2].filter(Boolean).join(' ');
      const baseSubject = result.subject.trim() || 'quick note';
      const formattedSubject = emailPair
        ? `${baseSubject} |--> ${emailPair}`
        : `${baseSubject} |-->`;

      onEmailGenerated({
        to: resolveUserDestinationEmail(workspace, profile.email),
        subject: formattedSubject,
        body: result.body,
      });

      if (result.notice) {
        onNotify(result.notice);
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Gemini API encountered an error. Please try again in 3 minutes.';
      setApiError(msg);
      onNotify(msg);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleReset = () => {
    setRawJsonInput('');
    setJsonError(null);
    setApiError(null);
    setUploadedResume(null);
  };

  return (
    <div className="max-w-2xl mx-auto animate-fadeIn">
      <section className="bg-white rounded-md border border-line divide-y divide-line">
        {/* Full JSON Input with faint full-JSON placeholder */}
        <div className="p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="lead-json-input"
              className="text-[11px] font-mono font-semibold uppercase tracking-wide text-neutral-500"
            >
              Lead JSON
            </label>
            {rawJsonInput.trim() && (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1 text-[11px] font-mono text-neutral-400 hover:text-neutral-900 transition-colors"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            )}
          </div>

          <textarea
            id="lead-json-input"
            rows={16}
            value={rawJsonInput}
            onChange={(e) => {
              setRawJsonInput(e.target.value);
              if (jsonError) setJsonError(null);
            }}
            placeholder={EXAMPLE_LEAD_JSON_STRING}
            spellCheck={false}
            className="w-full px-3 py-2.5 text-xs font-mono leading-relaxed bg-subtle/60 border border-line rounded-md text-neutral-900 placeholder:text-neutral-400/60 focus:outline-none focus:bg-white focus:border-neutral-900 transition-colors resize-y min-h-[300px]"
          />

          {jsonError && (
            <p className="text-[11px] font-mono text-red-600">{jsonError}</p>
          )}
        </div>

        {/* Bottom: Template Choice (+ Resume Upload only when template supports it) + Generate Email */}
        <div className="p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-mono font-semibold uppercase tracking-wide text-neutral-500">
              {showResumeUpload ? 'Template & Resume' : 'Template'}
            </span>
            <button
              type="button"
              onClick={onOpenStorage}
              className="text-[11px] font-mono text-neutral-500 hover:text-neutral-900 underline"
            >
              /storage
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {userLoaded &&
              templates.map((tpl) => {
                const active = selectedTemplateId === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => onSelectTemplateId(tpl.id)}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors ${
                      active
                        ? 'bg-neutral-900 text-white border-neutral-900'
                        : 'bg-white text-neutral-700 border-line hover:bg-subtle hover:text-neutral-900'
                    }`}
                  >
                    {tpl.name}
                  </button>
                );
              })}

            <button
              type="button"
              onClick={() => onSelectTemplateId('')}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors ${
                selectedTemplateId === ''
                  ? 'bg-neutral-900 text-white border-neutral-900'
                  : 'bg-white text-neutral-700 border-line hover:bg-subtle hover:text-neutral-900'
              }`}
            >
              Other
            </button>
          </div>

          {showResumeUpload && (
            <>
              <input
                ref={resumeInputRef}
                type="file"
                accept=".pdf,.txt,.md,.doc,.docx"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  void handleResumeUpload(file);
                  e.target.value = '';
                }}
              />

              {uploadedResume ? (
                <div className="px-2.5 py-1.5 rounded-md border border-neutral-900 bg-neutral-900 text-white flex items-center justify-between gap-2 min-w-0">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-mono truncate">
                    <FileText className="w-3.5 h-3.5 flex-shrink-0" />
                    <span className="truncate">{uploadedResume.fileName}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setUploadedResume(null)}
                    className="text-neutral-300 hover:text-white flex-shrink-0"
                    title="Revert to preloaded resume"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => resumeInputRef.current?.click()}
                  className="w-full px-3 py-1.5 rounded-md border border-dashed border-line bg-subtle/40 hover:bg-subtle hover:border-neutral-400 flex items-center justify-center gap-1.5 transition-colors"
                >
                  <FileText className="w-3.5 h-3.5 text-neutral-500 flex-shrink-0" />
                  <span className="text-[11px] font-mono text-neutral-600">
                    Upload resume (optional — defaults to preloaded)
                  </span>
                </button>
              )}
            </>
          )}

          {apiError && (
            <div
              role="alert"
              className="px-3 py-2 rounded-md border border-red-200 bg-red-50 text-xs font-mono text-red-700"
            >
              {apiError}
            </div>
          )}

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
    </div>
  );
};
