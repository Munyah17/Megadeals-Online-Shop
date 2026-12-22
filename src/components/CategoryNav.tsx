import { memo, useMemo } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { colors, pageMargin } from '../theme';
import Icon, { categoryIconName } from './Icon';
import ProductCarousel from './ProductCarousel';
import type { CategoriesMap, CategoryRef } from '../types';

const NAV_ORDER = [
  'Home & Kitchen', 'Electronics', 'Computers & Tablets', 'Cellphones & Wearables',
  'Fashion', 'Sport', 'Beauty', 'Toys', 'Automotive', 'Appliances',
  'Health', 'Garden', 'DIY', 'Camping', 'Pets', 'Office', 'Books',
  'Ladies', 'Mens', 'Kids', 'Baby',
];

interface Props {
  cats: CategoriesMap | null;
  active: CategoryRef | null;
  onSelect: (c: CategoryRef | null) => void;
}

function CategoryNav({ cats, active, onSelect }: Props) {
  const { width } = useWindowDimensions();
  const horizontalMargin = pageMargin(width);
  const items = useMemo(() => {
    if (!cats) return [];
    const flat: CategoryRef[] = [];
    for (const [vendor, vc] of Object.entries(cats))
      for (const c of vc.categories ?? []) flat.push({ vendor, id: c.id, name: c.name });
    const picked: CategoryRef[] = [];
    for (const wanted of NAV_ORDER) {
      const hit = flat.find(
        (c) => c.name.toLowerCase() === wanted.toLowerCase() && !picked.some((p) => p.name === c.name)
      );
      if (hit) picked.push(hit);
      if (picked.length >= 14) break;
    }
    return picked;
  }, [cats]);

  return (
    <View style={s.bar}>
      <ProductCarousel>
        {/* column-wrap: fills top row first, then a second row — never more than 2 */}
        <View style={[s.rows, { paddingLeft: horizontalMargin }]}>
          <Pressable onPress={() => onSelect(null)} style={[s.item, !active && s.itemActive]}>
            <Icon name="grid" size={14} color={colors.text} />
            <Text style={[s.itemText, !active && s.itemTextActive]}>All Categories</Text>
          </Pressable>
          {items.map((c) => {
            const isActive = active?.vendor === c.vendor && active?.id === c.id;
            return (
              <Pressable key={`${c.vendor}:${c.id}`} onPress={() => onSelect(c)} style={[s.item, isActive && s.itemActive]}>
                <Icon name={categoryIconName(c.name)} size={14} color={isActive ? colors.navy : colors.muted} />
                <Text style={[s.itemText, isActive && s.itemTextActive]} numberOfLines={1}>{c.name}</Text>
              </Pressable>
            );
          })}
        </View>
      </ProductCarousel>
    </View>
  );
}

export default memo(CategoryNav);

const s = StyleSheet.create({
  bar: { backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: colors.border, height: 78, flexShrink: 0, paddingRight: 4 },
  // column direction + fixed height = items wrap into a new column every 2 rows
  rows: { flexDirection: 'column', flexWrap: 'wrap', alignContent: 'flex-start', height: 78, paddingVertical: 6, gap: 4, rowGap: 6 },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 6,
  },
  itemActive: { borderBottomWidth: 2, borderBottomColor: colors.accent, borderRadius: 0 },
  itemText: { fontSize: 13, fontWeight: '600', color: colors.text },
  itemTextActive: { color: colors.navy, fontWeight: '800' },
});
