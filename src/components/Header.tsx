import { memo } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { colors } from '../theme';
import { useCart } from '../state/cart';
import SearchBar from './SearchBar';
import Icon from './Icon';

interface Props {
  query: string;
  onQueryChange: (t: string) => void;
  onSubmit: (q: string) => void;
  currency: 'USD' | 'ZAR';
  onToggleCurrency: () => void;
  onOpenSettings: () => void;
  onLogoPress: () => void;
}

function Header({ query, onQueryChange, onSubmit, currency, onToggleCurrency, onOpenSettings, onLogoPress }: Props) {
  const { count } = useCart();
  const { width } = useWindowDimensions();
  const isMobile = width < 768;

  return (
    <View>
      {/* thin promo strip */}
      <View style={s.strip}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Icon name="zap" size={12} color={colors.accent} />
          <Text style={s.stripText}>Live prices from SA's biggest stores</Text>
        </View>
        <View style={s.stripRight}>
          <Pressable onPress={onToggleCurrency}>
            <Text style={s.stripLink}>{currency === 'USD' ? '$ USD' : 'R ZAR'}</Text>
          </Pressable>
          <Pressable onPress={onOpenSettings} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <Icon name="settings" size={12} color="#C7CDE4" />
            <Text style={s.stripLink}>Settings</Text>
          </Pressable>
        </View>
      </View>

      {/* main navy header — topdeals layout: logo | wide search | icon+label pairs */}
      <View style={s.bar}>
        <Pressable onPress={onLogoPress}>
          <Text style={s.logo}>
            Quick<Text style={{ color: colors.accent }}>Store</Text>
          </Text>
        </Pressable>

        {!isMobile ? (
          <View style={s.searchWrap}>
            <SearchBar value={query} onChange={onQueryChange} onSubmit={onSubmit} />
          </View>
        ) : null}

        <View style={s.icons}>
          <Pressable style={s.iconBtn}>
            <Icon name="user" size={21} color="#fff" strokeWidth={1.8} />
            <View>
              <Text style={s.iconTitle}>Account</Text>
              <Text style={s.iconSub}>Sign in</Text>
            </View>
          </Pressable>
          <Pressable style={s.iconBtn}>
            <Icon name="heart" size={21} color="#fff" strokeWidth={1.8} />
            <View>
              <Text style={s.iconTitle}>Wishlist</Text>
            </View>
          </Pressable>
          <Pressable style={s.iconBtn}>
            <View>
              <Icon name="cart" size={21} color="#fff" strokeWidth={1.8} />
              {count > 0 ? (
                <View style={s.badge}>
                  <Text style={s.badgeText}>{count > 99 ? '99+' : count}</Text>
                </View>
              ) : null}
            </View>
            <View>
              <Text style={s.iconTitle}>Cart</Text>
              <Text style={s.iconSub}>$0.00</Text>
            </View>
          </Pressable>
        </View>
      </View>

      {/* mobile: search drops to a second row below the bar */}
      {isMobile ? (
        <View style={s.mobileSearch}>
          <SearchBar value={query} onChange={onQueryChange} onSubmit={onSubmit} compact />
        </View>
      ) : null}
    </View>
  );
}

export default memo(Header);

const s = StyleSheet.create({
  strip: {
    backgroundColor: colors.navyDark,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  stripText: { color: '#C7CDE4', fontSize: 11.5, fontWeight: '600' },
  stripRight: { flexDirection: 'row', gap: 16 },
  stripLink: { color: '#C7CDE4', fontSize: 11.5, fontWeight: '700' },
  bar: {
    backgroundColor: colors.navy,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 26,
    paddingHorizontal: 22,
    paddingVertical: 10,
  },
  logo: { color: '#fff', fontSize: 21, fontWeight: '600', letterSpacing: -0.3 },
  searchWrap: { flex: 1, flexDirection: 'row', maxWidth: 660 },
  icons: { flexDirection: 'row', gap: 26, marginLeft: 'auto' },
  iconBtn: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconGlyph: { fontSize: 19, color: '#fff' },
  iconTitle: { color: '#fff', fontSize: 12.5, fontWeight: '700' },
  iconSub: { color: '#9AA2C5', fontSize: 10.5, fontWeight: '500', marginTop: 1 },
  badge: {
    position: 'absolute',
    top: -5,
    right: -10,
    backgroundColor: colors.accent,
    borderRadius: 9,
    minWidth: 17,
    height: 17,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  badgeText: { color: colors.navyDark, fontSize: 10, fontWeight: '900' },
  mobileSearch: {
    backgroundColor: colors.navy,
    paddingHorizontal: 12,
    paddingBottom: 12,
    flexDirection: 'row',
  },
});
