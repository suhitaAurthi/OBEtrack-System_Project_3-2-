// DutiesScreen.js
// Coordinator's Duties tab.
import React, { useEffect, useState } from 'react';
import { useAdmin } from '../../context/AdminContext';
import DutiesView, { AddDutySheet } from '../../components/DutiesView';
import { Screen, PageHeader, Button } from '../../components/headUi';

export default function DutiesScreen({ route }) {
  const { duties } = useAdmin();
  const [adding, setAdding] = useState(false);
  const vacant = duties.filter((d) => !d.teacherId).length;

  useEffect(() => {
    if (route?.params?.add) setAdding(true);
  }, [route?.params]);

  return (
    <Screen>
      <PageHeader
        title="Duties"
        subtitle={`${duties.length} duties, ${vacant} vacant. Changes go to the head for approval.`}
        right={<Button small icon="plus" label="Add duty" onPress={() => setAdding(true)} />}
      />
      <DutiesView onAdd={() => setAdding(true)} />
      <AddDutySheet visible={adding} onClose={() => setAdding(false)} />
    </Screen>
  );
}
