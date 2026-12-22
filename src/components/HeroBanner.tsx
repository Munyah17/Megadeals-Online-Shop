import { memo } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { colors } from '../theme';

interface Props {
  onShopNow: () => void;
  onPromo: (name: string) => void;
}

function HeroBanner({ onShopNow, onPromo }: Props) {
  const { width } = useWindowDimensions();
  const isMobile = width < 768;

  return (
    <View style={s.row}>
      {/* main banner */}
      <View style={[s.hero, isMobile ? s.heroMobile : s.heroDesktop]}>
        <View style={s.heroText}>
          <Text style={[s.h1, isMobile && { fontSize: 26 }]}>Big Brands</Text>
          <Text style={[s.h1y, isMobile && { fontSize: 26 }]}>Lower Prices</Text>
          <Text style={s.sub}>
            Electronics, Home Appliances, Fashion, Hardware and more.{'\n'}All in one place — priced live.
          </Text>
          <Pressable style={s.cta} onPress={onShopNow}>
            <Text style={s.ctaText}>Shop Now →</Text>
          </Pressable>
        </View>
        {/* subtle decorative bar, replaces cartoonish emoji art */}
        <View style={s.heroAccent} />
      </View>

      {/* side promos — stacked on desktop/tablet, side-by-side on mobile */}
      <View style={[s.side, isMobile && s.sideMobile]}>
        <Pressable style={[s.promo, { backgroundColor: '#FBE3EA' }, isMobile && s.promoMobile]} onPress={() => onPromo('Beauty')}>
          <Text style={s.promoTitle}>Beauty &amp; Care</Text>
          <Text style={s.promoSub}>Makeup, skincare &amp; more</Text>
          <View style={s.promoBtn}><Text style={s.promoBtnText}>Shop Beauty →</Text></View>
        </Pressable>
        <Pressable style={[s.promo, { backgroundColor: '#E4EDF7' }, isMobile && s.promoMobile]} onPress={() => onPromo('Home')}>
          <Text style={s.promoTitle}>Home{'\n'}Upgrades</Text>
          <Text style={s.promoSub}>Make your space more comfortable</Text>
          <View style={s.promoBtn}><Text style={s.promoBtnText}>Shop Home →</Text></View>
        </Pressable>
      </View>
    </View>
  );
}

export default memo(HeroBanner);

const s = StyleSheet.create({
  row: { flexDirection: 'row', gap: 14, flexWrap: 'wrap' },
  hero: {
    flex: 3,
    minWidth: 340,
    backgroundColor: colors.navy,
    borderRadius: 10,
    padding: 34,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  heroDesktop: { minHeight: 288 },
  heroMobile: { minHeight: 210, padding: 24 },
  heroText: { maxWidth: 420 },
  h1: { color: '#fff', fontSize: 34, fontWeight: '800', letterSpacing: -0.5 },
  h1y: { color: colors.accent, fontSize: 34, fontWeight: '800', letterSpacing: -0.5 },
  sub: { color: '#C7CDE4', fontSize: 13.5, marginTop: 12, lineHeight: 20 },
  cta: {
    backgroundColor: colors.accent,
    alignSelf: 'flex-start',
    borderRadius: 6,
    paddingHorizontal: 20,
    paddingVertical: 11,
    marginTop: 18,
  },
  ctaText: { color: colors.navyDark, fontWeight: '800', fontSize: 14 },
  heroAccent: {
    position: 'absolute',
    right: -60,
    top: -60,
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: 'rgba(255,203,43,0.08)',
  },
  side: { flex: 1.2, minWidth: 240, gap: 14 },
  sideMobile: { flexDirection: 'row', flexBasis: '100%' },
  promo: { flex: 1, borderRadius: 10, padding: 18, justifyContent: 'center', minHeight: 108 },
  promoMobile: { minHeight: 120 },
  promoTitle: { fontSize: 16, fontWeight: '800', color: colors.text },
  promoSub: { fontSize: 11.5, color: colors.muted, marginTop: 3 },
  promoBtn: {
    backgroundColor: colors.navy,
    alignSelf: 'flex-start',
    borderRadius: 16,
    paddingHorizontal: 13,
    paddingVertical: 6,
    marginTop: 10,
  },
  promoBtnText: { color: '#fff', fontSize: 11.5, fontWeight: '700' },
});
