import { useMemo, useState } from 'react';
import FormField from './FormField';
import ErrorBanner from './ErrorBanner';
import { formatPaise, paiseToRupeeInput, rupeesToPaise, splitEqually } from '../utils/money';
import { dateInputToIso, displayName, toDateInputValue, todayInputValue } from '../utils/format';
import { getErrorMessage, getFieldErrors } from '../api/errors';

const MAX_AMOUNT_PAISE = 1_000_000_000; // ₹1 crore, matches the server limit

function buildInitialState(expense, members, currentUserId) {
  const memberIds = members.map((m) => m.id);

  if (!expense) {
    return {
      description: '',
      amount: '',
      paidBy: memberIds.includes(currentUserId) ? currentUserId : memberIds[0] || '',
      date: todayInputValue(),
      splitType: 'equal',
      participants: memberIds,
      exactAmounts: {},
    };
  }

  const splitUserIds = expense.splits.map((s) => s.user.id);
  return {
    description: expense.description,
    amount: paiseToRupeeInput(expense.amount),
    paidBy: expense.paidBy.id,
    date: toDateInputValue(expense.date),
    splitType: expense.splitType,
    participants: expense.splitType === 'equal' ? splitUserIds : memberIds,
    exactAmounts:
      expense.splitType === 'exact'
        ? Object.fromEntries(expense.splits.map((s) => [s.user.id, paiseToRupeeInput(s.amount)]))
        : {},
  };
}

/**
 * Add / edit an expense. Calls `onSubmit(payload)` with an API-ready body (all money in paise).
 */
