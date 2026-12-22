import { memo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, VENDOR_FALLBACK_META } from '../theme';
import type { VendorMetaMap, VendorStatus } from '../types';

const STATUS_COLOR: Record<string, string> = {
  ok: colors.success,
  demo: colors.warn,
  error: colors.danger,
  off: '#b6c2cf',
};

interface ChipProps {
  id: string;
  meta: VendorMetaMap | null;
  status: Record<string, VendorStatus> | null;
  selected: boolean;
  onToggle: (id: string) => void;
}

function VendorChip({ id, meta, status, selected, onToggle }: ChipProps) {
  const m = meta?.[id] || VENDOR_FALLBACK_META[id] || { name: id, color: colors.muted };
  const st = status?.[id];
  const dot = st ? (st.ok ? 'ok' : st.demo ? 'demo' : 'error') : 'off';
  return (
    <Pressable
      onPress={() => onToggle(id)}
      style={[s.chip, selected && { backgroundColor: m.color, borderColor: m.color }]}
    >
      <View style={[s.dot, { backgroundColor: STATUS_COLOR[dot] }]} />
      <Text style={[s.chipText, selected && s.chipTextSel]}>{m.name}</Text>
    </Pressable>
  );
}

interface Props {
  meta: VendorMetaMap | null;
  status: Record<string, VendorStatus> | null;
  selected: string[];
  onToggle: (id: string) => void;
}

export default memo(function VendorChips({ meta, status, selected, onToggle }: Props) {
  const ids = Object.keys(meta || VENDOR_FALLBACK_META);
  const all = selected.length === 0;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.row}>
      <Pressable onPress={() => onToggle('__all')} style={[s.chip, all && s.chipAllSel]}>
        <Text style={[s.chipText, all && s.chipTextSel]}>All vendors</Text>
      </Pressable>
      {ids.map((id) => (
        <VendorChip key={id} id={id} meta={meta} status={status} selected={selected.includes(id)} onToggle={onToggle} />
      ))}
    </ScrollView>
  );
});

const s = StyleSheet.create({
  row: { gap: 8, paddingVertical: 4 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  chipAllSel: { backgroundColor: colors.navy, borderColor: colors.navy },
  chipText: { color: colors.text, fontWeight: '600', fontSize: 13 },
  chipTextSel: { color: '#fff' },
  dot: { width: 8, height: 8, borderRadius: 4 },
});
