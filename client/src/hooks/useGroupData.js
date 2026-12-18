import { useCallback, useEffect, useState } from 'react';
import { getGroup, getBalances } from '../api/groups';
import { listExpenses } from '../api/expenses';
import { listSettlements } from '../api/settlements';
import { getErrorMessage } from '../api/errors';

const EMPTY_BALANCES = { balances: [], suggestedSettlements: [] };

/**
 * Loads everything the group detail page needs in parallel.
 * `refresh()` re-fetches without blanking the page (no full-screen spinner).
 */
export function useGroupData(groupId) {
  const [group, setGroup] = useState(null);
  const [expenses, setExpenses] = useState([]);
  const [balanceData, setBalanceData] = useState(EMPTY_BALANCES);
  const [settlements, setSettlements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notFound, setNotFound] = useState(false);

  const load = useCallback(async () => {
    try {
      const [g, e, b, s] = await Promise.all([
        getGroup(groupId),
        listExpenses(groupId),
        getBalances(groupId),
        listSettlements(groupId),
      ]);
      setGroup(g);
      setExpenses(e);
      setBalanceData(b);
      setSettlements(s);
      setError('');
    } catch (err) {
      const status = err.response?.status;
      if (status === 404 || status === 403) setNotFound(true);
      setError(getErrorMessage(err, 'Could not load this group.'));
    } finally {
      setLoading(false);
    }
  }, [groupId]);

  useEffect(() => {
    setLoading(true);
    setNotFound(false);
    load();
  }, [load]);

  return {
    group,
    setGroup,
    expenses,
    balances: balanceData.balances,
    suggestedSettlements: balanceData.suggestedSettlements,
    settlements,
    loading,
    error,
    notFound,
    refresh: load,
  };
}
