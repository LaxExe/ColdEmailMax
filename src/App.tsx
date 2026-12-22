import { useEffect, useMemo, useState } from 'react';
import {
  ApiHealth,
  AppRoute,
  ContextDoc,
  EmailTemplate,
  ResumeAttachment,
  SenderProfile,
  WorkspaceId,
} from './types';
import { Navigation } from './components/Navigation';
import { SettingsModal } from './components/SettingsModal';
import { TemplateEditorModal } from './components/TemplateEditorModal';
import { ComposePage } from './pages/ComposePage';
import { StoragePage } from './pages/StoragePage';
import { storage } from './services/storage';
import { checkApiHealth } from './services/api';
import {
  buildRouteUrl,
  detectRoute,
  detectWorkspace,
  loadWorkspacePreset,
} from './services/workspace';
import { BUILTIN_TEMPLATES } from './services/templateEngine';
import { CheckCircle2 } from 'lucide-react';

export function App() {
  const [route, setRoute] = useState<AppRoute>(() => detectRoute());
  const [workspace] = useState<WorkspaceId>(() => detectWorkspace());

  const [profile, setProfile] = useState<SenderProfile>(() =>
    storage.getProfile(workspace)
  );
  const [presetDocs, setPresetDocs] = useState<ContextDoc[]>([]);
  const [presetResume, setPresetResume] = useState<ResumeAttachment | null>(
    null
  );
  const [presetTemplates, setPresetTemplates] = useState<EmailTemplate[]>([]);
  const [customTemplates, setCustomTemplates] = useState<EmailTemplate[]>(() =>
    storage.getCustomTemplates(workspace)
  );
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');
  const [presetToggles, setPresetToggles] = useState<Record<string, boolean>>(
    () => storage.getPresetToggles(workspace)
  );
  const [localContextDocs, setLocalContextDocs] = useState<ContextDoc[]>(() =>
    storage.getLocalContextDocs(workspace)
  );
  const [apiHealth, setApiHealth] = useState<ApiHealth | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [showSettings, setShowSettings] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<
    EmailTemplate | null | undefined
  >(undefined);

  const showNotice = (message: string) => {
    setNotice(message);
    window.setTimeout(() => {
      setNotice((prev) => (prev === message ? null : prev));
    }, 3500);
  };

  useEffect(() => {
    const handlePopState = () => {
      setRoute(detectRoute());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = (nextRoute: AppRoute) => {
    setRoute(nextRoute);
    const targetUrl = buildRouteUrl(nextRoute, workspace);
    if (window.location.pathname !== targetUrl) {
      window.history.pushState(null, '', targetUrl);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    checkApiHealth(workspace)
      .then((health) => setApiHealth(health))
      .catch(() => setApiHealth(null));
  }, [workspace]);

  useEffect(() => {
    if (workspace === 'default') return;
    let cancelled = false;
    loadWorkspacePreset(workspace).then((preset) => {
      if (cancelled) return;
      setPresetDocs(preset.documents);
      setPresetResume(preset.resume);
      setPresetTemplates(preset.templates);
      if (preset.templates[0]) {
        setSelectedTemplateId((prev) => prev || preset.templates[0].id);
      }
      if (preset.profile) {
        const hasSaved = storage.hasSavedProfile(workspace);
        setProfile((prev) => {
          const presetWebsite =
            preset.profile.websiteUrl || preset.profile.link || '';
          const mergedWebsite =
            (hasSaved ? prev.websiteUrl || prev.link : '') || presetWebsite;

          // Merge preset custom tags underneath any browser-saved overrides
          const presetTags = Array.isArray(preset.profile.customLinks)
            ? preset.profile.customLinks
            : [];
          const existingKeys = new Set(
            (prev.customLinks || []).map((item) => item.key)
          );
          const mergedCustomLinks = [
            ...(prev.customLinks || []),
            ...presetTags.filter((item) => !existingKeys.has(item.key)),
          ];

          return {
            name: (hasSaved ? prev.name : '') || preset.profile.name || '',
            intro: (hasSaved ? prev.intro : '') || preset.profile.intro || '',
            link: mergedWebsite,
            githubUrl:
              (hasSaved ? prev.githubUrl : '') ||
              preset.profile.githubUrl ||
              '',
            websiteUrl: mergedWebsite,
            linkedinUrl:
              (hasSaved ? prev.linkedinUrl : '') ||
              preset.profile.linkedinUrl ||
              '',
            resumeUrl:
              (hasSaved ? prev.resumeUrl : '') ||
              preset.profile.resumeUrl ||
              '',
            customLinks: mergedCustomLinks,
          };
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
        presetToggles[doc.id] !== undefined
          ? presetToggles[doc.id]
          : doc.enabled,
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
    showNotice(exists ? 'Template updated.' : 'Saved custom template.');
  };

  const handleDeleteTemplate = (id: string) => {
    const next = customTemplates.filter((t) => t.id !== id);
    setCustomTemplates(next);
    storage.saveCustomTemplates(workspace, next);
    if (selectedTemplateId === id) {
      setSelectedTemplateId(presetTemplates[0]?.id || '');
    }
    showNotice('Deleted custom template.');
  };

  const handleUseTemplate = (id: string) => {
    setSelectedTemplateId(id);
    navigate('compose');
  };

  const handleSaveProfile = (next: SenderProfile) => {
    storage.saveProfile(next, workspace);
    setProfile(next);
  };

  const handleClearAll = () => {
    storage.clearAll(workspace);
    setProfile({
      name: '',
      intro: '',
      link: '',
      githubUrl: '',
      websiteUrl: '',
      linkedinUrl: '',
      resumeUrl: '',
      customLinks: [],
    });
    setLocalContextDocs([]);
    setCustomTemplates([]);
    setPresetToggles({});
    setSelectedTemplateId(presetTemplates[0]?.id || '');
    setApiHealth(null);
  };

  return (
    <div className="min-h-screen bg-white flex flex-col text-neutral-900 selection:bg-neutral-900 selection:text-white">
      <Navigation
        route={route}
        workspace={workspace}
        apiHealth={apiHealth}
        onNavigate={navigate}
        onOpenSettings={() => setShowSettings(true)}
      />

      <main className="flex-1 max-w-5xl w-full mx-auto px-3.5 sm:px-6 py-5 sm:py-8">
        {route === 'storage' ? (
          <StoragePage
            workspace={workspace}
            templates={allTemplates}
            onUseTemplate={handleUseTemplate}
            onEditTemplate={(tpl) => setEditingTemplate(tpl)}
            onNotify={showNotice}
          />
        ) : (
          <ComposePage
            workspace={workspace}
            profile={profile}
            presetResume={presetResume}
            contextDocs={contextDocs}
            templates={allTemplates}
            selectedTemplateId={selectedTemplateId}
            onSelectTemplateId={setSelectedTemplateId}
            onEditTemplate={(tpl) => setEditingTemplate(tpl)}
            onOpenStorage={() => navigate('storage')}
            onToggleContextDoc={handleToggleContextDoc}
            onAddLocalContextDoc={handleAddLocalContextDoc}
            onDeleteLocalContextDoc={handleDeleteLocalContextDoc}
            onNotify={showNotice}
          />
        )}
      </main>

      {notice && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-neutral-900 text-white px-4 py-2.5 rounded-md shadow-modal text-xs font-mono flex items-center gap-2 animate-fadeIn max-w-[90vw]">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
          <span className="truncate">{notice}</span>
        </div>
      )}

      {showSettings && (
        <SettingsModal
          workspace={workspace}
          profile={profile}
          apiHealth={apiHealth}
          onClose={() => setShowSettings(false)}
          onSaveProfile={handleSaveProfile}
          onApiHealthChanged={setApiHealth}
          onClearAll={handleClearAll}
          onNotify={showNotice}
        />
      )}

      {editingTemplate !== undefined && (
        <TemplateEditorModal
          initialTemplate={editingTemplate}
          customTagKeys={(profile.customLinks || []).map((item) => item.key)}
          onClose={() => setEditingTemplate(undefined)}
          onSave={handleSaveTemplate}
          onDelete={handleDeleteTemplate}
          onDuplicate={handleSaveTemplate}
        />
      )}

      <footer className="border-t border-line bg-white py-5 mt-auto">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-neutral-400">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-neutral-700 lowercase">
              cold email max
            </span>
            <span>•</span>
            <span className="font-mono text-[11px] text-neutral-500">
              {workspace !== 'default'
                ? `Workspace: /${workspace}`
                : 'No login • Client-free keys'}
            </span>
          </div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => navigate('compose')}
              className={`hover:text-neutral-900 transition-colors ${
                route === 'compose' ? 'text-neutral-900 font-medium' : ''
              }`}
            >
              Compose
            </button>
            <button
              type="button"
              onClick={() => navigate('storage')}
              className={`hover:text-neutral-900 transition-colors ${
                route === 'storage' ? 'text-neutral-900 font-medium' : ''
              }`}
            >
              {workspace !== 'default' ? `/${workspace}/storage` : '/storage'}
            </button>
            <button
              type="button"
              onClick={() => setShowSettings(true)}
              className="hover:text-neutral-900 transition-colors"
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
