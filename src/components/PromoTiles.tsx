import { memo } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

const CARD_RATIO = 325 / 152;

const TILES = [
  {
    title: 'Supermarket Essentials',
    subtitle: 'Everyday groceries at great prices',
    cta: 'Shop Supermarket',
    match: 'supermarket',
    bg: '#E7F4E4',
    imageBg: '#E4F5EB',
    image: '/promos/supermarket.png',
  },
  {
    title: 'Automotive Care',
    subtitle: 'Quality parts & accessories',
    cta: 'Shop Automotive',
    match: 'automotive',
    bg: '#E2ECF8',
    imageBg: '#DFF0FE',
    image: '/promos/automotive.png',
  },
  {
    title: 'Tools & Hardware',
    subtitle: 'Build more for less',
    cta: 'Shop Hardware',
    match: 'hardware',
    bg: '#FDF0C6',
    imageBg: '#FDF0C6',
    image: '/promos/tools.png',
  },
];

interface Props {
  onPick: (match: string) => void;
}

function Tile({ t, wide, onPick }: { t: (typeof TILES)[number]; wide: boolean; onPick: Props['onPick'] }) {
  return (
    <Pressable
      style={[s.tile, wide ? s.tileWide : s.tileFixed, { backgroundColor: t.bg }]}
      onPress={() => onPick(t.match)}
    >
      <View style={s.copy}>
        <Text style={s.title}>{t.title}</Text>
        <Text style={s.subtitle}>{t.subtitle}</Text>
        <View style={s.btn}><Text style={s.btnText}>{t.cta} →</Text></View>
      </View>
      <View style={[s.imageWrap, { backgroundColor: t.imageBg }]}>
        <Image source={{ uri: t.image }} style={s.image} resizeMode="cover" />
      </View>
    </Pressable>
  );
}

function PromoTiles({ onPick }: Props) {
  const { width } = useWindowDimensions();
  const isMobile = width < 768;

  if (isMobile) {
    return (
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.row}>
        {TILES.map((t) => <Tile key={t.title} t={t} wide={false} onPick={onPick} />)}
      </ScrollView>
    );
  }
  return (
    <View style={s.row}>
      {TILES.map((t) => <Tile key={t.title} t={t} wide onPick={onPick} />)}
    </View>
  );
}

export default memo(PromoTiles);

const s = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12, marginTop: 28, paddingRight: 2 },
  tile: {
    borderRadius: 10,
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  tileWide: { flex: 1, aspectRatio: CARD_RATIO, minWidth: 0 },
  tileFixed: { width: 325, height: 152 },
  copy: {
    width: '52%',
    justifyContent: 'center',
    paddingLeft: 18,
    paddingRight: 4,
  },
  title: {
    fontSize: 16,
    lineHeight: 20,
    fontWeight: '800',
    color: '#0B1638',
    letterSpacing: -0.6,
  },
  subtitle: {
    marginTop: 4,
    fontSize: 10.5,
    lineHeight: 14,
    color: '#58606E',
  },
  btn: {
    backgroundColor: '#0B1638',
    alignSelf: 'flex-start',
    borderRadius: 8,
    height: 28,
    justifyContent: 'center',
    paddingHorizontal: 10,
    marginTop: 12,
  },
  btnText: { color: '#fff', fontSize: 10.5, fontWeight: '700' },
  imageWrap: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    width: '52%',
  },
  image: { width: '100%', height: '100%' },
});
