import { memo, useCallback, useState } from 'react';
import { Image, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, VENDOR_FALLBACK_META } from '../theme';
import { useCart } from '../state/cart';
import Icon from './Icon';
import type { Product, VendorMetaMap } from '../types';

const zar = new Intl.NumberFormat('en-ZA', { style: 'currency', currency: 'ZAR', maximumFractionDigits: 2 });
const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

interface Props {
  item: Product;
  currency: 'USD' | 'ZAR';
  vendorMeta: VendorMetaMap | null;
  width?: number;
}

function ProductCard({ item, currency, vendorMeta, width }: Props) {
  const { add } = useCart();
  const [added, setAdded] = useState(false);
  const meta = vendorMeta?.[item.vendor] || VENDOR_FALLBACK_META[item.vendor] || { name: item.vendor, color: colors.muted };

  const open = useCallback(() => {
    if (item.url) Linking.openURL(item.url);
  }, [item.url]);

  const onAdd = useCallback(() => {
    add(item);
    setAdded(true);
    setTimeout(() => setAdded(false), 1200);
  }, [add, item]);

  const fmt = (usdV?: number | null, zarV?: number | null) =>
    currency === 'USD' && usdV != null ? usd.format(usdV) : zarV != null ? zar.format(zarV) : null;

  const price = fmt(item.priceUSD, item.priceZAR) ?? '—';
  const listPrice = fmt(item.listPriceUSD, item.listPriceZAR);
  const alt =
    currency === 'USD' && item.priceZAR != null
      ? zar.format(item.priceZAR)
      : item.priceUSD != null
        ? usd.format(item.priceUSD)
        : null;
  const pct =
    item.discountPercent ??
    (item.listPriceZAR && item.priceZAR ? Math.round((1 - item.priceZAR / item.listPriceZAR) * 100) : null);

  return (
    <View style={[s.card, width ? { width } : null]}>
      <Pressable onPress={open} style={s.imgBox}>
        {item.image ? (
          <Image source={{ uri: item.image }} style={s.img} resizeMode="contain" />
        ) : (
          <View style={s.imgFallback}>
            <Text style={s.imgFallbackText}>{(meta.name || item.vendor).slice(0, 2).toUpperCase()}</Text>
          </View>
        )}
        {pct && pct > 0 ? (
          <View style={s.discount}><Text style={s.discountText}>-{pct}%</Text></View>
        ) : null}
        {item.demo ? (
          <View style={s.demoBadge}><Text style={s.demoText}>demo</Text></View>
        ) : null}
      </Pressable>

      <View style={s.body}>
        <View style={s.metaRow}>
          <View style={[s.vendorPill, { backgroundColor: meta.color }]}>
            <Text style={s.vendorText}>{meta.name}</Text>
          </View>
          {item.rating != null ? (
            <Text style={s.rating}>★ {Number(item.rating).toFixed(1)}</Text>
          ) : null}
        </View>
        <Pressable onPress={open}>
          <Text numberOfLines={2} style={s.title}>{item.title}</Text>
        </Pressable>
        <View style={s.priceRow}>
          <Text style={s.price}>{price}</Text>
          {listPrice ? <Text style={s.was}>{listPrice}</Text> : null}
          {item.markupPercent ? <Text style={s.markup}>+{item.markupPercent}%</Text> : null}
        </View>
        {alt ? <Text style={s.alt}>{alt}</Text> : null}
      </View>

      <Pressable onPress={onAdd} style={[s.cartBtn, added && s.cartBtnAdded]}>
        {added ? (
          <Text style={[s.cartBtnText, { color: '#fff' }]}>✓ Added</Text>
        ) : (
          <>
            <Icon name="cart" size={14} color={colors.navyDark} strokeWidth={2.2} />
            <Text style={s.cartBtnText}>Add to Cart</Text>
          </>
        )}
      </Pressable>
    </View>
  );
}

export default memo(ProductCard);

const s = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  imgBox: { height: 150, backgroundColor: '#fff', justifyContent: 'center' },
  img: { width: '100%', height: '100%' },
  imgFallback: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  imgFallbackText: { fontSize: 28, fontWeight: '800', color: colors.border },
  discount: {
    position: 'absolute', top: 8, left: 8,
    backgroundColor: colors.price, borderRadius: 6,
    paddingHorizontal: 7, paddingVertical: 3,
  },
  discountText: { color: '#fff', fontSize: 11, fontWeight: '900' },
  demoBadge: { position: 'absolute', top: 8, right: 8, backgroundColor: colors.warn, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  demoText: { color: '#fff', fontSize: 10, fontWeight: '700' },
  body: { padding: 10, gap: 5, flex: 1 },
  metaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  vendorPill: { alignSelf: 'flex-start', borderRadius: 5, paddingHorizontal: 6, paddingVertical: 2 },
  vendorText: { color: '#fff', fontSize: 9.5, fontWeight: '800', letterSpacing: 0.4 },
  rating: { fontSize: 11, color: colors.warn, fontWeight: '700' },
  title: { fontSize: 13, fontWeight: '600', color: colors.text, lineHeight: 17.5, minHeight: 35 },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 7, flexWrap: 'wrap' },
  price: { fontSize: 17, fontWeight: '900', color: colors.price },
  was: { fontSize: 12, color: colors.muted, textDecorationLine: 'line-through' },
  markup: { fontSize: 10, color: colors.success, fontWeight: '700' },
  alt: { fontSize: 11, color: colors.muted },
  cartBtn: {
    backgroundColor: colors.accent,
    marginHorizontal: 10,
    marginBottom: 10,
    marginTop: 4,
    borderRadius: 8,
    paddingVertical: 9,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 7,
  },
  cartBtnAdded: { backgroundColor: colors.success },
  cartBtnText: { color: colors.navyDark, fontWeight: '900', fontSize: 13 },
});
