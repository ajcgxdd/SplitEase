import ConfirmButton from './ConfirmButton';
import EmptyState from './EmptyState';
import { formatPaise } from '../utils/money';
import { displayName, formatDate } from '../utils/format';

function splitSummary(expense, currentUserId) {
  const count = expense.splits.length;
  const people = count === 1 ? displayName(expense.splits[0].user, currentUserId) : `${count} people`;
  return expense.splitType === 'equal' ? `Split equally between ${people}` : `Exact split between ${people}`;
}

export default function ExpenseList({ expenses, currentUserId, onEdit, onDelete }) {
  if (expenses.length === 0) {
    return <EmptyState title="No expenses yet — add the first one." />;
  }

  return (
    <ul className="list">
      {expenses.map((expense) => {
        const yourShare = expense.splits.find((s) => s.user.id === currentUserId)?.amount;
        return (
          <li key={expense.id} className="list-item">
            <div className="list-main">
              <div className="list-title">{expense.description}</div>
              <div className="list-meta">
                {formatDate(expense.date)} · Paid by {displayName(expense.paidBy, currentUserId)}
              </div>
              <div className="list-meta">
                {splitSummary(expense, currentUserId)}
                {yourShare !== undefined && ` · your share ${formatPaise(yourShare)}`}
              </div>
            </div>
            <div className="list-side">
              <div className="amount">{formatPaise(expense.amount)}</div>
              <div className="list-actions">
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => onEdit(expense)}>
                  Edit
                </button>
                <ConfirmButton onConfirm={() => onDelete(expense)} prompt="Delete expense?">
                  Delete
                </ConfirmButton>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
