import * as React from 'react';
import { LoaderCircle, Copy, Check, X, Inbox, CircleX, TriangleAlert, CircleCheck, CircleAlert } from 'lucide-react';
import { Button as KitButton } from '../button';
import { cn } from '@/shared/lib/utils';

export type Box = {
  role?: string;
  children?: React.ReactNode;
  style?: React.CSSProperties;
  className?: string;
  id?: string;
  size?: string | number;
  disabled?: boolean;
  title?: React.ReactNode;
  onClick?: React.MouseEventHandler<HTMLElement>;
};
export interface ButtonProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'type' | 'color'> {
  type?: 'primary' | 'default' | 'dashed' | 'text' | 'link';
  htmlType?: 'submit' | 'reset' | 'button';
  danger?: boolean;
  ghost?: boolean;
  loading?: boolean | { delay?: number };
  size?: string;
  shape?: string;
  icon?: React.ReactNode;
  block?: boolean;
  href?: string;
  target?: string;
  rel?: string;
  color?: string;
  variant?: string;
  ref?: React.Ref<HTMLButtonElement>;
}
export function Button({
  type = 'default',
  htmlType = 'button',
  shape,
  size,
  ghost,
  danger,
  icon,
  loading,
  block,
  href,
  target,
  rel,
  disabled,
  className,
  children,
  variant,
  color,
  ...rest
}: ButtonProps) {
  const kind =
    type === 'primary' || variant === 'solid'
      ? danger
        ? 'destructive'
        : 'default'
      : type === 'link'
        ? 'link'
        : type === 'text' || variant === 'text'
          ? 'ghost'
          : 'outline';
  const content = (
    <>
      {loading ? <LoaderCircle aria-hidden="true" className="tw:animate-spin tw:motion-reduce:animate-none" /> : icon}
      {children != null && <span>{children}</span>}
    </>
  );
  return (
    <KitButton
      {...rest}
      asChild={!!href}
      disabled={!!loading || disabled}
      aria-busy={!!loading}
      type={htmlType}
      variant={kind}
      size={
        !children && icon
          ? size === 'small'
            ? 'icon-sm'
            : 'icon'
          : size === 'small'
            ? 'sm'
            : size === 'large'
              ? 'lg'
              : 'default'
      }
      className={cn(
        'lm-ui-btn',
        'lm-ui-btn-' + type,
        size === 'small' && 'lm-ui-btn-sm',
        danger && 'lm-ui-btn-dangerous',
        danger && kind !== 'destructive' && 'tw:text-danger-fg',
        type === 'dashed' && 'tw:border-dashed',
        ghost && 'tw:bg-transparent',
        block && 'tw:w-full',
        shape && 'tw:rounded-full',
        color === 'danger' && 'tw:text-danger-fg',
        className,
      )}
    >
      {href ? (
        <a href={disabled || loading ? undefined : href} target={target} rel={rel}>
          {content}
        </a>
      ) : (
        content
      )}
    </KitButton>
  );
}
const BREAKPOINTS = { sm: 576, md: 768, lg: 992, xl: 1200, xxl: 1600 } as const;
const queries = typeof window === 'undefined' ? [] : Object.values(BREAKPOINTS).map((px) => window.matchMedia(`(min-width: ${px}px)`));
/* One snapshot string for all breakpoints: components re-render only when a breakpoint flips,
   not on every pixel of a window resize. */
function readBreakpoints() {
  return queries.map((q) => (q.matches ? '1' : '0')).join('');
}
function subscribeBreakpoints(change: () => void) {
  queries.forEach((q) => q.addEventListener('change', change));
  return () => queries.forEach((q) => q.removeEventListener('change', change));
}
function useBreakpoint() {
  const flags = React.useSyncExternalStore(subscribeBreakpoints, readBreakpoints, () => '00000');
  const [sm, md, lg, xl, xxl] = Array.from(flags, (f) => f === '1');
  return { xs: !sm, sm, md, lg, xl, xxl };
}
// eslint-disable-next-line react-refresh/only-export-components -- compound control namespace
export const Grid = { useBreakpoint };
const gap = (v: string | number = 'small') =>
  typeof v === 'number' ? v : v === 'large' ? 24 : v === 'middle' ? 16 : 8;
