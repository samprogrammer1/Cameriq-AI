'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LifeBuoy, Send } from 'lucide-react';
import { apiFetch, ApiError } from '@/lib/api-client';

interface TicketItem {
  id: string;
  subject: string;
  description: string;
  priority: string;
  status: string;
  createdAt: string;
}

export default function SupportPage() {
  const queryClient = useQueryClient();
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState('MEDIUM');
  const [feedback, setFeedback] = useState<string | null>(null);

  const { data: tickets = [], isLoading } = useQuery({
    queryKey: ['org-tickets'],
    queryFn: () => apiFetch<TicketItem[]>('/org/tickets'),
  });

  const submitMutation = useMutation({
    mutationFn: () =>
      apiFetch('/org/tickets', {
        method: 'POST',
        body: JSON.stringify({ subject, description, priority }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['org-tickets'] });
      setSubject('');
      setDescription('');
      setFeedback('Support ticket submitted to SBC & NOVYX Solutions support team.');
    },
    onError: (err) => setFeedback(err instanceof ApiError ? err.message : 'Failed to submit ticket'),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Support</h1>
        <p className="text-sm text-[var(--muted)]">
          Submit technical support requests and track resolution status
        </p>
      </div>

      {feedback && (
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-sm">
          {feedback}
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (subject.trim() && description.trim()) submitMutation.mutate();
        }}
        className="space-y-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5"
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="md:col-span-2">
            <label className="mb-1 block text-xs font-medium">Subject</label>
            <input
              required
              minLength={3}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g. Need help connecting Hikvision NVR channel 4"
              className="w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Priority</label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
            >
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
              <option value="CRITICAL">Critical</option>
            </select>
          </div>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium">Description</label>
          <textarea
            required
            minLength={5}
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe the camera, site, or AI module issue..."
            className="w-full rounded-lg border border-[var(--border)] bg-transparent p-3 text-sm"
          />
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitMutation.isPending}
            className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white"
          >
            <Send className="h-4 w-4" />
            {submitMutation.isPending ? 'Submitting...' : 'Submit Ticket'}
          </button>
        </div>
      </form>

      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
        <div className="mb-3 flex items-center gap-2">
          <LifeBuoy className="h-4 w-4 text-[var(--accent)]" />
          <h2 className="font-semibold">Your Organization Tickets</h2>
        </div>
        {isLoading ? (
          <p className="text-sm text-[var(--muted)]">Loading tickets...</p>
        ) : tickets.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">No support tickets submitted yet.</p>
        ) : (
          <div className="space-y-2.5">
            {tickets.map((t) => (
              <div
                key={t.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--border)] p-4 text-sm"
              >
                <div>
                  <p className="font-medium">{t.subject}</p>
                  <p className="mt-0.5 text-xs text-[var(--muted)]">{t.description}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-[var(--border)] px-2.5 py-0.5 text-xs">
                    {t.priority}
                  </span>
                  <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-400">
                    {t.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
