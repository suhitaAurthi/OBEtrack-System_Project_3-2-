// PullRefresh — swipe down on a page to load the latest data from the server
// (changes made on the web or another phone show up without logging out).
// usePullToRefresh() gives the RefreshControl for a ScrollView / FlatList /
// SectionList, or nothing in the offline demo (there is no server to ask).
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
      // the sync banner already says the server couldn't be reached
    }
    setRefreshing(false);
  }, [reload]);
  if (!online) return undefined;
  return <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.blue} colors={[C.blue]} />;
}
