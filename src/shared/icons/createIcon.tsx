/**
 * Builds an icon component that renders a Lucide glyph the way Ant icons
 * render, so antd components and `.anticon` CSS treat it the same.
 */
import { forwardRef, type HTMLAttributes } from 'react';
import type { LucideIcon } from 'lucide-react';

export interface AppIconProps extends HTMLAttributes<HTMLSpanElement> {
  /** Spin continuously, as for a loading indicator. */
  spin?: boolean;
  /** Rotate the glyph by this many degrees. */
  rotate?: number;
}

type IconOptions = { filled?: boolean; spin?: boolean };

export function createIcon(Glyph: LucideIcon, name: string, options: IconOptions = {}) {
  // Lucide's outline icons rely on its default fill="none". Passing
  // fill={undefined} overrides that default and the browser then fills the
  // shape black, so set fill only for the solid (Filled) icons.
  const glyphProps = options.filled ? { fill: 'currentColor' } : {};
  const Icon = forwardRef<HTMLSpanElement, AppIconProps>(function AppIcon(
    { className, spin = options.spin, rotate, ...rest },
    ref,
  ) {
    const classes = ['anticon', 'lm-icon', `anticon-${name}`, spin ? 'lm-icon-spin' : '', className]
      .filter(Boolean)
      .join(' ');
    return (
      <span ref={ref} role="img" aria-label={rest['aria-hidden'] ? undefined : name} {...rest} className={classes}>
        <Glyph
          size="1em"
          strokeWidth={1.75}
          {...glyphProps}
          style={rotate ? { transform: `rotate(${rotate}deg)` } : undefined}
          aria-hidden
          focusable={false}
        />
      </span>
    );
  });
  Icon.displayName = name;
  return Icon;
}