type FlexProps = Omit<Box, 'size'> & {
  onKeyDown?: React.KeyboardEventHandler<HTMLDivElement>;
  align?: string;
  justify?: string;
  direction?: string;
  orientation?: string;
  vertical?: boolean;
  wrap?: boolean | string;
  gap?: string | number;
  size?: number | string | Array<string | number>;
  split?: React.ReactNode;
  separator?: React.ReactNode;
  block?: boolean;
};
export function Flex({
  onKeyDown,
  style,
  className,
  children,
  orientation,
  direction,
  vertical,
  align,
  justify,
  wrap,
  gap: space,
  size,
  split,
  separator,
  block,
  onClick,
}: FlexProps) {
  const col = vertical || direction === 'vertical' || orientation === 'vertical';
  const list = React.Children.toArray(children);
  return (
    <div
      onKeyDown={onKeyDown}
      onClick={onClick}
      className={className}
      style={{
        display: block ? 'flex' : 'inline-flex',
        flexDirection: col ? 'column' : 'row',
        alignItems: align || (!col ? 'center' : undefined),
        justifyContent: justify,
        flexWrap: wrap ? 'wrap' : undefined,
        gap: Array.isArray(size) ? gap(size[1]) + 'px ' + gap(size[0]) + 'px' : gap(space ?? size),
        ...style,
      }}
    >
      {list.map((child, i) => (
        <React.Fragment key={React.isValidElement(child) ? child.key : i}>
          {i > 0 && (separator ?? split)}
          {child}
        </React.Fragment>
      ))}
    </div>
  );
}
// eslint-disable-next-line react-refresh/only-export-components -- compound control namespace
export const Space = /* @__PURE__ */ Object.assign(Flex, { Compact: (p: FlexProps) => <Flex gap={0} {...p} /> });
const Gutter = React.createContext(0);
export function Row({
  gutter = 0,
  children,
  style,
  align,
  justify,
  className,
}: Box & { gutter?: number | number[]; align?: string; justify?: string }) {
  const [x, y] = Array.isArray(gutter) ? gutter : [gutter, 0];
  return (
    <Gutter.Provider value={x}>
      <div
        className={cn('lm-ui-row', className)}
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: align,
          justifyContent: justify,
          rowGap: y,
          marginInline: -x / 2,
          ...style,
        }}
      >
        {children}
      </div>
    </Gutter.Provider>
  );
}
type ColProps = Box & { flex?: string | number; span?: number; offset?: number } & Partial<
    Record<keyof ReturnType<typeof useBreakpoint>, number | { span: number }>
  >;
