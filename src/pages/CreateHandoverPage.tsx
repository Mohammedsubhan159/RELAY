import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Header } from '../components/layout/Header';
import { HandoverForm } from '../components/handovers/HandoverForm';
import { useHandovers, useTasks, useWorkspace } from '../context/hooks';
import type { HandoverDraftInput } from '../lib/handoverActions';

export function CreateHandoverPage() {
  const navigate = useNavigate();
  const { createHandover, publishHandover } = useHandovers();
  const { tasks } = useTasks();
  const { users, currentUser } = useWorkspace();
  const [submitError, setSubmitError] = useState<string | null>(null);

  function handleSaveDraft(input: HandoverDraftInput) {
    const res = createHandover(input, currentUser);
    if (!res.ok) {
      setSubmitError(res.error);
      return;
    }
    setSubmitError(null);
    navigate(`/handovers/${res.handover.id}`);
  }

  function handlePublish(input: HandoverDraftInput) {
    const created = createHandover(input, currentUser);
    if (!created.ok) {
      setSubmitError(created.error);
      return;
    }

    const published = publishHandover(created.handover.id, currentUser);
    if (!published.ok) {
      setSubmitError(published.error);
      return;
    }

    setSubmitError(null);
    navigate(`/handovers/${published.handover.id}`);
  }

  return (
    <div className="flex flex-col h-full">
      <Header
        title="New Handover"
        subtitle={`Creating locally as ${currentUser.name}`}
      />

      <div className="flex-1 overflow-y-auto p-6">
        <div className="max-w-2xl mx-auto space-y-6">
          <div className="card p-6">
            <HandoverForm
              mode="create"
              fromUser={currentUser}
              users={users}
              availableTasks={tasks}
              submitError={submitError}
              onCancel={() => navigate('/handovers')}
              onSaveDraft={handleSaveDraft}
              onPublish={handlePublish}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
