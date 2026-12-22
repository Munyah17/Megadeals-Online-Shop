import { ReactNode, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { colors } from '../theme';
import Icon from './Icon';

/**
 * Horizontal product row: swipeable everywhere; on mobile (<768px) also shows
 * floating ‹ › arrow buttons that page through the cards.
 */
export default function ProductCarousel({ children, step = 197 }: { children: ReactNode; step?: number }) {
  const { width } = useWindowDimensions();
  const isMobile = width < 768;
  const scrollRef = useRef<ScrollView>(null);
  const [scrollX, setScrollX] = useState(0);
  const [viewport, setViewport] = useState(0);
  const [track, setTrack] = useState(0);

  const maxScroll = Math.max(0, track - viewport);
  const canBack = scrollX > 2;
  const canForward = scrollX < maxScroll - 2;
  const showArrows = isMobile && maxScroll > 0;

  const page = (dir: -1 | 1) => {
    const to = Math.max(0, Math.min(maxScroll, scrollX + dir * Math.max(step * 2, viewport * 0.8)));
    scrollRef.current?.scrollTo({ x: to, animated: true });
  };

  return (
    <View style={s.wrap}>
      <ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={s.scroll}
        scrollEventThrottle={16}
        onScroll={(e) => setScrollX(e.nativeEvent.contentOffset.x)}
        onLayout={(e) => setViewport(e.nativeEvent.layout.width)}
        onContentSizeChange={(w) => setTrack(w)}
      >
        {children}
      </ScrollView>
      {showArrows ? (
        <>
          <Pressable
            accessibilityLabel="Scroll products left"
            disabled={!canBack}
            onPress={() => page(-1)}
            style={[s.arrow, s.left, !canBack && s.arrowOff]}
          >
            <Icon name="chevronLeft" size={18} color={canBack ? colors.navy : colors.muted} />
          </Pressable>
          <Pressable
            accessibilityLabel="Scroll products right"
            disabled={!canForward}
            onPress={() => page(1)}
            style={[s.arrow, s.right, !canForward && s.arrowOff]}
          >
            <Icon name="chevronRight" size={18} color={canForward ? colors.navy : colors.muted} />
          </Pressable>
        </>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { position: 'relative' },
  scroll: { gap: 12, paddingRight: 4 },
  arrow: {
    position: 'absolute',
    top: '38%',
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
  left: { left: -4 },
  right: { right: -4 },
  arrowOff: { opacity: 0.45 },
});
