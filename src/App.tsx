import { useEffect, useMemo, useState } from 'react';
import {
  ApiHealth,
  ContextDoc,
  DraftStatus,
  EmailDraft,
  EmailTemplate,
  Page,
  ResumeAttachment,
  SenderProfile,
  WorkspaceId,
} from './types';
import { Navigation } from './components/Navigation';
import { ComposePage } from './pages/ComposePage';
import { TemplatesPage } from './pages/TemplatesPage';
import { HistoryPage } from './pages/HistoryPage';
import { GuidePage } from './pages/GuidePage';
import { SettingsPage } from './pages/SettingsPage';
import { storage } from './services/storage';
import { checkApiHealth } from './services/api';
import { detectWorkspace, loadLakshmanPreset } from './services/workspace';
import { BUILTIN_TEMPLATES } from './services/templateEngine';
import { CheckCircle2 } from 'lucide-react';

export function App() {
  const workspace: WorkspaceId = useMemo(() => detectWorkspace(), []);
  const [currentPage, setCurrentPage] = useState<Page>('compose');
  const [profile, setProfile] = useState<SenderProfile>(() =>
    storage.getProfile(workspace)
  );
  const [drafts, setDrafts] = useState<EmailDraft[]>(() =>
    storage.getDrafts(workspace)
  );
  const [presetDocs, setPresetDocs] = useState<ContextDoc[]>([]);
  const [presetResume, setPresetResume] = useState<ResumeAttachment | null>(null);
  const [presetTemplates, setPresetTemplates] = useState<EmailTemplate[]>([]);
  const [customTemplates, setCustomTemplates] = useState<EmailTemplate[]>(() =>
    storage.getCustomTemplates(workspace)
  );
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(
    'builtin-two-internships'
  );
  const [presetToggles, setPresetToggles] = useState<Record<string, boolean>>(
    () => storage.getPresetToggles(workspace)
  );
  const [localContextDocs, setLocalContextDocs] = useState<ContextDoc[]>(() =>
    storage.getLocalContextDocs(workspace)
  );
  const [activeDraft, setActiveDraft] = useState<EmailDraft | null>(null);
  const [apiHealth, setApiHealth] = useState<ApiHealth | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const showNotice = (message: string) => {
    setNotice(message);
    window.setTimeout(() => {
      setNotice((prev) => (prev === message ? null : prev));
    }, 3500);
  };

  useEffect(() => {
    const baseUrl = storage.getEffectiveApiBaseUrl(workspace);
    if (!baseUrl) return;
    checkApiHealth(baseUrl, workspace)
      .then((health) => setApiHealth(health))
      .catch(() => setApiHealth(null));
  }, [workspace]);

  useEffect(() => {
    if (workspace !== 'lakshman') return;
    let cancelled = false;
    loadLakshmanPreset().then((preset) => {
      if (cancelled) return;
      setPresetDocs(preset.documents);
      setPresetResume(preset.resume);
      setPresetTemplates(preset.templates);
      if (preset.templates[0]) {
        setSelectedTemplateId((prev) =>
          prev === 'builtin-two-internships' ? preset.templates[0].id : prev
        );
      }
      // Merge preset profile defaults only if the browser has no saved override
      if (!storage.hasSavedProfile(workspace) && preset.profile) {
        setProfile({
          name: preset.profile.name || '',
          intro: preset.profile.intro || '',
          link: preset.profile.link || '',
        });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [workspace]);

  const allTemplates: EmailTemplate[] = useMemo(
    () => [...presetTemplates, ...customTemplates, ...BUILTIN_TEMPLATES],
    [presetTemplates, customTemplates]
  );

  const contextDocs: ContextDoc[] = useMemo(() => {
    const mergedPresets = presetDocs.map((doc) => ({
      ...doc,
      enabled:
        presetToggles[doc.id] !== undefined ? presetToggles[doc.id] : doc.enabled,
    }));
    return [...mergedPresets, ...localContextDocs];
  }, [presetDocs, presetToggles, localContextDocs]);

  const handleToggleContextDoc = (id: string) => {
    const isPreset = presetDocs.some((doc) => doc.id === id);
    if (isPreset) {
      const target = contextDocs.find((doc) => doc.id === id);
      const next = {
        ...presetToggles,
        [id]: target ? !target.enabled : true,
      };
      setPresetToggles(next);
      storage.savePresetToggles(workspace, next);
      return;
    }
    const nextLocal = localContextDocs.map((doc) =>
      doc.id === id ? { ...doc, enabled: !doc.enabled } : doc
    );
    setLocalContextDocs(nextLocal);
    storage.saveLocalContextDocs(workspace, nextLocal);
  };

  const handleAddLocalContextDoc = (title: string, content: string) => {
    const next: ContextDoc[] = [
      ...localContextDocs,
      {
        id: `local-${Date.now()}`,
        title,
        content,
        source: 'local',
        enabled: true,
      },
    ];
    setLocalContextDocs(next);
    storage.saveLocalContextDocs(workspace, next);
    showNotice('Saved local context note.');
  };

  const handleDeleteLocalContextDoc = (id: string) => {
    const next = localContextDocs.filter((doc) => doc.id !== id);
    setLocalContextDocs(next);
    storage.saveLocalContextDocs(workspace, next);
  };

  const handleSaveTemplate = (template: EmailTemplate) => {
    const exists = customTemplates.some((t) => t.id === template.id);
    const next = exists
      ? customTemplates.map((t) => (t.id === template.id ? template : t))
      : [template, ...customTemplates];
    setCustomTemplates(next);
    storage.saveCustomTemplates(workspace, next);
    setSelectedTemplateId(template.id);
  };

  const handleDeleteTemplate = (id: string) => {
    const next = customTemplates.filter((t) => t.id !== id);
    setCustomTemplates(next);
    storage.saveCustomTemplates(workspace, next);
    if (selectedTemplateId === id) {
      setSelectedTemplateId(presetTemplates[0]?.id || 'builtin-two-internships');
    }
  };

  const handleUseTemplate = (id: string) => {
    setSelectedTemplateId(id);
    setCurrentPage('compose');
  };

  const handleSaveProfile = (next: SenderProfile) => {
    storage.saveProfile(next, workspace);
    setProfile(next);
  };

  const handleSaveDraft = (draft: EmailDraft) => {
    const updated = storage.upsertDraft(draft, workspace);
    setDrafts(updated);
    setActiveDraft(draft);
  };

  const handleOpenDraft = (draft: EmailDraft) => {
    setActiveDraft(draft);
    if (draft.templateId !== undefined) {
      setSelectedTemplateId(draft.templateId);
    }
    setCurrentPage('compose');
  };

  const handleUpdateStatus = (id: string, status: DraftStatus) => {
    const target = drafts.find((d) => d.id === id);
    if (!target) return;
    const updatedDraft: EmailDraft = {
      ...target,
      status,
      updatedAt: new Date().toISOString(),
    };
    setDrafts(storage.upsertDraft(updatedDraft, workspace));
  };

  const handleDeleteDraft = (id: string) => {
    setDrafts(storage.deleteDraft(id, workspace));
    if (activeDraft?.id === id) {
      setActiveDraft(null);
    }
  };

  const handleClearAll = () => {
    storage.clearAll(workspace);
    setProfile({ name: '', intro: '', link: '' });
    setDrafts([]);
    setLocalContextDocs([]);
    setCustomTemplates([]);
    setPresetToggles({});
    setSelectedTemplateId(presetTemplates[0]?.id || 'builtin-two-internships');
    setActiveDraft(null);
    setApiHealth(null);
  };

  return (
    <div className="min-h-screen bg-white flex flex-col text-neutral-900 selection:bg-neutral-900 selection:text-white">
      <Navigation
        currentPage={currentPage}
        onNavigate={setCurrentPage}
        draftsCount={drafts.length}
        apiHealth={apiHealth}
        workspace={workspace}
      />

      <main className="flex-1 max-w-5xl w-full mx-auto px-3.5 sm:px-6 py-5 sm:py-8 pb-28 sm:pb-8">
        {currentPage === 'compose' && (
          <ComposePage
            workspace={workspace}
            profile={profile}
            presetResume={presetResume}
            contextDocs={contextDocs}
            templates={allTemplates}
            selectedTemplateId={selectedTemplateId}
            onSelectTemplateId={setSelectedTemplateId}
            onOpenTemplates={() => setCurrentPage('templates')}
            activeDraft={activeDraft}
            onToggleContextDoc={handleToggleContextDoc}
            onAddLocalContextDoc={handleAddLocalContextDoc}
            onDeleteLocalContextDoc={handleDeleteLocalContextDoc}
            onSaveDraft={handleSaveDraft}
            onClearActiveDraft={() => setActiveDraft(null)}
            onNotify={showNotice}
          />
        )}

        {currentPage === 'templates' && (
          <TemplatesPage
            templates={allTemplates}
            selectedTemplateId={selectedTemplateId}
            onSaveTemplate={handleSaveTemplate}
            onDeleteTemplate={handleDeleteTemplate}
            onUseTemplate={handleUseTemplate}
            onNotify={showNotice}
          />
        )}

        {currentPage === 'history' && (
          <HistoryPage
            drafts={drafts}
            onOpenDraft={handleOpenDraft}
            onUpdateStatus={handleUpdateStatus}
            onDeleteDraft={handleDeleteDraft}
            onNotify={showNotice}
          />
        )}

        {currentPage === 'guide' && <GuidePage />}

        {currentPage === 'settings' && (
          <SettingsPage
            workspace={workspace}
            profile={profile}
            apiHealth={apiHealth}
            draftsCount={drafts.length}
            onSaveProfile={handleSaveProfile}
            onApiUrlChanged={setApiHealth}
            onClearAll={handleClearAll}
            onNotify={showNotice}
          />
        )}
      </main>

      {notice && (
        <div className="fixed bottom-20 sm:bottom-16 left-1/2 -translate-x-1/2 z-50 bg-neutral-900 text-white px-4 py-2.5 rounded-md shadow-modal text-xs font-mono flex items-center gap-2 animate-fadeIn max-w-[90vw]">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
          <span className="truncate">{notice}</span>
        </div>
      )}

      <footer className="border-t border-line bg-white py-6 mt-auto">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-neutral-400">
          <div className="flex items-center gap-2 flex-wrap justify-center">
            <span className="font-semibold text-neutral-700 lowercase">
              cold email max
            </span>
            <span>•</span>
            <span className="font-mono text-[11px] text-neutral-500">
              {workspace === 'lakshman'
                ? 'Workspace: /lakshman'
                : 'No login • Client-free keys'}
            </span>
          </div>
          <div className="flex items-center gap-4 flex-wrap justify-center">
            <button
              onClick={() => setCurrentPage('compose')}
              className={`hover:text-neutral-900 transition-colors ${
                currentPage === 'compose' ? 'text-neutral-900 font-medium' : ''
              }`}
            >
              Compose
            </button>
            <button
              onClick={() => setCurrentPage('templates')}
              className={`hover:text-neutral-900 transition-colors ${
                currentPage === 'templates' ? 'text-neutral-900 font-medium' : ''
              }`}
            >
              Templates
            </button>
            <button
              onClick={() => setCurrentPage('history')}
              className={`hover:text-neutral-900 transition-colors ${
                currentPage === 'history' ? 'text-neutral-900 font-medium' : ''
              }`}
            >
              History
            </button>
            <button
              onClick={() => setCurrentPage('guide')}
              className={`hover:text-neutral-900 transition-colors ${
                currentPage === 'guide' ? 'text-neutral-900 font-medium' : ''
              }`}
            >
              Guide
            </button>
            <span className="text-neutral-300">|</span>
            <button
              onClick={() => setCurrentPage('settings')}
              className={`hover:text-neutral-900 transition-colors ${
                currentPage === 'settings' ? 'text-neutral-900 font-medium' : ''
              }`}
            >
              Settings
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default App;
