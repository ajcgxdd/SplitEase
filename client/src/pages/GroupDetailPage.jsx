import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useGroupData } from '../hooks/useGroupData';
import { addMember, deleteGroup, removeMember } from '../api/groups';
import { createExpense, deleteExpense, updateExpense } from '../api/expenses';
import { createSettlement, deleteSettlement } from '../api/settlements';
import { getErrorMessage } from '../api/errors';
import { formatPaise } from '../utils/money';
import BalanceList from '../components/BalanceList';
import ConfirmButton from '../components/ConfirmButton';
import ErrorBanner from '../components/ErrorBanner';
import ExpenseForm from '../components/ExpenseForm';
import ExpenseList from '../components/ExpenseList';
import MemberList from '../components/MemberList';
import Modal from '../components/Modal';
import SettleUpList from '../components/SettleUpList';
import SettlementForm from '../components/SettlementForm';
import SettlementList from '../components/SettlementList';
import Spinner from '../components/Spinner';
import NotFoundPage from './NotFoundPage';

const TABS = [
  { id: 'expenses', label: 'Expenses' },
  { id: 'balances', label: 'Balances' },
  { id: 'settlements', label: 'Settlements' },
  { id: 'members', label: 'Members' },
];

function YourBalance({ balances, userId }) {
  const net = balances.find((b) => b.user.id === userId)?.net ?? 0;
  if (net > 0) return <span className="balance positive">You get back {formatPaise(net)}</span>;
  if (net < 0) return <span className="balance negative">You owe {formatPaise(-net)}</span>;
  return <span className="balance neutral">You are settled up</span>;
}

export default function GroupDetailPage() {
  const { groupId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const data = useGroupData(groupId);
  const { group, expenses, balances, suggestedSettlements, settlements, refresh } = data;

  // modal: null | { kind: 'expense', expense? } | { kind: 'settlement', initial? }
  const [modal, setModal] = useState(null);
  const [actionError, setActionError] = useState('');

  const activeTab = TABS.some((t) => t.id === searchParams.get('tab')) ? searchParams.get('tab') : 'expenses';
  const selectTab = (id) => setSearchParams(id === 'expenses' ? {} : { tab: id }, { replace: true });
  const closeModal = () => setModal(null);

  if (data.loading) return <Spinner label="Loading group…" />;
  if (data.notFound) return <NotFoundPage message="This group doesn't exist or you are not a member of it." />;
  if (!group) {
    return (
      <div className="container page">
        <ErrorBanner message={data.error} />
        <button type="button" className="btn btn-secondary" onClick={refresh}>
          Try again
        </button>
      </div>
    );
  }

  /** Run a mutation, then refresh all group data. Errors go to the page-level banner. */
  const runAction = async (action, fallback) => {
    setActionError('');
    try {
      await action();
      await refresh();
    } catch (err) {
      setActionError(getErrorMessage(err, fallback));
    }
  };

  const handleSaveExpense = async (payload) => {
    if (modal.expense) await updateExpense(groupId, modal.expense.id, payload);
    else await createExpense(groupId, payload);
    closeModal();
    await refresh();
  };

  const handleSaveSettlement = async (payload) => {
    await createSettlement(groupId, payload);
    closeModal();
    await refresh();
  };

  // Member actions rethrow so MemberList can show its own contextual messages.
  const handleAddMember = async (email) => {
    data.setGroup(await addMember(groupId, email));
    await refresh();
  };

  const handleRemoveMember = async (member) => {
    await removeMember(groupId, member.id);
    if (member.id === user.id) {
      navigate('/groups', { replace: true });
      return;
    }
    await refresh();
  };

  const handleDeleteGroup = async () => {
    setActionError('');
    try {
      await deleteGroup(groupId);
      navigate('/groups', { replace: true });
    } catch (err) {
      setActionError(getErrorMessage(err, 'Could not delete the group.'));
    }
  };

  const isCreator = group.createdBy === user.id;
  const canAddExpense = group.members.length > 0;
  const canSettle = group.members.length > 1;

  return (
    <div className="container page">
      <Link to="/groups" className="back-link">
        ← All groups
      </Link>

      <div className="page-header">
        <div>
          <h1>{group.name}</h1>
          {group.description && <p className="muted">{group.description}</p>}
          <p className="group-summary">
            {group.members.length} {group.members.length === 1 ? 'member' : 'members'} ·{' '}
            <YourBalance balances={balances} userId={user.id} />
          </p>
        </div>
        <div className="header-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setModal({ kind: 'settlement' })}
            disabled={!canSettle}
            title={canSettle ? undefined : 'Add another member to record payments'}
          >
            Record payment
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setModal({ kind: 'expense' })}
            disabled={!canAddExpense}
          >
            Add expense
          </button>
        </div>
      </div>

      <ErrorBanner message={data.error} />
      <ErrorBanner message={actionError} onDismiss={() => setActionError('')} />

      <nav className="tabs" role="tablist">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            className={activeTab === tab.id ? 'tab active' : 'tab'}
            onClick={() => selectTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      <section className="tab-panel" role="tabpanel">
        {activeTab === 'expenses' && (
          <ExpenseList
            expenses={expenses}
            currentUserId={user.id}
            onEdit={(expense) => setModal({ kind: 'expense', expense })}
            onDelete={(expense) => runAction(() => deleteExpense(groupId, expense.id), 'Could not delete the expense.')}
          />
        )}

        {activeTab === 'balances' && (
          <div className="stack-lg">
            <div>
              <h2 className="section-title">Net balances</h2>
              <BalanceList balances={balances} currentUserId={user.id} />
            </div>
            <div>
              <h2 className="section-title">Suggested payments</h2>
              <SettleUpList
                suggestions={suggestedSettlements}
                currentUserId={user.id}
                onRecord={(s) =>
                  setModal({ kind: 'settlement', initial: { from: s.from.id, to: s.to.id, amount: s.amount } })
                }
              />
            </div>
          </div>
        )}

        {activeTab === 'settlements' && (
          <SettlementList
            settlements={settlements}
            currentUserId={user.id}
            onDelete={(s) => runAction(() => deleteSettlement(groupId, s.id), 'Could not delete the payment.')}
          />
        )}

        {activeTab === 'members' && (
          <div className="stack-lg">
            <MemberList
              group={group}
              currentUserId={user.id}
              onAdd={handleAddMember}
              onRemove={handleRemoveMember}
            />
            {isCreator && (
              <div className="danger-zone">
                <div>
                  <h2 className="section-title">Delete group</h2>
                  <p className="muted">Removes the group with all its expenses and payments. This cannot be undone.</p>
                </div>
                <ConfirmButton
                  className="btn btn-danger"
                  onConfirm={handleDeleteGroup}
                  prompt="Delete this group?"
                  confirmLabel="Delete group"
                >
                  Delete group
                </ConfirmButton>
              </div>
            )}
          </div>
        )}
      </section>

      {modal?.kind === 'expense' && (
        <Modal title={modal.expense ? 'Edit expense' : 'Add expense'} onClose={closeModal}>
          <ExpenseForm
            members={group.members}
            currentUserId={user.id}
            expense={modal.expense}
            onSubmit={handleSaveExpense}
            onCancel={closeModal}
          />
        </Modal>
      )}

      {modal?.kind === 'settlement' && (
        <Modal title="Record a payment" onClose={closeModal}>
          <SettlementForm
            members={group.members}
            currentUserId={user.id}
            initial={modal.initial}
            onSubmit={handleSaveSettlement}
            onCancel={closeModal}
          />
        </Modal>
      )}
    </div>
  );
}
