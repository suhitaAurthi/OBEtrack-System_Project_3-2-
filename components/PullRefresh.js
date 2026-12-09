import React, { useCallback, useState } from 'react';
import { RefreshControl } from 'react-native';
import { useDepartment } from '../context/DepartmentContext';
import { C } from '../theme';

export function usePullToRefresh() {
  const { online, reload } = useDepartment();
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await reload();
    } catch (e) {
    }
    setRefreshing(false);
  }, [reload]);
  if (!online) return undefined;
  return <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.blue} colors={[C.blue]} />;
}
