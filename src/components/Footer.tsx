import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme';

const COLS: { h: string; links: string[] }[] = [
  { h: 'Shop', links: ['All Products', "Today's Deals", 'New Arrivals', 'Top Rated', 'Blog'] },
  { h: 'Customer Care', links: ['Track Order', 'Returns & Refunds', 'Help Centre', 'Contact Us', 'My Account'] },
  { h: 'About', links: ['About Us', 'Careers', 'Affiliate', 'Become a Seller', 'Terms & Conditions'] },
];

function Footer() {
  return (
    <View style={s.footer}>
      <View style={s.cols}>
        <View style={[s.col, { flex: 1.4 }]}>
          <Text style={s.brand}>
            quick<Text style={{ color: colors.accent }}>store</Text>
          </Text>
          <Text style={s.blurb}>
            Your one-stop marketplace — live products and prices from South Africa's biggest retailers, all in one place.
          </Text>
          <Text style={s.socials}>Facebook · X · Instagram · YouTube</Text>
        </View>
        {COLS.map((c) => (
          <View key={c.h} style={s.col}>
            <Text style={s.colH}>{c.h}</Text>
            {c.links.map((l) => (
              <Text key={l} style={s.link}>{l}</Text>
            ))}
          </View>
        ))}
        <View style={[s.col, { flex: 1.3 }]}>
          <Text style={s.colH}>Contact Us</Text>
          <Text style={s.link}>+263 77 000 0000</Text>
          <Text style={s.link}>info@quickstore.example</Text>
          <Text style={s.link}>Harare, Zimbabwe</Text>
          <Text style={s.colH}>{'\n'}We Accept</Text>
          <View style={s.payRow}>
            {['VISA', 'MC', 'EcoCash', 'InnBucks'].map((p) => (
              <View key={p} style={s.pay}><Text style={s.payText}>{p}</Text></View>
            ))}
          </View>
        </View>
      </View>
      <View style={s.bottom}>
        <Text style={s.bottomText}>© 2026 Quick Store. All rights reserved.</Text>
        <Text style={s.bottomText}>Terms &amp; Conditions · Cookies · Sitemap</Text>
        <Text style={s.bottomText}>Proudly Zimbabwean · Shop Smart. Live Better.</Text>
      </View>
    </View>
  );
}

export default memo(Footer);

const s = StyleSheet.create({
  footer: { backgroundColor: colors.navy, borderRadius: 14, marginTop: 28, overflow: 'hidden' },
  cols: { flexDirection: 'row', flexWrap: 'wrap', padding: 30, gap: 24 },
  col: { flex: 1, minWidth: 160, gap: 6 },
  brand: { color: '#fff', fontSize: 22, fontWeight: '900' },
  blurb: { color: '#9AA2C5', fontSize: 12, lineHeight: 18, marginTop: 8, maxWidth: 260 },
  socials: { color: '#C7CDE4', fontSize: 15, marginTop: 12, letterSpacing: 4 },
  colH: { color: '#fff', fontSize: 14, fontWeight: '800', marginBottom: 8 },
  link: { color: '#9AA2C5', fontSize: 12.5, paddingVertical: 2 },
  payRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pay: { backgroundColor: '#fff', borderRadius: 4, paddingHorizontal: 8, paddingVertical: 3 },
  payText: { fontSize: 9.5, fontWeight: '900', color: colors.navyDark },
  bottom: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.08)',
    paddingVertical: 14,
    paddingHorizontal: 30,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
  },
  bottomText: { color: '#9AA2C5', fontSize: 11.5 },
});