export function Col({ flex, style, children, className, span, offset, ...sizes }: ColProps) {
  const screen = useBreakpoint(),
    g = React.useContext(Gutter);
  for (const key of Object.keys(screen) as (keyof typeof screen)[]) {
    const v = sizes[key];
    if (screen[key] && v != null) span = typeof v === 'number' ? v : v.span;
  }
  return (
    <div
      className={cn('lm-ui-col', className)}
      style={{
        minWidth: 0,
        paddingInline: g / 2,
        flex,
        display: span === 0 ? 'none' : undefined,
        marginInlineStart: offset ? (offset / 24) * 100 + '%' : undefined,
        width: span ? (span / 24) * 100 + '%' : undefined,
        ...style,
      }}
    >
      {children}
    </div>
  );
}
type TextProps = Box & {
  type?: string;
  strong?: boolean;
  href?: string;
  target?: string;
  rel?: string;
  code?: boolean;
  ellipsis?:
    | boolean
    | { tooltip?: React.ReactNode | { title: string; placement?: string }; rows?: number; expandable?: boolean };
  level?: number;
  copyable?: boolean | { text?: string; tooltips?: React.ReactNode };
  underline?: boolean;
  delete?: boolean;
  italic?: boolean;
  mark?: boolean;
  keyboard?: boolean;
  editable?: { tooltip: string; onChange: (label: string) => void };
  tag?: string;
};
function Text({
  tag = 'span',
  editable,
  className,
  type,
  strong,
  style,
  title,
  children,
  code,
  copyable,
  ellipsis,
  level,
  underline,
  delete: del,
  italic,
  mark,
  keyboard,
  disabled,
  ...rest
}: TextProps) {
  const [editing, edit] = React.useState(false);
  const [copied, set] = React.useState(false);
  if (editing && editable)
    return (
      <input
        aria-label={editable.tooltip}
        autoFocus
        defaultValue={String(children)}
        onBlur={(e) => {
          edit(false);
          editable.onChange(e.target.value);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
          if (e.key === 'Escape') edit(false);
        }}
      />
    );
  const tone =
    type === 'secondary'
      ? 'text-secondary'
      : type === 'danger' || type === 'warning' || type === 'success'
        ? type + '-fg'
        : undefined;
  const label = typeof title === 'string' ? title : ellipsis && typeof children === 'string' ? children : undefined;
  return React.createElement(
    level ? 'h' + level : tag,
    {
      ...rest,
      ...(disabled && { onClick: undefined, href: undefined, 'aria-disabled': true }),
      title: label,
      className: cn('lm-ui-typography', className),
      style: {
        color: tone ? 'var(--lm-' + tone + ')' : undefined,
        fontWeight: strong ? 600 : undefined,
        opacity: disabled ? 0.55 : undefined,
        fontStyle: italic ? 'italic' : undefined,
        textDecoration: del ? 'line-through' : underline ? 'underline' : undefined,
        ...(ellipsis
          ? {
              display: 'inline-block',
              maxWidth: '100%',
              overflow: 'hidden',
              whiteSpace: 'nowrap',
              textOverflow: 'ellipsis',
            }
          : {}),
        ...style,
      },
    },
    code ? <code>{children}</code> : keyboard ? <kbd>{children}</kbd> : mark ? <mark>{children}</mark> : children,
    editable && (
      <button type="button" className="ui-clear" title={editable.tooltip} onClick={() => edit(true)}>
        ✎
      </button>
    ),
    copyable && (
      <button
        type="button"
        className="tw:border-0 tw:bg-transparent tw:text-primary-fg tw:cursor-pointer"
        aria-label={copied ? 'Copied' : 'Copy'}
        onClick={async (e) => {
          e.stopPropagation();
          await navigator.clipboard.writeText((typeof copyable === 'object' && copyable.text) || String(children));
          set(true);
          setTimeout(() => set(false), 1500);
        }}
      >
        {copied ? <Check size={14} /> : <Copy size={14} />}
      </button>
    ),
  );
}
export const Typography = {
  Text,
  Title: (p: TextProps) => <Text level={1} {...p} />,
  Link: (p: TextProps) => <Text tag="a" {...p} />,
  Paragraph: (p: TextProps) => <Text tag="div" {...p} />,
};
export function Tag({
  children,
  color,
  className,
  style,
  onClick,
  icon,
  closable,
  closeIcon,
  onClose,
}: Box & {
  color?: string;
  icon?: React.ReactNode;
  closable?: boolean;
  closeIcon?: React.ReactNode;
  onClose?: React.MouseEventHandler;
  bordered?: boolean;
  variant?: string;
}) {
  return (
    <span
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                event.currentTarget.click();
              }
            }
          : undefined
      }
      className={cn('lm-ui-tag', color && 'lm-ui-tag-' + color, className)}
      style={{ background: color?.startsWith('#') ? color : undefined, ...style }}
    >
      {icon}
      {children}
      {closable && (
        <button type="button" aria-label="Remove" onClick={onClose}>
          {closeIcon ?? <X size={14} />}
        </button>
      )}
    </span>
  );
}
export function Spin({
  children,
  spinning = true,
  fullscreen,
  description,
  tip,
  size,
  delay = 0,
  className,
  style,
}: Box & {
  spinning?: boolean;
  description?: React.ReactNode;
  tip?: React.ReactNode;
  fullscreen?: boolean;
  /** Wait this many ms before showing, so quick loads don't flash a spinner. */
  delay?: number;
}) {
  const [waited, setWaited] = React.useState(false);
  React.useEffect(() => {
    if (!spinning || !delay) return;
    const timer = window.setTimeout(() => setWaited(true), delay);
    return () => {
      window.clearTimeout(timer);
      setWaited(false);
    };
  }, [spinning, delay]);
  const shown = spinning && (!delay || waited);
  const label = description ?? tip;
  const indicator = (
    <span
      role="status"
      aria-live="polite"
      className={cn(
        'tw:inline-flex tw:items-center tw:gap-2 tw:text-sm tw:text-primary-fg',
        fullscreen && 'tw:fixed tw:inset-0 tw:z-[1100] tw:justify-center tw:bg-background',
        children == null && className,
      )}
      style={children == null ? style : undefined}
    >
      <LoaderCircle
        aria-hidden="true"
        className="tw:animate-spin tw:motion-reduce:animate-none"
        size={size === 'small' ? 14 : size === 'large' ? 32 : 20}
      />
      {label ?? <span className="tw:sr-only">Loading</span>}
    </span>
  );
  if (children == null) return shown ? indicator : null;
  // Like antd's nested loading: the spinner sits over the content, which stays in place and dims,
  // instead of pushing it down while it loads.
  return (
    <div className={cn('tw:relative tw:min-w-0', className)} style={style} aria-busy={shown}>
      {shown && !fullscreen && (
        <div className="tw:absolute tw:inset-0 tw:z-10 tw:flex tw:items-center tw:justify-center tw:rounded-[inherit] tw:bg-card/60">
          {indicator}
        </div>
      )}
      {shown && fullscreen && indicator}
      <div className={cn('tw:transition-opacity tw:duration-(--lm-duration-fast)', shown && 'tw:pointer-events-none tw:opacity-60')}>
        {children}
      </div>
    </div>
  );
}
function Placeholder({ style, className, size, shape }: Box & { active?: boolean; shape?: string; block?: boolean }) {
  return (
    <div
      className={cn('tw:animate-pulse tw:bg-muted tw:rounded-md', className)}
      style={{
        height: typeof size === 'number' ? size : 24,
        minWidth: 32,
        borderRadius: shape === 'circle' ? '50%' : undefined,
        ...style,
      }}
    />
  );
}
// eslint-disable-next-line react-refresh/only-export-components -- compound control namespace
export const Skeleton = /* @__PURE__ */ Object.assign(
  ({
    children,
    loading = true,
    paragraph,
    style,
    className,
  }: Box & {
    loading?: boolean;
    active?: boolean;
    paragraph?: boolean | { rows?: number; width?: unknown };
    avatar?: unknown;
    round?: boolean;
  }) =>
    loading ? (
      <div className={className} style={style}>
        {Array.from(
          { length: typeof paragraph === 'object' ? (paragraph.rows ?? 3) : paragraph === false ? 1 : 3 },
          (_, i) => (
            <Placeholder key={i} style={{ height: 14, marginBlock: 8 }} />
          ),
        )}
      </div>
    ) : (
      children
    ),
  { Avatar: Placeholder, Button: Placeholder, Input: Placeholder },
);
export function Empty({
  description = 'No data',
  children,
  className,
  style,
  image,
}: Box & {
  description?: React.ReactNode;
  image?: React.ReactNode;
  styles?: unknown;
  imageStyle?: React.CSSProperties;
}) {
  return (
    <div className={cn('tw:flex tw:flex-col tw:items-center tw:gap-2 tw:px-5 tw:py-8 tw:text-center', className)} style={style}>
      {typeof image === 'string' ? (
        <img src={image} alt="" className="tw:max-h-20" />
      ) : (
        (image ?? (
          <span aria-hidden="true" className="tw:flex tw:size-10 tw:items-center tw:justify-center tw:rounded-full tw:bg-muted tw:text-muted-foreground">
            <Inbox className="tw:size-icon-lg" />
          </span>
        ))
      )}
      {description && <div className="tw:text-sm tw:text-muted-foreground">{description}</div>}
      {children && <div className="tw:mt-1 tw:flex tw:flex-wrap tw:justify-center tw:gap-2">{children}</div>}
    </div>
  );
}
Empty.PRESENTED_IMAGE_SIMPLE = null;
Empty.PRESENTED_IMAGE_DEFAULT = null;

