import Svg, { Circle, Path, Rect } from 'react-native-svg';

type IconProps = { size?: number; color?: string; strokeWidth?: number; fill?: string };

function base({ size = 22, color = 'currentColor', strokeWidth = 2.2 }: IconProps) {
  return {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: color,
    strokeWidth,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };
}

/** Points up; rotate it for other directions. */
export function ArrowIcon(p: IconProps) {
  return (
    <Svg {...base({ strokeWidth: 3, ...p })}>
      <Path d="M12 19V5" />
      <Path d="M6 11l6-6 6 6" />
    </Svg>
  );
}

/** Double chevron for chain tiles; points up, rotate it for other directions. */
export function ChainArrowIcon(p: IconProps) {
  return (
    <Svg {...base({ strokeWidth: 3, ...p })}>
      <Path d="M6 12l6-6 6 6" />
      <Path d="M6 19l6-6 6 6" />
    </Svg>
  );
}

export function BackIcon(p: IconProps) {
  return (
    <Svg {...base({ strokeWidth: 2.5, ...p })}>
      <Path d="M15 18l-6-6 6-6" />
    </Svg>
  );
}

export function CloseIcon(p: IconProps) {
  return (
    <Svg {...base({ strokeWidth: 2.5, ...p })}>
      <Path d="M6 6l12 12" />
      <Path d="M18 6L6 18" />
    </Svg>
  );
}

/** Speaker with sound waves, or with a cross when muted. */
export function SoundIcon({ muted, ...p }: IconProps & { muted?: boolean }) {
  return (
    <Svg {...base(p)}>
      <Path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />
      {muted ? (
        <>
          <Path d="M16 9.5l5 5" />
          <Path d="M21 9.5l-5 5" />
        </>
      ) : (
        <>
          <Path d="M15.5 9a4 4 0 0 1 0 6" />
          <Path d="M18.5 6.5a7.5 7.5 0 0 1 0 11" />
        </>
      )}
    </Svg>
  );
}

export function UndoIcon(p: IconProps) {
  return (
    <Svg {...base(p)}>
      <Path d="M9 14L4 9l5-5" />
      <Path d="M4 9h10a6 6 0 0 1 0 12h-3" />
    </Svg>
  );
}

export function HintIcon(p: IconProps) {
  return (
    <Svg {...base(p)}>
      <Path d="M9 18h6" />
      <Path d="M10 22h4" />
      <Path d="M12 2a7 7 0 0 0-4 12.7V16h8v-1.3A7 7 0 0 0 12 2z" />
    </Svg>
  );
}

export function RestartIcon(p: IconProps) {
  return (
    <Svg {...base(p)}>
      <Path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
      <Path d="M3 3v5h5" />
    </Svg>
  );
}

/** Clockwise turn arrow, the badge on spinner tiles. */
export function SpinIcon(p: IconProps) {
  return (
    <Svg {...base(p)}>
      <Path d="M20 12a8 8 0 1 1-2.3-5.7" />
      <Path d="M20 4v5h-5" />
    </Svg>
  );
}

export function LockIcon(p: IconProps) {
  return (
    <Svg {...base(p)}>
      <Rect x={5} y={11} width={14} height={10} rx={2} />
      <Path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </Svg>
  );
}

export function FlameIcon({ size = 18, color = '#FF7A5C' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
      <Path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 0-3-1-6 1-9.5z" />
    </Svg>
  );
}

export function StarIcon({ size = 20, color = '#FFC845', fill = '#FFC845' }: IconProps) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={fill}
      stroke={color}
      strokeWidth={1.5}
      strokeLinejoin="round">
      <Path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z" />
    </Svg>
  );
}

export function CrownIcon(p: IconProps) {
  return (
    <Svg {...base(p)}>
      <Path d="M3 7l4.5 4L12 4l4.5 7L21 7l-2 12H5z" />
    </Svg>
  );
}

export function CalendarIcon(p: IconProps) {
  return (
    <Svg {...base(p)}>
      <Rect x={3} y={5} width={18} height={16} rx={3} />
      <Path d="M3 10h18" />
      <Path d="M8 3v4" />
      <Path d="M16 3v4" />
    </Svg>
  );
}

export function ClockIcon(p: IconProps) {
  return (
    <Svg {...base(p)}>
      <Circle cx={12} cy={13} r={8} />
      <Path d="M12 9v4l2.5 2" />
      <Path d="M9 2h6" />
    </Svg>
  );
}

export function ShareIcon(p: IconProps) {
  return (
    <Svg {...base(p)}>
      <Path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7" />
      <Path d="M16 6l-4-4-4 4" />
      <Path d="M12 2v13" />
    </Svg>
  );
}

export function NoAdsIcon(p: IconProps) {
  return (
    <Svg {...base(p)}>
      <Circle cx={12} cy={12} r={9} />
      <Path d="M5.6 5.6l12.8 12.8" />
    </Svg>
  );
}

export function PaletteIcon(p: IconProps) {
  return (
    <Svg {...base(p)}>
      <Circle cx={13.5} cy={6.5} r={1.5} />
      <Circle cx={8.5} cy={7.5} r={1.5} />
      <Path d="M12 2a10 10 0 0 0 0 20c1.1 0 2-.9 2-2 0-.5-.2-1-.5-1.3-.3-.4-.5-.8-.5-1.3 0-1.1.9-2 2-2h2.4A5.6 5.6 0 0 0 22 9.8C22 5.5 17.5 2 12 2z" />
    </Svg>
  );
}
