import { createElement } from 'react';
import { ICONS, type IconName } from './icons-data';

export { categoryIconName } from './icons-data';
export type { IconName } from './icons-data';

interface Props {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
}

// Web variant — plain DOM <svg>, no react-native-svg dependency.
export default function Icon({ name, size = 20, color = '#fff', strokeWidth = 2 }: Props) {
  return createElement(
    'svg',
    {
      width: size,
      height: size,
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: color,
      strokeWidth,
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
      style: { flexShrink: 0 },
    },
    (ICONS[name] ?? ICONS.tag).map(([tag, props], i) => createElement(tag, { key: i, ...props }))
  );
}
