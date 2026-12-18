import { useState } from 'react';
import FormField from './FormField';
import ErrorBanner from './ErrorBanner';
import { paiseToRupeeInput, rupeesToPaise } from '../utils/money';
import { dateInputToIso, displayName, todayInputValue } from '../utils/format';
import { getErrorMessage, getFieldErrors } from '../api/errors';

const MAX_AMOUNT_PAISE = 1_000_000_000;

/**
 * Record a payment between two members. `initial` can pre-fill { from, to, amount } (amount in paise),
 * e.g. from a suggested settlement.
 */
export default function SettlementForm({ members, currentUserId, initial, onSubmit, onCancel }) {
  const [form, setForm] = useState(() => {
    const from = initial?.from || currentUserId || members[0]?.id || '';
    const to = initial?.to || members.find((m) => m.id !== from)?.id || '';
    return {
      from,
      to,
      amount: initial?.amount ? paiseToRupeeInput(initial.amount) : '',
      note: '',
      date: todayInputValue(),
    };
  });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const update = (field, value) => setForm((f) => ({ ...f, [field]: value }));

  const validate = () => {
    const next = {};
    const amount = rupeesToPaise(form.amount);
    if (!form.from) next.from = 'Choose who paid';
    if (!form.to) next.to = 'Choose who received the money';
    else if (form.to === form.from) next.to = 'Payer and receiver must be different people';
    if (!form.amount.trim()) next.amount = 'Amount is required';
    else if (amount === null) next.amount = 'Enter a valid amount with at most 2 decimal places';
    else if (amount <= 0) next.amount = 'Amount must be greater than zero';
    else if (amount > MAX_AMOUNT_PAISE) next.amount = 'Amount is too large';
    if (form.note.trim().length > 100) next.note = 'Note must be at most 100 characters';
    if (!form.date) next.date = 'Date is required';
    else if (form.date > todayInputValue()) next.date = 'Date cannot be in the future';
    return next;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');
    const validationErrors = validate();
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    const payload = {
      from: form.from,
      to: form.to,
      amount: rupeesToPaise(form.amount),
      date: dateInputToIso(form.date),
    };
    if (form.note.trim()) payload.note = form.note.trim();

    setSubmitting(true);
    try {
      await onSubmit(payload);
    } catch (err) {
      setErrors(getFieldErrors(err));
      setServerError(getErrorMessage(err, 'Could not record the payment.'));
      setSubmitting(false);
    }
  };

  const memberOptions = members.map((m) => (
    <option key={m.id} value={m.id}>
      {displayName(m, currentUserId)}
    </option>
  ));

  return (
    <form onSubmit={handleSubmit} noValidate className="form">
      <ErrorBanner message={serverError} />

      <div className="form-row">
        <FormField label="From (payer)" htmlFor="set-from" error={errors.from}>
          <select id="set-from" value={form.from} onChange={(e) => update('from', e.target.value)}>
            {memberOptions}
          </select>
        </FormField>
        <FormField label="To (receiver)" htmlFor="set-to" error={errors.to}>
          <select id="set-to" value={form.to} onChange={(e) => update('to', e.target.value)}>
            {memberOptions}
          </select>
        </FormField>
      </div>

      <div className="form-row">
        <FormField label="Amount (₹)" htmlFor="set-amount" error={errors.amount}>
          <input
            id="set-amount"
            inputMode="decimal"
            placeholder="0.00"
            value={form.amount}
            onChange={(e) => update('amount', e.target.value)}
          />
        </FormField>
        <FormField label="Date" htmlFor="set-date" error={errors.date}>
          <input
            id="set-date"
            type="date"
            max={todayInputValue()}
            value={form.date}
            onChange={(e) => update('date', e.target.value)}
          />
        </FormField>
      </div>

      <FormField label="Note (optional)" htmlFor="set-note" error={errors.note}>
        <input
          id="set-note"
          maxLength={100}
          placeholder="e.g. UPI transfer"
          value={form.note}
          onChange={(e) => update('note', e.target.value)}
        />
      </FormField>

      <div className="form-actions">
        <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={submitting}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? 'Saving…' : 'Record payment'}
        </button>
      </div>
    </form>
  );
}
