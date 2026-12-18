import EmptyState from './EmptyState';
import { formatPaise } from '../utils/money';
import { displayName } from '../utils/format';

function describeNet(net) {
  if (net > 0) return { text: `gets back ${formatPaise(net)}`, tone: 'positive' };
  if (net < 0) return { text: `owes ${formatPaise(-net)}`, tone: 'negative' };
  return { text: 'settled up', tone: 'neutral' };
}

export default function BalanceList({ balances, currentUserId }) {
  if (balances.length === 0) {
    return <EmptyState title="No balances to show yet." />;
  }

  return (
    <ul className="list">
      {balances.map(({ user, paid, share, net }) => {
        const { text, tone } = describeNet(net);
        return (
          <li key={user.id} className="list-item">
            <div className="list-main">
              <div className="list-title">{displayName(user, currentUserId)}</div>
              <div className="list-meta">
                Paid {formatPaise(paid)} · Share {formatPaise(share)}
              </div>
            </div>
            <div className={`balance ${tone}`}>{text}</div>
          </li>
        );
      })}
    </ul>
  );
}