const toneOf = (type?: string | number) =>
  type === 'error' || type === '500' || type === 500 ? 'danger' : type === 'warning' || type === '403' || type === 403 ? 'warning' : type === 'success' ? 'success' : 'info';
const toneIcons = { danger: CircleX, warning: TriangleAlert, success: CircleCheck, info: CircleAlert } as const;
const toneText = { danger: 'tw:text-danger-fg', warning: 'tw:text-warning-fg', success: 'tw:text-success-fg', info: 'tw:text-info-fg' } as const;
const toneBox = {
  danger: 'tw:border-danger-border tw:bg-danger-bg',
  warning: 'tw:border-warning-border tw:bg-warning-bg',
  success: 'tw:border-success-border tw:bg-success-bg',
  info: 'tw:border-info-border tw:bg-info-bg',
} as const;

export function Result({
  title,
  titleAs: Title = 'h2',
  subTitle,
  extra,
  icon,
  status,
  style,
  className,
}: Box & { /** `h1` when the result is the whole page. */ titleAs?: 'h1' | 'h2'; subTitle?: React.ReactNode; extra?: React.ReactNode; icon?: React.ReactNode; status?: string | number }) {
  const tone = toneOf(status);
  const Icon = toneIcons[tone];
  const code = status != null && /^\d{3}$/.test(String(status)) ? String(status) : null;
  return (
    <div className={cn('tw:flex tw:flex-col tw:items-center tw:gap-3 tw:px-6 tw:py-10 tw:text-center', className)} style={style}>
      {icon ??
        (code ? (
          <span aria-hidden="true" className="tw:text-2xl tw:font-strong tw:tabular-nums tw:text-muted-foreground">{code}</span>
        ) : (
          <span aria-hidden="true" className={cn('tw:flex tw:size-12 tw:items-center tw:justify-center tw:rounded-full tw:border tw:border-solid', toneBox[tone], toneText[tone])}>
            <Icon className="tw:size-6" />
          </span>
        ))}
      {(title ?? (code ? null : status)) != null && <Title className="tw:heading">{title ?? status}</Title>}
      {subTitle != null && <p className="tw:m-0 tw:max-w-[52ch] tw:text-md tw:text-text-secondary">{subTitle}</p>}
      {extra != null && <div className="tw:mt-2 tw:flex tw:flex-wrap tw:justify-center tw:gap-2">{extra}</div>}
    </div>
  );
}
export function Alert({
  message,
  title,
  description,
  type,
  action,
  icon,
  showIcon = true,
  style,
  className,
  closable,
  banner,
}: Box & {
  message?: React.ReactNode;
  description?: React.ReactNode;
  type?: string;
  action?: React.ReactNode;
  showIcon?: boolean;
  icon?: React.ReactNode;
  closable?: boolean;
  banner?: boolean;
}) {
  const [hide, set] = React.useState(false);
  if (hide) return null;
  const tone = toneOf(type);
  const Icon = toneIcons[tone];
  const heading = title ?? message;
  return (
    <div
      role={tone === 'danger' || tone === 'warning' ? 'alert' : 'status'}
      className={cn(
        'lm-ui-alert tw:flex tw:items-start tw:gap-3 tw:border tw:border-solid tw:px-4 tw:py-3 tw:text-md',
        banner ? 'tw:rounded-none tw:border-x-0' : 'tw:rounded-md',
        toneBox[tone],
        className,
      )}
      style={style}
    >
      {showIcon && (icon ?? <Icon aria-hidden="true" className={cn('tw:mt-0.5 tw:size-icon-md tw:shrink-0', toneText[tone])} />)}
      <div className="tw:min-w-0 tw:flex-1">
        {heading != null && <div className={cn('tw:font-medium', description ? toneText[tone] : 'tw:text-foreground')}>{heading}</div>}
        {description != null && <div className={cn('tw:text-text-secondary', heading != null && 'tw:mt-0.5')}>{description}</div>}
      </div>
      {action != null && <div className="tw:shrink-0">{action}</div>}
      {closable && (
        <button
          type="button"
          aria-label="Dismiss"
          onClick={() => set(true)}
          className="tw:-my-1 tw:-mr-2 tw:flex tw:size-control-sm tw:shrink-0 tw:items-center tw:justify-center tw:rounded-sm tw:border-0 tw:bg-transparent tw:text-muted-foreground tw:hover:bg-muted tw:hover:text-foreground tw:focus-visible:shadow-focus tw:outline-none"
        >
          <X className="tw:size-icon-sm" />
        </button>
      )}
    </div>
  );
}
export function Divider({
  children,
  style,
  type,
  dashed,
  className,
}: Box & { type?: string; orientation?: string; plain?: boolean; dashed?: boolean }) {
  const line = cn('tw:border-0 tw:border-border', dashed ? 'tw:border-dashed' : 'tw:border-solid');
  if (type === 'vertical')
    return (
      <span
        role="separator"
        aria-orientation="vertical"
        className={cn('tw:mx-2 tw:inline-block tw:h-[0.9em] tw:border-l tw:align-middle', line, className)}
        style={style}
      />
    );
  if (children == null) return <hr className={cn('tw:my-4 tw:border-t', line, className)} style={style} />;
  return (
    <div role="separator" className={cn('tw:my-4 tw:flex tw:items-center tw:gap-3 tw:text-sm tw:text-muted-foreground', className)} style={style}>
      <span className={cn('tw:flex-1 tw:border-t', line)} />
      <span className="tw:shrink-0">{children}</span>
      <span className={cn('tw:flex-1 tw:border-t', line)} />
    </div>
  );
}
// eslint-disable-next-line react-refresh/only-export-components -- compound control namespace
export const theme = {
  useToken: () => ({
    token: {
      colorText: 'var(--lm-text)',
      colorTextSecondary: 'var(--lm-text-secondary)',
      colorPrimary: 'var(--lm-primary)',
      colorPrimaryBg: 'var(--lm-primary-bg)',
      colorPrimaryBgHover: 'var(--lm-surface-muted)',
      colorPrimaryText: 'var(--lm-primary-fg)',
      colorBgContainer: 'var(--lm-surface)',
      colorBorder: 'var(--lm-border)',
      colorBorderSecondary: 'var(--lm-border)',
      colorFillAlter: 'var(--lm-surface-subtle)',
      borderRadius: 8,
      borderRadiusSM: 4,
    },
  }),
};
