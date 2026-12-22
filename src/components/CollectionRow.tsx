import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme';
import ProductCard from './ProductCard';
import ProductCarousel from './ProductCarousel';
import type { CategoryRef, Product, VendorMetaMap } from '../types';

export interface Collection {
  title: string;
  category: CategoryRef;
  products: Product[];
}

interface Props {
  collection: Collection;
  currency: 'USD' | 'ZAR';
  vendorMeta: VendorMetaMap | null;
  onViewAll: (c: CategoryRef) => void;
}

function CollectionRow({ collection, currency, vendorMeta, onViewAll }: Props) {
  if (!collection.products.length) return null;
  return (
    <View style={s.wrap}>
      <View style={s.head}>
        <Text style={s.h}>{collection.title}</Text>
        <Pressable onPress={() => onViewAll(collection.category)}>
          <Text style={s.viewAll}>View All →</Text>
        </Pressable>
      </View>
      <ProductCarousel>
        {collection.products.slice(0, 12).map((p) => (
          <ProductCard key={p.id} item={p} currency={currency} vendorMeta={vendorMeta} width={185} />
        ))}
      </ProductCarousel>
    </View>
  );
}

export default memo(CollectionRow);

const s = StyleSheet.create({
  wrap: { marginTop: 28 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 12 },
  h: { fontSize: 18, fontWeight: '900', color: colors.text, letterSpacing: -0.3 },
  viewAll: { fontSize: 12.5, fontWeight: '700', color: colors.muted },
});
