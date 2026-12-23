import { memo } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { colors, pageMargin } from '../theme';
import { useCart } from '../state/cart';
import SearchBar from './SearchBar';
import TopBar from './TopBar';
import Icon from './Icon';

interface Props {
  query: string;
  onQueryChange: (t: string) => void;
  onSubmit: (q: string) => void;
  onLogoPress: () => void;
}

function Header({ query, onQueryChange, onSubmit, onLogoPress }: Props) {
  const { count } = useCart();
  const { width } = useWindowDimensions();
  const isMobile = width < 768;
  const compactIcons = width < 1150;
  const margin = pageMargin(width);
  // keep the bar centred; cap to the space both edges can spare
  const searchW = Math.min(660, Math.max(260, width - margin * 2 - (compactIcons ? 300 : 820)));
  // +25% length, grown to the left only — right edge stays put
  const searchW2 = Math.round(searchW * 1.25);
  const searchShift = (searchW2 - searchW) / 2;

  return (
    <View>
      <TopBar />
      {/* main navy header — logo at the page margin, search dead-centre, icons right */}
      <View style={[s.bar, { paddingHorizontal: margin }]}>
        <Pressable onPress={onLogoPress}>
          <Text style={[s.logo, isMobile && s.logoMobile]}>
            Megadeals<Text style={{ color: colors.accent }}> Online</Text>
          </Text>
        </Pressable>

        {!isMobile ? (
          <View style={s.searchWrap} pointerEvents="box-none">
            <View style={[s.searchInner, { width: searchW2, transform: [{ translateX: -searchShift }] }]}>
              <SearchBar value={query} onChange={onQueryChange} onSubmit={onSubmit} />
            </View>
          </View>
        ) : null}

        <View style={[s.icons, compactIcons && { gap: 24 }, isMobile && { gap: 18 }]}>
          <Pressable style={s.iconBtn}>
            <Icon name="user" size={isMobile ? 20 : 24} color="#fff" strokeWidth={1.8} />
            {!compactIcons ? (
              <View>
                <Text style={s.iconTitle}>Account</Text>
                <Text style={s.iconSub}>Sign in</Text>
              </View>
            ) : null}
          </Pressable>
          <Pressable style={s.iconBtn}>
            <Icon name="heart" size={isMobile ? 20 : 24} color="#fff" strokeWidth={1.8} />
            {!compactIcons ? (
              <View>
                <Text style={s.iconTitle}>Wishlist</Text>
              </View>
            ) : null}
          </Pressable>
          <Pressable style={s.iconBtn}>
            <View>
              <Icon name="cart" size={isMobile ? 20 : 24} color="#fff" strokeWidth={1.8} />
              {count > 0 ? (
                <View style={s.badge}>
                  <Text style={s.badgeText}>{count > 99 ? '99+' : count}</Text>
                </View>
              ) : null}
            </View>
            {!compactIcons ? (
              <View>
                <Text style={s.iconTitle}>Cart</Text>
                <Text style={s.iconSub}>$0.00</Text>
              </View>
            ) : null}
          </Pressable>
        </View>
      </View>
    </View>
  );
}

export default memo(Header);

const s = StyleSheet.create({
  bar: {
    backgroundColor: colors.navy,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    position: 'relative',
  },
  logo: { color: '#fff', fontSize: 21, fontWeight: '600', letterSpacing: -0.3 },
  logoMobile: { fontSize: 18 },
  // absolute overlay: the search bar's centre is always the bar's centre
  searchWrap: {
    position: 'absolute',
    top: 0, bottom: 0, left: 0, right: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchInner: { flexDirection: 'row' },
  icons: { flexDirection: 'row', gap: 34 },
  iconBtn: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconTitle: { color: '#fff', fontSize: 14, fontWeight: '700' },
  iconSub: { color: '#9AA2C5', fontSize: 12, fontWeight: '500', marginTop: 1 },
  badge: {
    position: 'absolute',
    top: -6,
    left: -6,
    backgroundColor: colors.accent,
    borderRadius: 8,
    minWidth: 15,
    height: 15,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  badgeText: { color: colors.navyDark, fontSize: 9, fontWeight: '900' },
});
