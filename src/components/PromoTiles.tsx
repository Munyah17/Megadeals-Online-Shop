import { memo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme';

const CARD_WIDTH = 238;
const CARD_HEIGHT = 180;

const TILES = [
  { title: 'Shop all things beauty', cta: 'Shop Beauty', match: 'Beauty', bg: '#F5E1E7' },
  { title: 'Start looking sharp', cta: 'Shop Fashion', match: 'Fashion', bg: '#E6E9EE' },
  { title: 'Toys for little ones', cta: 'Shop Toys', match: 'Toys', bg: '#DFE9F5' },
  { title: 'Level up your PC here', cta: 'Shop Computers', match: 'Computer', bg: '#E4DFEF' },
];

interface Props {
  onPick: (match: string) => void;
}

function PromoTiles({ onPick }: Props) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.row}>
      {TILES.map((t) => (
        <Pressable key={t.title} style={[s.tile, { backgroundColor: t.bg }]} onPress={() => onPick(t.match)}>
          <Text style={s.title}>{t.title}</Text>
          <View style={s.btn}><Text style={s.btnText}>{t.cta} →</Text></View>
        </Pressable>
      ))}
    </ScrollView>
  );
}

export default memo(PromoTiles);

const s = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10, marginTop: 28, paddingRight: 2 },
  tile: {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    borderRadius: 8,
    padding: 18,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  title: { fontSize: 17, fontWeight: '900', color: colors.text, maxWidth: '75%' },
  btn: {
    backgroundColor: colors.navy,
    alignSelf: 'flex-start',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 7,
    marginTop: 10,
  },
  btnText: { color: '#fff', fontSize: 12, fontWeight: '700' },
});
