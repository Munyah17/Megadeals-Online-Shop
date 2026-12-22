import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { colors, VENDOR_FALLBACK_META } from '../theme';
import type { AppConfig } from '../types';

function NumberField({ label, value, onChange, suffix }: {
  label: string; value: string; onChange: (t: string) => void; suffix?: string;
}) {
  return (
    <View style={s.field}>
      <Text style={s.label}>{label}</Text>
      <View style={s.inputRow}>
        <TextInput
          style={s.input}
          value={value}
          onChangeText={onChange}
          keyboardType="decimal-pad"
          placeholder="0"
        />
        {suffix ? <Text style={s.suffix}>{suffix}</Text> : null}
      </View>
    </View>
  );
}

interface Props {
  visible: boolean;
  onClose: () => void;
  config: AppConfig | null;
  onSave: (patch: Partial<AppConfig>) => Promise<void> | void;
}

export default function SettingsSheet({ visible, onClose, config, onSave }: Props) {
  const [rate, setRate] = useState('');
  const [markup, setMarkup] = useState('');
  const [perVendor, setPerVendor] = useState<Record<string, string>>({});
  const [vendors, setVendors] = useState<Record<string, boolean>>({});
  const [demo, setDemo] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible || !config) return;
    setRate(String(config.zarToUsd ?? ''));
    setMarkup(String(config.markupPercent ?? ''));
    setPerVendor(Object.fromEntries(Object.entries(config.vendorMarkups || {}).map(([k, v]) => [k, String(v)])));
    setVendors(Object.fromEntries(Object.entries(config.vendors || {}).map(([k, v]) => [k, v.enabled])));
    setDemo(!!config.demoFallback);
  }, [visible, config]);

  const save = async () => {
    setSaving(true);
    try {
      const vendorMarkups: Record<string, number> = {};
      for (const [k, v] of Object.entries(perVendor)) if (v !== '' && !isNaN(Number(v))) vendorMarkups[k] = Number(v);
      await onSave({
        zarToUsd: Number(rate),
        markupPercent: Number(markup),
        vendorMarkups,
        vendors: Object.fromEntries(Object.entries(vendors).map(([k, v]) => [k, { enabled: v }])),
        demoFallback: demo,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const vendorIds = Object.keys(config?.vendorMeta || VENDOR_FALLBACK_META);
  const meta = config?.vendorMeta || VENDOR_FALLBACK_META;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={s.backdrop}>
        <View style={s.sheet}>
          <View style={s.header}>
            <Text style={s.title}>Pricing & vendors</Text>
            <Pressable onPress={onClose}><Text style={s.close}>✕</Text></Pressable>
          </View>
          <ScrollView style={s.scroll}>
            <NumberField label="Exchange rate (ZAR per $1)" value={rate} onChange={setRate} suffix="ZAR/USD" />
            <NumberField label="Global markup" value={markup} onChange={setMarkup} suffix="%" />
            <Text style={s.section}>Per-vendor markup override (%)</Text>
            {vendorIds.map((id) => (
              <View key={id} style={s.vendorRow}>
                <Text style={s.vendorName}>{meta[id]?.name || id}</Text>
                <TextInput
                  style={[s.input, { width: 70, textAlign: 'right' }]}
                  value={perVendor[id] ?? ''}
                  onChangeText={(t) => setPerVendor((p) => ({ ...p, [id]: t }))}
                  keyboardType="decimal-pad"
                  placeholder={markup || '0'}
                />
              </View>
            ))}
            <Text style={s.section}>Vendors</Text>
            {vendorIds.map((id) => (
              <View key={id} style={s.vendorRow}>
                <Text style={s.vendorName}>{meta[id]?.name || id}</Text>
                <Switch value={vendors[id] ?? true} onValueChange={(v) => setVendors((p) => ({ ...p, [id]: v }))} />
              </View>
            ))}
            <View style={s.vendorRow}>
              <Text style={s.vendorName}>Demo fallback when a vendor is down</Text>
              <Switch value={demo} onValueChange={setDemo} />
            </View>
          </ScrollView>
          <Pressable onPress={save} disabled={saving} style={[s.save, saving && { opacity: 0.6 }]}>
            <Text style={s.saveText}>{saving ? 'Saving…' : 'Save & refresh'}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,.45)', alignItems: 'center', justifyContent: 'center', padding: 16 },
  sheet: { width: '100%', maxWidth: 420, maxHeight: '88%', backgroundColor: colors.card, borderRadius: 18, padding: 18 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  title: { fontSize: 17, fontWeight: '800', color: colors.text },
  close: { fontSize: 18, color: colors.muted, padding: 4 },
  scroll: { flexGrow: 0 },
  field: { marginBottom: 12 },
  label: { fontSize: 13, fontWeight: '600', color: colors.text, marginBottom: 6 },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: {
    flex: 1, borderWidth: 1, borderColor: colors.border, borderRadius: 10,
    paddingHorizontal: 12, paddingVertical: 9, fontSize: 15, color: colors.text,
    // @ts-ignore RN-web
    outlineStyle: 'none',
  },
  suffix: { color: colors.muted, fontSize: 12, width: 58 },
  section: { marginTop: 14, marginBottom: 8, fontSize: 12, fontWeight: '800', color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.6 },
  vendorRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 7 },
  vendorName: { fontSize: 14, color: colors.text, fontWeight: '600' },
  hint: { fontSize: 11.5, color: colors.muted, marginBottom: 6, lineHeight: 16 },
  save: { marginTop: 14, backgroundColor: colors.accent, borderRadius: 12, alignItems: 'center', paddingVertical: 13 },
  saveText: { color: colors.navyDark, fontWeight: '800', fontSize: 15 },
});
