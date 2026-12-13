import { Header } from '../components/layout/Header';

const SETTINGS_SECTIONS = [
  {
    id: 'profile',
    title: 'Profile',
    description:
      'Manage your name, email, avatar and role. Coming in a future release.',
  },
  {
    id: 'notifications',
    title: 'Notifications',
    description:
      'Configure email and in-app alerts for handovers and risk events. Coming in a future release.',
  },
  {
    id: 'appearance',
    title: 'Appearance',
    description:
      'Choose light or dark mode and customise the colour theme. Coming in a future release.',
  },
  {
    id: 'integrations',
    title: 'Integrations',
    description:
      'Connect Jira, Slack, GitHub and other tools to sync tasks automatically. Coming in a future release.',
  },
];

export function SettingsPage() {
  return (
    <div className="flex flex-col h-full">
      <Header title="Settings" subtitle="Manage your account and preferences" />

      <div className="flex-1 overflow-y-auto p-6">
        <div className="max-w-2xl mx-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {SETTINGS_SECTIONS.map((section) => (
              <div key={section.id} className="card p-6 space-y-2">
                <h2 className="section-title">{section.title}</h2>
                <p className="text-sm text-surface-500 leading-relaxed">
                  {section.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
