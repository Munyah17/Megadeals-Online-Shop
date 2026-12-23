import { memo, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { colors, pageMargin } from '../theme';
import Icon, { type IconName } from './Icon';

const TRUST_ITEMS: { icon: IconName; title: string; sub: string }[] = [
  { icon: 'truck', title: 'Fast Delivery', sub: 'Across Zimbabwe' },
  { icon: 'shield', title: 'Secure Payments', sub: 'Multiple Options' },
  { icon: 'packageReturn', title: 'Easy Returns', sub: 'Hassle Free' },
  { icon: 'headphones', title: 'Customer Support', sub: "We're Here to Help" },
  { icon: 'star', title: 'Top Brands', sub: 'Genuine Products' },
  { icon: 'lock', title: 'Safe Shopping', sub: 'Your Data is Protected' },
];

function TrustItem({ item, bordered, fixed }: { item: (typeof TRUST_ITEMS)[number]; bordered: boolean; fixed?: boolean }) {
  return (
    <View style={[s.trustItem, fixed ? s.trustItemFixed : s.trustItemGrow, bordered && s.trustItemBorder]}>
      <Icon name={item.icon} size={23} color={colors.navyDark} strokeWidth={1.55} />
      <View>
        <Text style={s.trustTitle}>{item.title}</Text>
        <Text style={s.trustSub}>{item.sub}</Text>
      </View>
    </View>
  );
}

function NewsletterBand() {
  const { width } = useWindowDimensions();
  const isMobile = width < 768;
  const bleed = -pageMargin(width);
  const [email, setEmail] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [done, setDone] = useState(false);

  return (
    <View>
      <View style={[s.wrap, !isMobile && s.wrapDesktop]}>
        <View style={[s.content, isMobile && s.contentMobile]}>
          <View style={s.left}>
            <View style={s.eyebrowRow}>
              <View style={s.mailBadge}><Icon name="mail" size={13} color="#fff" strokeWidth={1.9} /></View>
              <View style={s.eyebrowPill}><Text style={s.eyebrow}>STAY UPDATED</Text></View>
            </View>
            <Text style={s.h}>Get the Best Deals First</Text>
            <Text style={s.sub}>
              Subscribe to receive exclusive offers, new arrivals and special promotions straight to your inbox.
            </Text>
          </View>

          <View style={[s.form, isMobile && s.formMobile]}>
            <View style={s.inputRow}>
              <View style={s.mailIcon}><Icon name="mail" size={14} color="#9AA1B2" strokeWidth={1.7} /></View>
              <TextInput
                style={s.input}
                value={email}
                onChangeText={setEmail}
                placeholder="Enter your email address"
                placeholderTextColor="#A2A9BA"
                keyboardType="email-address"
              />
              <Pressable
                style={s.btn}
                onPress={() => {
                  if (email.includes('@') && agreed) setDone(true);
                }}
              >
                <Text style={s.btnText}>Subscribe  →</Text>
              </Pressable>
            </View>
            {done ? (
              <Text style={s.done}>✓ Subscribed — welcome aboard!</Text>
            ) : (
              <Pressable style={s.consentRow} onPress={() => setAgreed((v) => !v)}>
                <View style={[s.checkbox, agreed && s.checkboxChecked]}>
                  {agreed ? <Icon name="check" size={9} color="#fff" strokeWidth={2.6} /> : null}
                </View>
                <Text style={s.consent}>I agree to receive marketing emails from Megadeals Online. You can unsubscribe at any time.</Text>
              </Pressable>
            )}
          </View>
        </View>
        {!isMobile ? <Image source={{ uri: '/newsletter-deals.png' }} style={s.art} resizeMode="cover" /> : null}
      </View>

      {isMobile ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={[s.trust, { marginHorizontal: bleed }]}
          contentContainerStyle={s.trustMobileContent}
        >
          {TRUST_ITEMS.map((item, i) => <TrustItem key={item.title} item={item} bordered={i > 0} fixed />)}
        </ScrollView>
      ) : (
        <View style={[s.trust, { marginHorizontal: bleed }]}>
          {TRUST_ITEMS.map((item, i) => <TrustItem key={item.title} item={item} bordered={i > 0} />)}
        </View>
      )}
    </View>
  );
}

export default memo(NewsletterBand);

const s = StyleSheet.create({
  wrap: {
    backgroundColor: '#F3F6FC',
    borderRadius: 12,
    overflow: 'hidden',
    marginTop: 36,
  },
  wrapDesktop: { height: 130 },
  content: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 29,
    paddingRight: 272,
  },
  contentMobile: {
    alignItems: 'stretch',
    flexDirection: 'column',
    paddingHorizontal: 20,
    paddingVertical: 22,
    paddingRight: 20,
  },
  left: { flexShrink: 1, maxWidth: 360 },
  eyebrowRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  mailBadge: {
    width: 24,
    height: 24,
    borderRadius: 5,
    backgroundColor: '#FFC812',
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyebrowPill: {
    backgroundColor: '#E1E8F3',
    borderRadius: 6,
    paddingHorizontal: 10,
    height: 24,
    justifyContent: 'center',
  },
  eyebrow: { fontSize: 10.5, fontWeight: '900', color: colors.navyDark, letterSpacing: 0.4 },
  h: { fontSize: 27, lineHeight: 31, fontWeight: '900', color: '#0B1638', marginTop: 7, letterSpacing: -0.7 },
  sub: { fontSize: 12.5, color: '#5D6579', marginTop: 8, lineHeight: 18, maxWidth: 350 },
  form: { width: 315, flexShrink: 1 },
  formMobile: { width: '100%', marginTop: 20 },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#DDE2EB',
    borderRadius: 7,
    overflow: 'hidden',
    height: 36,
  },
  mailIcon: { width: 34, alignItems: 'center', justifyContent: 'center' },
  input: {
    flex: 1,
    paddingHorizontal: 2,
    paddingVertical: 0,
    fontSize: 12.5,
    color: colors.text,
    // @ts-ignore RN-web
    outlineStyle: 'none',
  },
  btn: {
    backgroundColor: '#FFC812',
    width: 118,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: { color: '#0B1638', fontWeight: '900', fontSize: 12.5 },
  consentRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 10 },
  checkbox: {
    width: 13,
    height: 13,
    borderWidth: 1,
    borderColor: '#ADB4C3',
    borderRadius: 2,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  checkboxChecked: { backgroundColor: colors.navyDark, borderColor: colors.navyDark },
  consent: { flex: 1, fontSize: 10.5, lineHeight: 15, color: '#596176' },
  done: { fontSize: 12.5, color: colors.success, fontWeight: '700', marginTop: 10 },
  art: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    width: 243,
    height: '100%',
  },
  trust: {
    marginTop: 11,
    backgroundColor: '#F6F7FA',
    flexDirection: 'row',
    minHeight: 57,
  },
  trustMobileContent: { flexDirection: 'row' },
  trustItem: {
    height: 57,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
  },
  trustItemGrow: { flex: 1, justifyContent: 'center' },
  trustItemFixed: { width: 184, flexShrink: 0 },
  trustItemBorder: { borderLeftWidth: 1, borderLeftColor: '#E7E9EF' },
  trustTitle: { color: colors.navyDark, fontSize: 11.5, fontWeight: '800' },
  trustSub: { color: '#666F84', fontSize: 10, marginTop: 2 },
});
