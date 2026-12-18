import { formatPaise } from '../utils/money';
import { displayName } from '../utils/format';

/** Suggested payments that would settle every balance in the group. */
export default function SettleUpList({ suggestions, currentUserId, onRecord }) {
  if (suggestions.length === 0) {
    return <p className="muted">Everyone is settled up. Nothing to pay.</p>;
  }

  return (
    <ul className="list">
      {suggestions.map((s) => (
        <li key={`${s.from.id}-${s.to.id}`} className="list-item">
          <div className="list-main">
            <div className="list-title">
              {displayName(s.from, currentUserId)} {s.from.id === currentUserId ? 'pay' : 'pays'}{' '}
              {displayName(s.to, currentUserId)}
            </div>
          </div>
          <div className="list-side">
            <div className="amount">{formatPaise(s.amount)}</div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => onRecord(s)}>
              Record payment
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
}
