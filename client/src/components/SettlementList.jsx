import ConfirmButton from './ConfirmButton';
import EmptyState from './EmptyState';
import { formatPaise } from '../utils/money';
import { displayName, formatDate } from '../utils/format';

export default function SettlementList({ settlements, currentUserId, onDelete }) {
  if (settlements.length === 0) {
    return <EmptyState title="No payments recorded yet." />;
  }

  return (
    <ul className="list">
      {settlements.map((s) => (
        <li key={s.id} className="list-item">
          <div className="list-main">
            <div className="list-title">
              {displayName(s.from, currentUserId)} → {displayName(s.to, currentUserId)}
            </div>
            <div className="list-meta">
              {formatDate(s.date)}
              {s.note && ` · ${s.note}`}
            </div>
          </div>
          <div className="list-side">
            <div className="amount">{formatPaise(s.amount)}</div>
            <ConfirmButton onConfirm={() => onDelete(s)} prompt="Delete payment?">
              Delete
            </ConfirmButton>
          </div>
        </li>
      ))}
    </ul>
  );
}
