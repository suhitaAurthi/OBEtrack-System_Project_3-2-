// ProjectFiles — a project team's proposal, final report and GitHub link.
// Team members upload (PDF or Word, up to 20 MB) and set the link; the
// supervisor, coordinator and head open them. Online the files are kept on
// the server and open through a short-lived link; offline they stay on the
// phone that picked them.
import React, { useState } from 'react';
import { View, Text, StyleSheet, Linking, Platform } from 'react-native';
import { useDepartment } from '../context/DepartmentContext';
import { Button, Card, Input, Notice, Pill, C } from './ui';
import { formatSize, pickDocument } from '../utils/files';

const KINDS = [
  { key: 'proposal', label: 'Proposal report' },
  { key: 'report', label: 'Final project report' },
];
const MAX_BYTES = 20 * 1024 * 1024;

export default function ProjectFiles({ course, teamKey, files, canEdit, roll }) {
  const { uploadProjectDocument, documentUrl, setProjectGithub, online } = useDepartment();
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [editing, setEditing] = useState(false);
  const [link, setLink] = useState(files.github || '');
  const [showAll, setShowAll] = useState(false);

  const open = async (doc) => {
    setError('');
    try {
      const url = await documentUrl(doc);
      if (!url) {
        setError('This file was picked on another phone; it is only stored there in the offline demo.');
        return;
      }
      if (Platform.OS === 'web') window.open(url, '_blank');
      else await Linking.openURL(url);
    } catch (e) {
      setError(e.message || "Couldn't open the file.");
    }
  };

  const upload = async (kind) => {
    setError('');
    setOk('');
    const file = await pickDocument();
    if (!file) return;
    if (!/\.(pdf|docx?)$/i.test(file.name)) {
      setError('Upload a PDF or Word file.');
      return;
    }
    if (file.size && file.size > MAX_BYTES) {
      setError(`The file is ${formatSize(file.size)}; the limit is 20 MB.`);
      return;
    }
    setBusy(kind);
    try {
      await uploadProjectDocument(course.id, teamKey, kind, file, roll);
      setOk(`${file.name} uploaded.`);
    } catch (e) {
      setError(e.message || 'Upload failed.');
    }
    setBusy(null);
  };

  const saveLink = async () => {
    setError('');
    const url = link.trim();
    if (url && !/^https:\/\/(www\.)?github\.com\/[\w.-]+\/[\w.-]+\/?$/.test(url)) {
      setError('Use the repository address, e.g. https://github.com/owner/repo');
      return;
    }
    setBusy('github');
    try {
      await setProjectGithub(course.id, teamKey, url || null);
      setEditing(false);
    } catch (e) {
      setError(e.message || "Couldn't save the link.");
    }
    setBusy(null);
  };

  const docLine = (d) =>
    [d.name, formatSize(d.size), d.uploadedAt ? `uploaded ${d.uploadedAt.slice(0, 16)}` : '', d.uploadedBy ? `by ${d.uploadedBy}` : ''].filter(Boolean).join(' · ');
  const earlier = (files.history || []).filter((d) => d !== files.proposal && d !== files.report);

  return (
    <Card style={{ paddingVertical: 4 }}>
      {KINDS.map(({ key, label }) => {
        const d = files[key];
        return (
          <View key={key} style={s.row}>
            <View style={{ flex: 1 }}>
              <View style={s.labelRow}>
                <Text style={s.label}>{label}</Text>
                {d ? <Pill label="Submitted" color={C.green} soft={C.greenSoft} /> : <Pill label="Not submitted" color={C.amber} soft={C.amberSoft} />}
              </View>
              <Text style={s.small} numberOfLines={2}>
                {d ? docLine(d) : canEdit ? 'PDF or Word, up to 20 MB.' : 'The team has not uploaded it yet.'}
              </Text>
              <View style={s.btns}>
                {d && <Button small kind="secondary" title="Open" onPress={() => open(d)} style={{ marginRight: 8 }} />}
                {canEdit && <Button small title={d ? 'Replace' : 'Upload'} onPress={() => upload(key)} loading={busy === key} disabled={Boolean(busy)} />}
              </View>
            </View>
          </View>
        );
      })}

      <View style={[s.row, { borderBottomWidth: 0 }]}>
        <View style={{ flex: 1 }}>
          <Text style={s.label}>GitHub repository</Text>
          {editing ? (
            <>
              <Input value={link} onChangeText={setLink} placeholder="https://github.com/owner/repo" autoCapitalize="none" keyboardType="url" style={{ marginTop: 6 }} />
              <View style={s.btns}>
                <Button small kind="secondary" title="Cancel" onPress={() => { setEditing(false); setLink(files.github || ''); }} style={{ marginRight: 8 }} />
                <Button small title="Save link" onPress={saveLink} loading={busy === 'github'} />
              </View>
            </>
          ) : (
            <>
              <Text style={s.small} numberOfLines={1}>
                {files.github ? files.github.replace('https://', '') : 'No repository linked yet'}
              </Text>
              <View style={s.btns}>
                {files.github && <Button small kind="secondary" title="Open" onPress={() => Linking.openURL(files.github).catch(() => {})} style={{ marginRight: 8 }} />}
                {canEdit && <Button small kind="secondary" title={files.github ? 'Change' : 'Add link'} onPress={() => setEditing(true)} />}
              </View>
            </>
          )}
        </View>
      </View>

      {earlier.length > 0 && (
        <View style={s.history}>
          <Button small kind="ghost" title={showAll ? 'Hide earlier uploads' : `Earlier uploads (${earlier.length})`} onPress={() => setShowAll(!showAll)} style={{ alignSelf: 'flex-start' }} />
          {showAll &&
            earlier.map((d) => (
              <View key={d.id} style={s.histRow}>
                <Text style={[s.small, { flex: 1 }]} numberOfLines={1}>
                  {d.kind === 'proposal' ? 'Proposal' : 'Report'} · {docLine(d)}
                </Text>
                <Button small kind="ghost" title="Open" onPress={() => open(d)} />
              </View>
            ))}
        </View>
      )}

      {!!error && <Notice kind="error" style={{ marginTop: 8 }}>{error}</Notice>}
      {!!ok && <Notice kind="ok" style={{ marginTop: 8 }}>{ok}</Notice>}
      {!online && canEdit && <Text style={s.note}>Offline demo: files stay on this phone. With the server set up they are stored there and your supervisor can open them.</Text>}
    </Card>
  );
}

const s = StyleSheet.create({
  row: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.line },
  labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  label: { fontSize: 14, fontWeight: '700', color: C.ink },
  small: { fontSize: 12, color: C.muted, marginTop: 3 },
  btns: { flexDirection: 'row', marginTop: 8 },
  history: { paddingVertical: 6, borderTopWidth: 1, borderTopColor: C.line },
  histRow: { flexDirection: 'row', alignItems: 'center' },
  note: { fontSize: 11, color: C.faint, marginTop: 8, marginBottom: 6 },
});
