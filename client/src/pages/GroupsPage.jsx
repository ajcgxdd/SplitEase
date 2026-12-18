import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { createGroup, listGroups } from '../api/groups';
import { getErrorMessage, getFieldErrors } from '../api/errors';
import { validateGroup } from '../utils/validation';
import ErrorBanner from '../components/ErrorBanner';
import EmptyState from '../components/EmptyState';
import FormField from '../components/FormField';
import Modal from '../components/Modal';
import Spinner from '../components/Spinner';

function NewGroupForm({ onCreated, onCancel }) {
  const [form, setForm] = useState({ name: '', description: '' });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const update = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');
    const validationErrors = validateGroup(form);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    setSubmitting(true);
    try {
      const payload = { name: form.name.trim() };
      if (form.description.trim()) payload.description = form.description.trim();
      onCreated(await createGroup(payload));
    } catch (err) {
      setErrors(getFieldErrors(err));
      setServerError(getErrorMessage(err, 'Could not create the group.'));
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="form">
      <ErrorBanner message={serverError} />
      <FormField label="Group name" htmlFor="group-name" error={errors.name}>
        <input
          id="group-name"
          name="name"
          maxLength={60}
          placeholder="e.g. Goa trip"
          value={form.name}
          onChange={update}
          autoFocus
        />
      </FormField>
      <FormField
        label="Description (optional)"
        htmlFor="group-description"
        error={errors.description}
        hint={`${form.description.length}/200`}
      >
        <textarea
          id="group-description"
          name="description"
          rows={3}
          maxLength={200}
          value={form.description}
          onChange={update}
        />
      </FormField>
      <div className="form-actions">
        <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={submitting}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? 'Creating…' : 'Create group'}
        </button>
      </div>
    </form>
  );
}

export default function GroupsPage() {
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);

  useEffect(() => {
    listGroups()
      .then(setGroups)
      .catch((err) => setError(getErrorMessage(err, 'Could not load your groups.')))
      .finally(() => setLoading(false));
  }, []);

  const handleCreated = (group) => {
    setGroups((prev) => [group, ...prev]);
    setShowForm(false);
  };

  return (
    <div className="container page">
      <div className="page-header">
        <h1>Your groups</h1>
        <button type="button" className="btn btn-primary" onClick={() => setShowForm(true)}>
          New group
        </button>
      </div>

      <ErrorBanner message={error} onDismiss={() => setError('')} />

      {loading ? (
        <Spinner label="Loading groups…" />
      ) : groups.length === 0 ? (
        <EmptyState title="You are not in any groups yet.">
          <p>Create a group for a trip, your flat, or a dinner and start adding expenses.</p>
        </EmptyState>
      ) : (
        <ul className="group-grid">
          {groups.map((group) => (
            <li key={group.id}>
              <Link to={`/groups/${group.id}`} className="card group-card">
                <h2>{group.name}</h2>
                {group.description && <p className="muted clamp">{group.description}</p>}
                <p className="group-card-meta">
                  {group.members.length} {group.members.length === 1 ? 'member' : 'members'}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {showForm && (
        <Modal title="New group" onClose={() => setShowForm(false)}>
          <NewGroupForm onCreated={handleCreated} onCancel={() => setShowForm(false)} />
        </Modal>
      )}
    </div>
  );
}
