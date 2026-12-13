import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { HandoverProvider } from './context/HandoverContext';
import { AppShell } from './components/layout/AppShell';
import { DashboardPage }     from './pages/DashboardPage';
import { TasksPage }         from './pages/TasksPage';
import { TaskDetailPage }    from './pages/TaskDetailPage';
import { HandoversPage }     from './pages/HandoversPage';
import { HandoverDetailPage } from './pages/HandoverDetailPage';
import { CreateHandoverPage } from './pages/CreateHandoverPage';
import { RiskEnginePage }    from './pages/RiskEnginePage';
import { TeamPage }          from './pages/TeamPage';
import { SettingsPage }      from './pages/SettingsPage';
import { NotFoundPage }      from './pages/NotFoundPage';

export default function App() {
  return (
    <HandoverProvider>
      <BrowserRouter>
        <AppShell>
          <Routes>
            <Route path="/"                 element={<DashboardPage />} />
            <Route path="/tasks"            element={<TasksPage />} />
            <Route path="/tasks/:id"        element={<TaskDetailPage />} />
            <Route path="/handovers"        element={<HandoversPage />} />
            <Route path="/handovers/new"    element={<CreateHandoverPage />} />
            <Route path="/handovers/:id"    element={<HandoverDetailPage />} />
            <Route path="/risk"             element={<RiskEnginePage />} />
            <Route path="/team"             element={<TeamPage />} />
            <Route path="/settings"         element={<SettingsPage />} />
            <Route path="*"                 element={<NotFoundPage />} />
          </Routes>
        </AppShell>
      </BrowserRouter>
    </HandoverProvider>
  );
}
