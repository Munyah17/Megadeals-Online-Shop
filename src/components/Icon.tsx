import { createElement } from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { ICONS, type IconName } from './icons-data';

export { categoryIconName } from './icons-data';
export type { IconName } from './icons-data';

const EL = { path: Path, circle: Circle, rect: Rect } as const;

interface Props {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
}

export default function Icon({ name, size = 20, color = '#fff', strokeWidth = 2 }: Props) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {(ICONS[name] ?? ICONS.tag).map(([tag, props], i) => {
        const C = EL[tag] as React.ComponentType<Record<string, unknown>>;
        return createElement(C, { key: i, ...(props as Record<string, unknown>) });
      })}
    </Svg>
  );
}
