import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme';
import Icon, { type IconName } from './Icon';

const ITEMS: { icon: IconName; title: string; sub: string }[] = [
  { icon: 'truck', title: 'Fast Delivery', sub: 'Across Zimbabwe' },
  { icon: 'shield', title: 'Secure Payments', sub: 'Multiple Options' },
  { icon: 'packageReturn', title: 'Easy Returns', sub: 'Hassle Free' },
  { icon: 'headphones', title: 'Customer Support', sub: "We're Here to Help" },
];

function BenefitsStrip() {
  return (
    <View style={s.row}>
      {/* benefits card — white, 4 columns */}
      <View style={s.benefits}>
        {ITEMS.map((it) => (
          <View key={it.title} style={s.item}>
            <Icon name={it.icon} size={22} color={colors.navy} strokeWidth={1.7} />
            <View>
              <Text style={s.title}>{it.title}</Text>
              <Text style={s.sub}>{it.sub}</Text>
            </View>
          </View>
        ))}
      </View>

      {/* seller CTA card — navy */}
      <View style={s.seller}>
        <View style={s.sellerLeft}>
          <Icon name="store" size={24} color={colors.accent} strokeWidth={1.7} />
          <View>
            <Text style={s.sellerTitle}>Become a Seller on Megadeals Online</Text>
            <Text style={s.sellerSub}>Reach thousands of customers across Zimbabwe</Text>
          </View>
        </View>
        <Pressable style={s.sellerBtn}>
          <Text style={s.sellerBtnText}>Get Started →</Text>
        </Pressable>
      </View>
    </View>
  );
}

export default memo(BenefitsStrip);

const s = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  benefits: {
    flex: 2.2,
    minWidth: 420,
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 14,
    paddingHorizontal: 10,
  },
  item: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  title: { color: colors.text, fontSize: 12.5, fontWeight: '800' },
  sub: { color: colors.muted, fontSize: 10.5, marginTop: 1 },
  seller: {
    flex: 1,
    minWidth: 300,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    backgroundColor: colors.navy,
    borderRadius: 10,
    paddingVertical: 14,
    paddingHorizontal: 18,
  },
  sellerLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flexShrink: 1 },
  sellerTitle: { color: '#fff', fontSize: 13.5, fontWeight: '800' },
  sellerSub: { color: '#9AA2C5', fontSize: 10.5, marginTop: 2 },
  sellerBtn: {
    backgroundColor: colors.accent,
    borderRadius: 6,
    paddingHorizontal: 16,
    paddingVertical: 9,
    flexShrink: 0,
  },
  sellerBtnText: { color: colors.navyDark, fontWeight: '800', fontSize: 12.5 },
});
