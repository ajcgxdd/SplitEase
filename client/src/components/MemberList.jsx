import { useState } from 'react';
import ConfirmButton from './ConfirmButton';
import ErrorBanner from './ErrorBanner';
import { isValidEmail } from '../utils/validation';
import { getErrorMessage } from '../api/errors';

/**
 * Lists group members, lets any member add someone by email, and lets the creator remove members
 * (other members may only leave).
 * `onAdd(email)` and `onRemove(member)` should return promises that reject with axios errors.
 */
export default function MemberList({ group, currentUserId, onAdd, onRemove }) {
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState('');
  const [error, setError] = useState('');
  const [adding, setAdding] = useState(false);
  const currentUserIsCreator = group.createdBy === currentUserId;

  const handleAdd = async (e) => {
    e.preventDefault();
    setError('');
    const trimmed = email.trim();
    if (!trimmed) return setEmailError('Email is required');
    if (!isValidEmail(trimmed)) return setEmailError('Enter a valid email address');
    setEmailError('');

    setAdding(true);
    try {
      await onAdd(trimmed);
      setEmail('');
    } catch (err) {
      const status = err.response?.status;
      if (status === 404) setError(`No SplitEase account uses ${trimmed}. Ask them to sign up first.`);
      else setError(getErrorMessage(err, 'Could not add member.'));
    } finally {
      setAdding(false);
    }
  };

  const handleRemove = async (member) => {
    setError('');
    try {
      await onRemove(member);
    } catch (err) {
      setError(getErrorMessage(err, 'Could not remove member.'));
    }
  };

  return (
    <div className="stack">
      <ErrorBanner message={error} onDismiss={() => setError('')} />

      <form onSubmit={handleAdd} noValidate className="inline-form">
        <div className={`field grow${emailError ? ' field-invalid' : ''}`}>
          <label htmlFor="member-email" className="sr-only">
            Member email
          </label>
          <input
            id="member-email"
            type="email"
            placeholder="Add member by email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          {emailError && <p className="field-error">{emailError}</p>}
        </div>
        <button type="submit" className="btn btn-primary" disabled={adding}>
          {adding ? 'Adding…' : 'Add'}
        </button>
      </form>

      <ul className="list">
        {group.members.map((member) => {
          const isCreator = member.id === group.createdBy;
          const isYou = member.id === currentUserId;
          // Mirrors the server: the creator can remove others; anyone else can only leave.
          const canRemove = !isCreator && (isYou || currentUserIsCreator);
          return (
            <li key={member.id} className="list-item">
              <div className="list-main">
                <div className="list-title">
                  {member.name}
                  {isYou && <span className="tag">You</span>}
                  {isCreator && <span className="tag tag-muted">Creator</span>}
                </div>
                <div className="list-meta">{member.email}</div>
              </div>
              {canRemove && (
                <ConfirmButton
                  onConfirm={() => handleRemove(member)}
                  prompt={isYou ? 'Leave group?' : 'Remove?'}
                  confirmLabel={isYou ? 'Leave' : 'Remove'}
                >
                  {isYou ? 'Leave' : 'Remove'}
                </ConfirmButton>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
