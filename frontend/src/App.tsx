import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AiAssistantPage } from './pages/AiAssistantPage';
import { CivicIntelligencePage } from './pages/CivicIntelligencePage';
import { DashboardPage } from './pages/DashboardPage';
import { IssueDetailsPage } from './pages/IssueDetailsPage';
import { IssueManagementPage } from './pages/IssueManagementPage';
import { LandingPage } from './pages/LandingPage';
import { ReportIssuePage } from './pages/ReportIssuePage';
import { SettingsPage } from './pages/SettingsPage';

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/report" element={<ReportIssuePage />} />
        <Route path="/issues" element={<IssueManagementPage />} />
        <Route path="/issues/:id" element={<IssueDetailsPage />} />
        <Route path="/intelligence" element={<CivicIntelligencePage />} />
        <Route path="/assistant" element={<AiAssistantPage />} />
        <Route path="/copilot" element={<AiAssistantPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
