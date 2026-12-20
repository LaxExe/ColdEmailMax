import { useEffect, useState } from 'react';
import {
  ApiHealth,
  DraftStatus,
  EmailDraft,
  Page,
  SenderProfile,
} from './types';
import { Navigation } from './components/Navigation';
import { ComposePage } from './pages/ComposePage';
import { HistoryPage } from './pages/HistoryPage';
import { GuidePage } from './pages/GuidePage';
import { SettingsPage } from './pages/SettingsPage';
import { storage } from './services/storage';
import { checkApiHealth } from './services/api';
import { CheckCircle2 } from 'lucide-react';

export function App() {
  const [currentPage, setCurrentPage] = useState<Page>('compose');
  const [profile, setProfile] = useState<SenderProfile>(() =>
    storage.getProfile()
  );
  const [drafts, setDrafts] = useState<EmailDraft[]>(() => storage.getDrafts());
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
    const baseUrl = storage.getEffectiveApiBaseUrl();
    if (!baseUrl) return;
    checkApiHealth(baseUrl)
      .then((health) => setApiHealth(health))
      .catch(() => setApiHealth(null));
  }, []);

  const handleSaveProfile = (next: SenderProfile) => {
    storage.saveProfile(next);
    setProfile(next);
  };

  const handleSaveDraft = (draft: EmailDraft) => {
    const updated = storage.upsertDraft(draft);
    setDrafts(updated);
    setActiveDraft(draft);
  };

  const handleOpenDraft = (draft: EmailDraft) => {
    setActiveDraft(draft);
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
    setDrafts(storage.upsertDraft(updatedDraft));
  };

  const handleDeleteDraft = (id: string) => {
    setDrafts(storage.deleteDraft(id));
    if (activeDraft?.id === id) {
      setActiveDraft(null);
    }
  };

  const handleClearAll = () => {
    storage.clearAll();
    setProfile({ name: '', intro: '', link: '' });
    setDrafts([]);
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
      />

      <main className="flex-1 max-w-5xl w-full mx-auto px-3.5 sm:px-6 py-5 sm:py-8 pb-28 sm:pb-8">
        {currentPage === 'compose' && (
          <ComposePage
            profile={profile}
            activeDraft={activeDraft}
            onSaveDraft={handleSaveDraft}
            onClearActiveDraft={() => setActiveDraft(null)}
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
              No login • Client-free keys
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