export default function ExpenseForm({ members, currentUserId, expense, onSubmit, onCancel }) {
  const [form, setForm] = useState(() => buildInitialState(expense, members, currentUserId));
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const update = (field, value) => setForm((f) => ({ ...f, [field]: value }));

  const amountPaise = rupeesToPaise(form.amount);
  const amountValid = amountPaise !== null && amountPaise > 0 && amountPaise <= MAX_AMOUNT_PAISE;

  // Keep participants in member order so the remainder paisa goes to the same people as on the server.
  const orderedParticipants = members.filter((m) => form.participants.includes(m.id));

  let equalPreview = null;
  if (amountValid && orderedParticipants.length > 0) {
    const shares = splitEqually(amountPaise, orderedParticipants.length);
    equalPreview = new Map(orderedParticipants.map((m, i) => [m.id, shares[i]]));
  }

  // Exact split: parse each member's rupee input and work out what is left to assign.
  const exact = useMemo(() => {
    let assigned = 0;
    const invalid = new Set();
    members.forEach((m) => {
      const raw = (form.exactAmounts[m.id] ?? '').trim();
      if (!raw) return;
      const paise = rupeesToPaise(raw);
      if (paise === null) invalid.add(m.id);
      else assigned += paise;
    });
    return { assigned, invalid, remaining: amountValid ? amountPaise - assigned : null };
  }, [members, form.exactAmounts, amountValid, amountPaise]);

  const toggleParticipant = (id) => {
    update(
      'participants',
      form.participants.includes(id) ? form.participants.filter((p) => p !== id) : [...form.participants, id]
    );
  };

  const setExactAmount = (id, value) => update('exactAmounts', { ...form.exactAmounts, [id]: value });

  const validate = () => {
    const next = {};
    const description = form.description.trim();
    if (!description) next.description = 'Description is required';
    else if (description.length > 100) next.description = 'Description must be at most 100 characters';

    if (!form.amount.trim()) next.amount = 'Amount is required';
    else if (amountPaise === null) next.amount = 'Enter a valid amount with at most 2 decimal places';
    else if (amountPaise <= 0) next.amount = 'Amount must be greater than zero';
    else if (amountPaise > MAX_AMOUNT_PAISE) next.amount = 'Amount is too large';

    if (!form.paidBy) next.paidBy = 'Choose who paid';
    if (!form.date) next.date = 'Date is required';
    else if (form.date > todayInputValue()) next.date = 'Date cannot be in the future';

    if (form.splitType === 'equal' && orderedParticipants.length === 0) {
      next.participants = 'Choose at least one participant';
    }
    if (form.splitType === 'exact') {
      if (exact.invalid.size > 0) next.splits = 'Fix the invalid amounts below';
      else if (exact.remaining !== 0) next.splits = 'Split amounts must add up to the total';
    }
    return next;
  };

  const buildPayload = () => {
    const payload = {
      description: form.description.trim(),
      amount: amountPaise,
      paidBy: form.paidBy,
      splitType: form.splitType,
      date: dateInputToIso(form.date),
    };
    if (form.splitType === 'equal') {
      payload.participants = orderedParticipants.map((m) => m.id);
    } else {
      payload.splits = members
        .map((m) => ({ user: m.id, amount: rupeesToPaise(form.exactAmounts[m.id] ?? '') ?? 0 }))
        .filter((s) => s.amount > 0);
    }
    return payload;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');
    const validationErrors = validate();
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    setSubmitting(true);
    try {
      await onSubmit(buildPayload());
    } catch (err) {
      setErrors(getFieldErrors(err));
      setServerError(getErrorMessage(err, 'Could not save the expense.'));
      setSubmitting(false);
    }
  };

  const exactBlocked = form.splitType === 'exact' && (exact.remaining !== 0 || exact.invalid.size > 0);

  return (
    <form onSubmit={handleSubmit} noValidate className="form">
      <ErrorBanner message={serverError} />

      <FormField label="Description" htmlFor="exp-description" error={errors.description}>
        <input
          id="exp-description"
          value={form.description}
          onChange={(e) => update('description', e.target.value)}
          maxLength={100}
          placeholder="e.g. Dinner at Truffles"
          autoFocus
        />
      </FormField>

      <div className="form-row">
        <FormField label="Amount (₹)" htmlFor="exp-amount" error={errors.amount}>
          <input
            id="exp-amount"
            inputMode="decimal"
            value={form.amount}
            onChange={(e) => update('amount', e.target.value)}
            placeholder="0.00"
          />
        </FormField>

        <FormField label="Date" htmlFor="exp-date" error={errors.date}>
          <input
            id="exp-date"
            type="date"
            value={form.date}
            max={todayInputValue()}
            onChange={(e) => update('date', e.target.value)}
          />
        </FormField>
      </div>

      <FormField label="Paid by" htmlFor="exp-paidby" error={errors.paidBy}>
        <select id="exp-paidby" value={form.paidBy} onChange={(e) => update('paidBy', e.target.value)}>
          {members.map((m) => (
            <option key={m.id} value={m.id}>
              {displayName(m, currentUserId)}
            </option>
          ))}
        </select>
      </FormField>

      <fieldset className="field">
        <legend>Split</legend>
        <div className="segmented" role="radiogroup" aria-label="Split type">
          {[
            ['equal', 'Equally'],
            ['exact', 'Exact amounts'],
          ].map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={form.splitType === value}
              className={form.splitType === value ? 'active' : ''}
              onClick={() => update('splitType', value)}
            >
              {label}
            </button>
          ))}
        </div>
      </fieldset>

      {form.splitType === 'equal' ? (
        <div className="split-list">
          {members.map((m) => {
            const checked = form.participants.includes(m.id);
            return (
              <label key={m.id} className="split-row">
                <span className="split-name">
                  <input type="checkbox" checked={checked} onChange={() => toggleParticipant(m.id)} />
                  {displayName(m, currentUserId)}
                </span>
                <span className="muted">{checked && equalPreview ? formatPaise(equalPreview.get(m.id)) : '—'}</span>
              </label>
            );
          })}
          {errors.participants && <p className="field-error">{errors.participants}</p>}
        </div>
      ) : (
        <div className="split-list">
          {members.map((m) => (
            <div key={m.id} className="split-row">
              <label htmlFor={`exact-${m.id}`} className="split-name">
                {displayName(m, currentUserId)}
              </label>
              <input
                id={`exact-${m.id}`}
                className={`split-input${exact.invalid.has(m.id) ? ' input-invalid' : ''}`}
                inputMode="decimal"
                placeholder="0.00"
                value={form.exactAmounts[m.id] ?? ''}
                onChange={(e) => setExactAmount(m.id, e.target.value)}
              />
            </div>
          ))}
          <p className={`remaining ${exact.remaining === 0 ? 'positive' : 'negative'}`}>
            {exact.remaining === null
              ? 'Enter the total amount first'
              : exact.remaining === 0
                ? 'All assigned ✓'
                : exact.remaining > 0
                  ? `Remaining ${formatPaise(exact.remaining)}`
                  : `Over by ${formatPaise(-exact.remaining)}`}
          </p>
          {errors.splits && <p className="field-error">{errors.splits}</p>}
        </div>
      )}

      <div className="form-actions">
        <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={submitting}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary" disabled={submitting || exactBlocked}>
          {submitting ? 'Saving…' : expense ? 'Save changes' : 'Add expense'}
        </button>
      </div>
    </form>
  );
}
