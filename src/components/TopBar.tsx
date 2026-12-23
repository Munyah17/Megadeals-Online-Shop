import { memo, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { colors, pageMargin } from '../theme';
import Icon from './Icon';
import type { IconName } from './icons-data';

type NoticeType = 'info' | 'notice' | 'alert' | 'promo';

interface Notice {
  type: NoticeType;
  icon: IconName;
  text: string;
}

const NOTICES: Notice[] = [
  { type: 'info', icon: 'info', text: 'Delivery fees are quoted per order — confirmed by phone before payment.' },
  { type: 'promo', icon: 'megaphone', text: 'Deals refresh daily — prices update live from our suppliers.' },
  { type: 'notice', icon: 'bell', text: 'Pay by bank transfer, Paynow or EcoCash — instructions shown at checkout.' },
  { type: 'alert', icon: 'alertTriangle', text: 'Order early: courier slots fill fast over peak season.' },
];

const TYPE_COLOR: Record<NoticeType, string> = {
  info: '#2563EB',
  notice: '#B45309',
  alert: colors.danger,
  promo: '#15803D',
};

function TopBar() {
  const { width } = useWindowDimensions();
  const [i, setI] = useState(0);
  const [hidden, setHidden] = useState(false);
  const isMobile = width < 768;
  const margin = pageMargin(width);

  useEffect(() => {
    const t = setInterval(() => setI((v) => (v + 1) % NOTICES.length), 6000);
    return () => clearInterval(t);
  }, []);

  if (hidden || !NOTICES.length) return null;
  const n = NOTICES[i];

  return (
    <View style={[s.bar, { paddingHorizontal: margin }]}>
      <View style={s.side}>
        {!isMobile ? (
          <>
            <Pressable accessibilityLabel="Previous announcement" hitSlop={8} onPress={() => setI((v) => (v - 1 + NOTICES.length) % NOTICES.length)}>
              <Icon name="chevronLeft" size={14} color={colors.muted} />
            </Pressable>
            <Pressable accessibilityLabel="Next announcement" hitSlop={8} onPress={() => setI((v) => (v + 1) % NOTICES.length)}>
              <Icon name="chevronRight" size={14} color={colors.muted} />
            </Pressable>
          </>
        ) : null}
      </View>
      <View style={s.msg}>
        <Icon name={n.icon} size={13} color={TYPE_COLOR[n.type]} />
        <Text style={s.text} numberOfLines={1}>{n.text}</Text>
        <View style={s.dots}>
          {NOTICES.map((_, d) => (
            <View key={d} style={[s.dot, d === i && s.dotOn]} />
          ))}
        </View>
      </View>
      <View style={[s.side, s.sideRight]}>
        <Pressable accessibilityLabel="Dismiss announcement" hitSlop={8} onPress={() => setHidden(true)}>
          <Icon name="x" size={13} color={colors.muted} />
        </Pressable>
      </View>
    </View>
  );
}

export default memo(TopBar);

const s = StyleSheet.create({
  bar: {
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    paddingVertical: 8,
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  side: { flexDirection: 'row', alignItems: 'center', gap: 6, minWidth: 20 },
  sideRight: { justifyContent: 'flex-end' },
  msg: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  text: { color: colors.text, fontSize: 12.5, fontWeight: '500', flexShrink: 1 },
  dots: { flexDirection: 'row', gap: 4, marginLeft: 4 },
  dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: '#D3D8E5' },
  dotOn: { backgroundColor: colors.navy },
});
