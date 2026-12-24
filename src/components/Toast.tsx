import type { FC } from 'react';
import { AlertCircle, CheckCircle2, Info } from 'lucide-react';

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'error' | 'info';
}

export const ToastStack: FC<{ messages: ToastMessage[] }> = ({ messages }) => {
  if (messages.length === 0) return null;

  return (
    <div
      className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-[60] flex flex-col gap-2 w-[calc(100%-2rem)] max-w-sm pointer-events-none"
      aria-live="polite"
    >
      {messages.map((m) => (
        <div
          key={m.id}
          className="neu-raised rounded-2xl px-4 py-3 flex items-center gap-2.5 text-sm font-medium text-[var(--neu-text)]"
        >
          {m.tone === 'success' && (
            <CheckCircle2 className="w-4 h-4 shrink-0 text-[var(--neu-success)]" />
          )}
          {m.tone === 'error' && (
            <AlertCircle className="w-4 h-4 shrink-0 text-[var(--neu-danger)]" />
          )}
          {m.tone === 'info' && <Info className="w-4 h-4 shrink-0 text-[var(--neu-accent)]" />}
          <span className="leading-snug">{m.text}</span>
        </div>
      ))}
    </div>
  );
};
