import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme';
import Icon from './Icon';
import ProductCard from './ProductCard';
import ProductCarousel from './ProductCarousel';
import type { Product, VendorMetaMap } from '../types';

interface Props {
  products: Product[];
  currency: 'USD' | 'ZAR';
  vendorMeta: VendorMetaMap | null;
  onViewAll: () => void;
}

function DealsRow({ products, currency, vendorMeta, onViewAll }: Props) {
  const deals = products
    .filter((p) => (p.discountPercent ?? 0) > 0 || (p.listPriceZAR ?? 0) > (p.priceZAR ?? Infinity))
    .sort((a, b) => (b.discountPercent ?? 0) - (a.discountPercent ?? 0))
    .slice(0, 14);
  if (!deals.length) return null;

  return (
    <View style={s.wrap}>
      <View style={s.head}>
        <View style={s.titleRow}>
          <Icon name="zap" size={19} color={colors.accent} />
          <Text style={s.h}> Top Deals</Text>
          <Text style={s.sub}>  Real savings on popular products.</Text>
        </View>
        <Pressable onPress={onViewAll}><Text style={s.viewAll}>View All Deals →</Text></Pressable>
      </View>
      <ProductCarousel>
        {deals.map((p) => (
          <ProductCard key={p.id} item={p} currency={currency} vendorMeta={vendorMeta} width={185} />
        ))}
      </ProductCarousel>
    </View>
  );
}

export default memo(DealsRow);

const s = StyleSheet.create({
  wrap: { marginTop: 28 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 12 },
  titleRow: { flexDirection: 'row', alignItems: 'baseline' },
  h: { fontSize: 20, fontWeight: '900', color: colors.text, letterSpacing: -0.3 },
  sub: { fontSize: 12.5, color: colors.muted },
  viewAll: { fontSize: 12.5, fontWeight: '700', color: colors.muted },
});
