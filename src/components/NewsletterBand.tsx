import { memo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors } from '../theme';
import Icon from './Icon';

function NewsletterBand() {
  const [email, setEmail] = useState('');
  const [done, setDone] = useState(false);

  return (
    <View style={s.wrap}>
      <View style={s.left}>
        <Text style={s.eyebrow}>STAY UPDATED</Text>
        <Text style={s.h}>Get the Best Deals First</Text>
        <Text style={s.sub}>
          Subscribe to receive exclusive offers, new arrivals and special promotions straight to your inbox.
        </Text>
      </View>
      <View style={s.right}>
        <View style={s.inputRow}>
          <View style={s.mailIcon}><Icon name="mail" size={15} color="#8B93A7" /></View>
          <TextInput
            style={s.input}
            value={email}
            onChangeText={setEmail}
            placeholder="Enter your email address"
            placeholderTextColor="#8B93A7"
            keyboardType="email-address"
          />
          <Pressable
            style={s.btn}
            onPress={() => {
              if (email.includes('@')) setDone(true);
            }}
          >
            <Text style={s.btnText}>Subscribe →</Text>
          </Pressable>
        </View>
        {done ? (
          <Text style={s.done}>✓ Subscribed — welcome aboard!</Text>
        ) : (
          <Text style={s.hint}>You can unsubscribe at any time.</Text>
        )}
      </View>
    </View>
  );
}

export default memo(NewsletterBand);

const s = StyleSheet.create({
  wrap: {
    backgroundColor: '#fff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 28,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 20,
    alignItems: 'center',
    marginTop: 36,
  },
  left: { flex: 1, minWidth: 260 },
  eyebrow: { fontSize: 10.5, fontWeight: '800', color: colors.muted, letterSpacing: 1.2 },
  h: { fontSize: 24, fontWeight: '900', color: colors.text, marginTop: 4, letterSpacing: -0.4 },
  sub: { fontSize: 13, color: colors.muted, marginTop: 6, lineHeight: 19, maxWidth: 420 },
  right: { flex: 1, minWidth: 280 },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    overflow: 'hidden',
  },
  mailIcon: { paddingLeft: 12, justifyContent: 'center' },
  input: {
    flex: 1,
    paddingHorizontal: 10,
    paddingVertical: 12,
    fontSize: 14,
    color: colors.text,
    // @ts-ignore RN-web
    outlineStyle: 'none',
  },
  btn: { backgroundColor: colors.accent, alignSelf: 'stretch', justifyContent: 'center', paddingHorizontal: 20 },
  btnText: { color: colors.navyDark, fontWeight: '900', fontSize: 13.5 },
  hint: { fontSize: 11, color: colors.muted, marginTop: 8 },
  done: { fontSize: 12.5, color: colors.success, fontWeight: '700', marginTop: 8 },
});
