import { BrowserRouter, Routes, Route, Link } from 'react-router-dom';
import { EnrichWizard } from './pages/EnrichWizard';
import { JobsPage } from './pages/Jobs';
import { UpdateWizard } from './pages/UpdateWizard';
import { SettingsPage } from './pages/Settings';

export function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen">
        <header className="border-b border-neutral-800 bg-neutral-950/60 backdrop-blur">
          <div className="mx-auto max-w-6xl px-4 py-4 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="font-semibold">Catalog Enricher</div>
              <nav className="flex items-center gap-3 text-sm text-neutral-300">
                <Link to="/enrich">Enrich</Link>
                <Link to="/update">Update</Link>
                <Link to="/jobs">Jobs</Link>
                <Link to="/settings">Settings</Link>
              </nav>
            </div>
            <div className="text-xs text-neutral-500">Backend: 4010</div>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-4 py-6">
          <Routes>
            <Route path="/" element={<EnrichWizard />} />
            <Route path="/enrich" element={<EnrichWizard />} />
            <Route path="/update" element={<UpdateWizard />} />
            <Route path="/jobs" element={<JobsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}
