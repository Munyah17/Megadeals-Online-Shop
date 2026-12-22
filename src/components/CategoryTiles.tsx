import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { colors, pageContentWidth } from '../theme';
import { browseProducts } from '../api/client';
import Icon from './Icon';
import type { CategoriesMap, CategoryRef } from '../types';

const TILE_ORDER = [
  'Home & Kitchen', 'DIY', 'Electronics', 'Sport', 'Appliances',
  'Health', 'Automotive', 'Fashion', 'Toys', 'Beauty',
];

const TILE_GAP = 10;

interface Props {
  cats: CategoriesMap | null;
  onSelect: (c: CategoryRef) => void;
  onViewAll: () => void;
}

function Tile({ cat, w, onSelect }: { cat: CategoryRef; w: number; onSelect: (c: CategoryRef) => void }) {
  const [img, setImg] = useState<string | null>(null);
  const fetched = useRef(false);

  useEffect(() => {
    if (fetched.current) return;
    fetched.current = true;
    let tries = 0;
    const attempt = () => {
      browseProducts({ category: `${cat.vendor}:${cat.id}` })
        .then((d) => {
          const found = d.products.find((p) => p.image)?.image;
          if (found) setImg(found);
          else if (++tries < 3) setTimeout(attempt, 4000);
        })
        .catch(() => { if (++tries < 3) setTimeout(attempt, 4000); });
    };
    attempt();
  }, [cat.vendor, cat.id]);

  return (
    <Pressable style={[s.tile, { width: w }]} onPress={() => onSelect(cat)}>
      {img ? <Image source={{ uri: img }} style={s.tileImg} resizeMode="cover" /> : null}
      <View style={s.tileOverlay} />
      <Text style={s.tileName} numberOfLines={2}>{cat.name.replace(/^[—\-–\s]+/, '')}</Text>
    </Pressable>
  );
}

function CategoryTiles({ cats, onSelect, onViewAll }: Props) {
  const { width } = useWindowDimensions();
  const availableWidth = pageContentWidth(width);
  const tileW = Math.max(110, Math.min(170, (availableWidth - 60) / 7));
  const scrollRef = useRef<ScrollView>(null);
  const [scrollX, setScrollX] = useState(0);
  const [viewportWidth, setViewportWidth] = useState(0);
  const [trackWidth, setTrackWidth] = useState(0);

  const maxScroll = Math.max(0, trackWidth - viewportWidth);
  const canGoBack = scrollX > 2;
  const canGoForward = scrollX < maxScroll - 2;

  const scrollByPage = (direction: -1 | 1) => {
    const step = Math.max((tileW + TILE_GAP) * 2, viewportWidth * 0.75);
    const x = Math.max(0, Math.min(maxScroll, scrollX + direction * step));
    scrollRef.current?.scrollTo({ x, animated: true });
  };

  const items = useMemo(() => {
    if (!cats) return [];
    const flat: CategoryRef[] = [];
    for (const [vendor, vc] of Object.entries(cats))
      for (const c of vc.categories ?? []) flat.push({ vendor, id: c.id, name: c.name });
    const picked: CategoryRef[] = [];
    for (const wanted of TILE_ORDER) {
      const hit = flat.find(
        (c) => c.name.toLowerCase().includes(wanted.toLowerCase()) && !picked.some((p) => p.name === c.name)
      );
      if (hit) picked.push(hit);
    }
    for (const c of flat) {
      if (picked.length >= 10) break;
      if (!picked.some((p) => p.name === c.name)) picked.push(c);
    }
    return picked.slice(0, 10);
  }, [cats]);

  if (!items.length) return null;

  return (
    <View style={s.wrap}>
      <View style={s.head}>
        <Text style={s.h}>Shop by Category</Text>
        <Pressable onPress={onViewAll}><Text style={s.viewAll}>View All Categories →</Text></Pressable>
      </View>
      <View style={s.carouselWrap}>
        <ScrollView
          ref={scrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={s.track}
          scrollEventThrottle={16}
          onScroll={(e) => setScrollX(e.nativeEvent.contentOffset.x)}
          onLayout={(e) => setViewportWidth(e.nativeEvent.layout.width)}
          onContentSizeChange={(w) => setTrackWidth(w)}
        >
          {items.map((c) => (
            <Tile key={`${c.vendor}:${c.id}`} cat={c} w={tileW} onSelect={onSelect} />
          ))}
        </ScrollView>
        {maxScroll > 0 ? (
          <>
            <Pressable
              accessibilityLabel="Scroll categories left"
              disabled={!canGoBack}
              onPress={() => scrollByPage(-1)}
              style={[s.arrow, s.arrowLeft, !canGoBack && s.arrowDisabled]}
            >
              <Icon name="chevronLeft" size={18} color={canGoBack ? colors.navy : colors.muted} />
            </Pressable>
            <Pressable
              accessibilityLabel="Scroll categories right"
              disabled={!canGoForward}
              onPress={() => scrollByPage(1)}
              style={[s.arrow, s.arrowRight, !canGoForward && s.arrowDisabled]}
            >
              <Icon name="chevronRight" size={18} color={canGoForward ? colors.navy : colors.muted} />
            </Pressable>
          </>
        ) : null}
      </View>
    </View>
  );
}

export default memo(CategoryTiles);

const s = StyleSheet.create({
  wrap: { marginTop: 26 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 12 },
  h: { fontSize: 20, fontWeight: '800', color: colors.text, letterSpacing: -0.3 },
  viewAll: { fontSize: 12.5, fontWeight: '700', color: colors.muted },
  carouselWrap: { position: 'relative' },
  track: { flexDirection: 'row', gap: TILE_GAP, paddingRight: 2 },
  arrow: {
    position: 'absolute',
    top: 31,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#101735',
    shadowOpacity: 0.14,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
    zIndex: 2,
  },
  arrowLeft: { left: -8 },
  arrowRight: { right: -8 },
  arrowDisabled: { opacity: 0.45 },
  tile: {
    height: 96,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: colors.navy,
    justifyContent: 'flex-end',
    padding: 10,
  },
  tileImg: {
    ...StyleSheet.absoluteFillObject,
    width: '100%',
    height: '100%',
  },
  tileOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(22,27,62,0.62)',
  },
  tileName: { fontSize: 12, fontWeight: '700', color: '#fff', lineHeight: 15 },
});
