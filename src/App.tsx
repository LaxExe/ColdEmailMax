import { useEffect, useMemo, useState } from 'react';
import {
  ApiHealth,
  AppRoute,
  ContextDoc,
  EmailTemplate,
  GeneratedEmailJson,
  ResumeAttachment,
  SenderProfile,
} from './types';
import { Navigation } from './components/Navigation';
import { SecureCredentialsBar } from './components/SecureCredentialsBar';
import { SettingsModal } from './components/SettingsModal';
import { ComposePage } from './pages/ComposePage';
import { StoragePage } from './pages/StoragePage';
import { AgentsPage } from './pages/AgentsPage';
import { storage } from './services/storage';
import { checkApiHealth, GEMINI_PRIMARY_MODEL } from './services/api';
import {
  buildRouteUrl,
  detectRoute,
  loadUserPreset,
  normalizeUsername,
} from './services/workspace';
import { ArrowLeft, Check, CheckCircle2, Copy, ExternalLink, Mail } from 'lucide-react';

const EMPTY_PROFILE: SenderProfile = {
  name: '',
  email: '',
  intro: '',
  link: '',
  githubUrl: '',
  websiteUrl: '',
  linkedinUrl: '',
  resumeUrl: '',
  customLinks: [],
};

export function App() {
  const [route, setRoute] = useState<AppRoute>(() => detectRoute());
  // Username persists in localStorage
  const [username, setUsername] = useState<string>(() => storage.getUsername());
  // Active loaded user — only populated when Submit is pressed
  const [activeUser, setActiveUser] = useState<string>('');
  // Passcode / API key is strictly in-memory — cleared on page swap or tab close
  const [passcode, setPasscode] = useState<string>('');

  const workspace = activeUser || 'default';

  const [isLoadingUser, setIsLoadingUser] = useState(false);

  const [profile, setProfile] = useState<SenderProfile>(EMPTY_PROFILE);
  const [presetDocs, setPresetDocs] = useState<ContextDoc[]>([]);
  const [presetResumes, setPresetResumes] = useState<ResumeAttachment[]>([]);
  const [presetTemplates, setPresetTemplates] = useState<EmailTemplate[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');
  const [apiHealth, setApiHealth] = useState<ApiHealth | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [generatedEmail, setGeneratedEmail] =
    useState<GeneratedEmailJson | null>(null);
  const [copiedOutput, setCopiedOutput] = useState(false);

  const showNotice = (message: string) => {
    setNotice(message);
    window.setTimeout(() => {
      setNotice((prev) => (prev === message ? null : prev));
    }, 3500);
  };

  const resetEphemeralPasscode = () => {
    storage.clearGeminiApiKey();
    setPasscode('');
    checkApiHealth(workspace)
      .then((health) => setApiHealth(health))
      .catch(() => setApiHealth(null));
  };

  useEffect(() => {
    const handlePopState = () => {
      if (window.location.hash !== '#email-output') {
        setGeneratedEmail(null);
      }
      resetEphemeralPasscode();
      setRoute(detectRoute());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [workspace]);

  const handleEmailGenerated = (payload: GeneratedEmailJson) => {
    setGeneratedEmail(payload);
    window.history.pushState(
      { view: 'email-output' },
      '',
      `${window.location.pathname}#email-output`
    );
    window.scrollTo({ top: 0 });
  };

  const handleBackFromEmailOutput = () => {
    if (window.location.hash === '#email-output') {
      window.history.back();
    } else {
      setGeneratedEmail(null);
    }
  };

  const navigate = (nextRoute: AppRoute) => {
    if (nextRoute !== route) {
      resetEphemeralPasscode();
    }
    setRoute(nextRoute);
    const targetUrl = buildRouteUrl(nextRoute);
    if (window.location.pathname !== targetUrl) {
      window.history.pushState(null, '', targetUrl);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleUsernameChange = (nextRaw: string) => {
    setUsername(nextRaw);
    storage.saveUsername(nextRaw);
  };

  const handlePasscodeChange = (nextKey: string) => {
    setPasscode(nextKey);
  };

  const handleCredentialsSubmit = async () => {
    const normalized = normalizeUsername(username);
    const activeScope = normalized || 'default';
    const cleanedKey = passcode.trim();

    storage.saveUsername(username);
    storage.saveGeminiApiKey(cleanedKey, activeScope);

    if (cleanedKey) {
      setApiHealth({
        ok: true,
        configured: true,
        model: GEMINI_PRIMARY_MODEL,
        source: 'browser',
      });
    } else {
      const health = await checkApiHealth(activeScope).catch(() => null);
      setApiHealth(health);
    }

    if (!normalized) {
      setActiveUser('');
      setProfile(EMPTY_PROFILE);
      setPresetDocs([]);
      setPresetResumes([]);
      setPresetTemplates([]);
      setSelectedTemplateId('');
      showNotice(cleanedKey ? 'API key loaded for this session.' : 'Cleared user.');
      return;
    }

    setIsLoadingUser(true);
    try {
      const preset = await loadUserPreset(normalized);
      setActiveUser(normalized);
      setPresetDocs(preset.documents);
      setPresetResumes(preset.resumes);
      setPresetTemplates(preset.templates);
      setSelectedTemplateId(preset.templates[0]?.id || '');

      if (preset.found && preset.profile) {
        const presetWebsite =
          preset.profile.websiteUrl || preset.profile.link || '';
        const presetTags = Array.isArray(preset.profile.customLinks)
          ? preset.profile.customLinks
          : [];

        const fallbackUserEmail =
          normalized === 'lakshman'
            ? 'lakshman.r.2008@gmail.com'
            : normalized === 'karthik'
            ? 'Karthik.rnag@gmail.com'
            : '';

        setProfile({
          name: preset.profile.name || '',
          email: preset.profile.email || fallbackUserEmail,
          intro: preset.profile.intro || '',
          link: presetWebsite,
          githubUrl: preset.profile.githubUrl || '',
          websiteUrl: presetWebsite,
          linkedinUrl: preset.profile.linkedinUrl || '',
          resumeUrl: '',
          customLinks: presetTags,
        });
        showNotice(`Loaded @${normalized}.`);
      } else {
        setProfile(EMPTY_PROFILE);
        showNotice(`No preset folder for @${normalized}.`);
      }
    } finally {
      setIsLoadingUser(false);
    }
  };

  // Templates come strictly from public/users/<username>/templates/ after Submit
  const allTemplates: EmailTemplate[] = useMemo(
    () => (activeUser ? presetTemplates : []),
    [activeUser, presetTemplates]
  );

  const handleUseTemplate = (id: string) => {
    setSelectedTemplateId(id);
    navigate('compose');
  };

  const handleClearAll = () => {
    storage.clearAll(workspace);
    storage.saveUsername('');
    setUsername('');
    setActiveUser('');
    setProfile(EMPTY_PROFILE);
    setPresetDocs([]);
    setPresetResumes([]);
    setPresetTemplates([]);
    setSelectedTemplateId('');
    setPasscode('');
    setApiHealth(null);
  };

  if (generatedEmail) {
    const jsonString = JSON.stringify(generatedEmail, null, 2);
    const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(
      generatedEmail.to
    )}&su=${encodeURIComponent(
      generatedEmail.subject
    )}&body=${encodeURIComponent(generatedEmail.body)}`;
    const mailtoUrl = `mailto:${encodeURIComponent(
      generatedEmail.to
    )}?subject=${encodeURIComponent(
      generatedEmail.subject
    )}&body=${encodeURIComponent(generatedEmail.body)}`;

    const handleCopyOutput = async () => {
      try {
        await navigator.clipboard.writeText(jsonString);
        setCopiedOutput(true);
        window.setTimeout(() => setCopiedOutput(false), 1800);
      } catch {
        // Ignore clipboard errors
      }
    };

    return (
      <div className="min-h-screen bg-subtle/60 text-neutral-900 px-4 py-7 sm:py-10 animate-fadeIn">
        <div className="max-w-3xl mx-auto bg-white border border-line rounded-md overflow-hidden">
          <div className="px-4 py-3 bg-subtle/70 border-b border-line flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={handleBackFromEmailOutput}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-neutral-700 bg-white hover:bg-subtle border border-line rounded-md transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
              <span className="text-[11px] font-mono font-semibold uppercase tracking-wide text-neutral-600">
                Generated Email JSON
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopyOutput()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-neutral-900 hover:bg-neutral-800 rounded-md transition-colors"
              >
                {copiedOutput ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedOutput ? 'Copied' : 'Copy JSON'}</span>
              </button>
              <a
                href={gmailUrl}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-900 bg-white hover:bg-subtle border border-line rounded-md transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open in Gmail</span>
              </a>
              <a
                href={mailtoUrl}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-900 bg-white hover:bg-subtle border border-line rounded-md transition-colors"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Mail app</span>
              </a>
            </div>
          </div>

          <pre className="p-4 sm:p-5 text-xs sm:text-[13px] font-mono leading-relaxed text-neutral-900 whitespace-pre-wrap break-words">
            {jsonString}
          </pre>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white flex flex-col text-neutral-900 selection:bg-neutral-900 selection:text-white">
      <Navigation
        route={route}
        workspace={workspace}
        apiHealth={apiHealth}
        onNavigate={navigate}
        onOpenSettings={() => setShowSettings(true)}
      />

      <SecureCredentialsBar
        username={username}
        passcode={passcode}
        isLoadingUser={isLoadingUser}
        onUsernameChange={handleUsernameChange}
        onPasscodeChange={handlePasscodeChange}
        onSubmit={() => void handleCredentialsSubmit()}
      />

      <main className="flex-1 max-w-5xl w-full mx-auto px-3.5 sm:px-6 py-5 sm:py-8">
        {route === 'storage' ? (
          <StoragePage
            workspace={workspace}
            templates={allTemplates}
            onUseTemplate={handleUseTemplate}
            onNotify={showNotice}
          />
        ) : route === 'agents' ? (
          <AgentsPage
            onBackToCompose={() => navigate('compose')}
            onNotify={showNotice}
          />
        ) : (
          <ComposePage
            workspace={workspace}
            userLoaded={Boolean(activeUser)}
            profile={profile}
            presetResumes={presetResumes}
            contextDocs={presetDocs}
            templates={allTemplates}
            selectedTemplateId={selectedTemplateId}
            onSelectTemplateId={setSelectedTemplateId}
            onEmailGenerated={handleEmailGenerated}
            onOpenStorage={() => navigate('storage')}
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
          apiHealth={apiHealth}
          onClose={() => setShowSettings(false)}
          onClearAll={handleClearAll}
          onNotify={showNotice}
        />
      )}

      <footer className="border-t border-line bg-white py-5 mt-auto">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-neutral-400">
          <span className="font-semibold text-neutral-700 lowercase">
            cold email max
          </span>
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
              onClick={() => navigate('agents')}
              className={`font-mono hover:text-neutral-900 transition-colors ${
                route === 'agents' ? 'text-neutral-900 font-medium' : ''
              }`}
            >
              .agents
            </button>
            <button
              type="button"
              onClick={() => navigate('storage')}
              className={`hover:text-neutral-900 transition-colors ${
                route === 'storage' ? 'text-neutral-900 font-medium' : ''
              }`}
            >
              Templates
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
