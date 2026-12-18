import { useState } from 'react';

/**
 * A button that asks for inline confirmation before running `onConfirm`.
 * `onConfirm` may return a promise; the button stays disabled while it runs.
 */
export default function ConfirmButton({
  children,
  onConfirm,
  confirmLabel = 'Yes, delete',
  prompt = 'Are you sure?',
  className = 'btn btn-danger-ghost btn-sm',
  disabled = false,
}) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);

  const handleConfirm = async () => {
    setBusy(true);
    try {
      await onConfirm();
    } finally {
      // The component may unmount after a successful delete; setting state then is harmless in React 18.
      setBusy(false);
      setAsking(false);
    }
  };

  if (!asking) {
    return (
      <button type="button" className={className} onClick={() => setAsking(true)} disabled={disabled}>
        {children}
      </button>
    );
  }

  return (
    <span className="confirm-inline">
      <span className="confirm-prompt">{prompt}</span>
      <button type="button" className="btn btn-danger btn-sm" onClick={handleConfirm} disabled={busy}>
        {busy ? 'Working…' : confirmLabel}
      </button>
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAsking(false)} disabled={busy}>
        Cancel
      </button>
    </span>
  );
}
