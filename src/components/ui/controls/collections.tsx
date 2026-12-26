import * as R from 'react';
import CoreTabs, { type TabsProps } from '@rc-component/tabs';
import CoreCollapse from '@rc-component/collapse';
import Picture from '@rc-component/image';
import { cn } from '@/shared/lib/utils';
import { type Box, Spin, Empty, Skeleton } from './elements';
function Shell({ className, ...p }: R.ComponentProps<'div'>) {
  return <div className={cn('lm-ui-layout', className)} {...p} />;
}
function Sider({
  width,
  collapsedWidth,
  collapsed,
  children,
  style,
  className,
}: Box & { width?: number; collapsedWidth?: number; collapsed?: boolean }) {
  const w = collapsed ? collapsedWidth : width;
  return (
    <aside
      className={cn('lm-ui-layout-sider', collapsed && 'lm-ui-layout-sider-collapsed', className)}
      style={{ width: w, minWidth: w, maxWidth: w, flex: '0 0 ' + w + 'px', ...style }}
    >
      <div className="lm-ui-layout-sider-children">{children}</div>
    </aside>
  );
}
// eslint-disable-next-line react-refresh/only-export-components -- compound control namespace
export const Layout = /* @__PURE__ */ Object.assign(Shell, {
  Sider,
  Header: ({ className, ...p }: R.ComponentProps<'header'>) => (
    <header className={cn('lm-ui-layout-header', className)} {...p} />
  ),
  Content: ({ className, ...p }: R.ComponentProps<'main'>) => (
    <main className={cn('lm-ui-layout-content', className)} {...p} />
  ),
});
export function Card({
  children,
  style,
  className,
  styles,
  extra,
  title,
  size,
  loading,
  onClick,
  actions,
  cover,
  variant,
  bordered,
  hoverable,
}: Box & {
  styles?: Record<string, R.CSSProperties>;
  extra?: R.ReactNode;
  loading?: boolean;
  actions?: R.ReactNode[];
  cover?: R.ReactNode;
  variant?: string;
  bordered?: boolean;
  hoverable?: boolean;
  classNames?: Record<string, string>;
}) {
  return (
    <section
      onClick={onClick}
      className={cn(
        'lm-ui-card tw:min-w-0 tw:rounded-lg tw:bg-card tw:transition-[box-shadow,border-color] tw:duration-(--lm-duration-fast) tw:ease-standard',
        size === 'small' && 'lm-ui-card-small',
        variant !== 'borderless' && bordered !== false && 'lm-ui-card-bordered tw:border tw:border-solid tw:border-border',
        (hoverable || onClick) && 'lm-ui-card-hoverable tw:hover:border-border-strong tw:hover:shadow-md',
        className,
      )}
      style={style}
    >
      {(title || extra) && (
        <div className="lm-ui-card-head tw:border-0 tw:border-b tw:border-solid tw:border-border tw:px-5 tw:py-3" style={styles?.header}>
          <div className="lm-ui-card-head-wrapper tw:flex tw:items-center tw:justify-between tw:gap-3">
            <div className="lm-ui-card-head-title tw:min-w-0 tw:text-lg tw:font-strong">{title}</div>
            {extra}
          </div>
        </div>
      )}
      {cover}
      <div className={cn('lm-ui-card-body tw:min-w-0', size === 'small' ? 'tw:p-3' : 'tw:p-6')} style={styles?.body} aria-busy={loading || undefined}>
        {loading ? <Skeleton active paragraph={{ rows: 3 }} /> : children}
      </div>
      {actions && actions.length > 0 && (
        <ul className="lm-ui-card-actions tw:m-0 tw:flex tw:list-none tw:border-0 tw:border-t tw:border-solid tw:border-border tw:p-0">
          {actions.map((action, i) => (
            <li key={i} className="tw:flex tw:flex-1 tw:justify-center tw:border-0 tw:border-solid tw:border-border-subtle tw:p-2 tw:not-first:border-s">{action}</li>
          ))}
        </ul>
      )}
    </section>
  );
}
export function Tabs({
  size,
  tabPosition,
  tabPlacement,
  variant,
  destroyOnHidden,
  centered,
  ...p
}: TabsProps & { size?: string; type?: string; variant?: string; centered?: boolean; tabPlacement?: string }) {
  const root = R.useRef<HTMLDivElement>(null);
  // The library names the whole bar the tab list, although it also holds the "more" button and any extra buttons.
  // Only the element that directly holds the tabs may have that role.
  R.useLayoutEffect(() => {
    const bar = root.current?.querySelector(':scope > .lm-ui-tabs-nav');
    const list = bar?.querySelector('.lm-ui-tabs-nav-list');
    if (!bar || !list) return;
    for (const name of ['role', 'aria-orientation']) {
      const value = bar.getAttribute(name);
      if (value) list.setAttribute(name, value);
      bar.removeAttribute(name);
    }
  }, [tabPosition, tabPlacement]);
  return (
    <CoreTabs
      ref={root}
      {...p}
      prefixCls="lm-ui-tabs"
      tabPosition={tabPosition ?? (tabPlacement as TabsProps['tabPosition'])}
      destroyOnHidden={destroyOnHidden}
      className={cn(size && 'ui-' + size, variant, centered && 'tw:text-center', p.className)}
    />
  );
}
export function Collapse({
  ghost,
  bordered,
  size,
  ...p
}: R.ComponentProps<typeof CoreCollapse> & {
  ghost?: boolean;
  size?: string;
  bordered?: boolean;
  expandIconPlacement?: string;
}) {
  return (
    <CoreCollapse
      {...p}
      className={cn(ghost && 'ui-ghost', bordered && 'ui-bordered', size && 'ui-' + size, p.className)}
      prefixCls="lm-ui-collapse"
    />
  );
}
export function Image({
  preview,
  ...p
}: Omit<R.ComponentProps<typeof Picture>, 'preview'> & { preview?: boolean | object }) {
  return <Picture {...p} preview={preview} />;
}
type Item = Box & { label?: R.ReactNode; span?: number; key?: R.Key };
function Entry({ children }: Item) {
  return children;
}
export function Descriptions({
  title,
  items,
  column = 3,
  bordered,
  style,
  className,
  children,
  extra,
}: Box & {
  items?: Item[];
  column?: number | object;
  bordered?: boolean;
  extra?: R.ReactNode;
  layout?: string;
  styles?: object;
  colon?: boolean;
}) {
  const entries =
    items ??
    R.Children.toArray(children)
      .filter(R.isValidElement<Item>)
      .map((x) => x.props);
  return (
    <section className={cn('lm-ui-descriptions', className)} style={style}>
      {title}
      {extra}
      <dl
        className={cn('ui-descriptions', bordered && 'ui-bordered')}
        style={{ gridTemplateColumns: 'repeat(' + (typeof column === 'number' ? column : 2) + ',minmax(0,1fr))' }}
      >
        {entries.map(
          (x, i) =>
            x && (
              <div
                key={x.key ?? i}
                style={{
                  gridColumn: 'span ' + Math.min(x.span || 1, typeof column === 'number' ? column : 2),
                  ...x.style,
                }}
              >
                <dt>{x.label}</dt>
                <dd>{x.children}</dd>
              </div>
            ),
        )}
      </dl>
    </section>
  );
}
Descriptions.Item = Entry;
function Meta({ avatar, title, description }: Box & { avatar?: R.ReactNode; description?: R.ReactNode }) {
  return (
    <div className="tw:flex tw:items-center tw:gap-3">
      {avatar}
      <div>
        <strong>{title}</strong>
        <div>{description}</div>
      </div>
    </div>
  );
}
function ListItem({
  onClick,
  children,
  actions,
  extra,
  className,
  style,
}: Box & { actions?: R.ReactNode[]; extra?: R.ReactNode }) {
  return (
    <div onClick={onClick} className={cn('lm-ui-list-item', className)} style={style}>
      {children}
      {extra}
      <div className="tw:flex tw:flex-wrap tw:gap-2">{actions}</div>
    </div>
  );
}
ListItem.Meta = Meta;
export function List<T>({
  dataSource = [],
  renderItem,
  loading,
  locale,
  header,
  footer,
  style,
  className,
  rowKey,
  bordered,
}: Box & {
  dataSource?: T[];
  renderItem?: (item: T, i: number) => R.ReactNode;
  loading?: boolean;
  locale?: { emptyText?: R.ReactNode };
  header?: R.ReactNode;
  footer?: R.ReactNode;
  split?: boolean;
  itemLayout?: string;
  rowKey?: string | ((item: T) => R.Key);
  bordered?: boolean;
}) {
  const keyOf = (item: T, i: number): R.Key =>
    typeof rowKey === 'function' ? rowKey(item) : rowKey ? ((item as Record<string, R.Key>)[rowKey] ?? i) : i;
  const body = dataSource?.length
    ? dataSource.map((x, i) => <R.Fragment key={keyOf(x, i)}>{renderItem?.(x, i)}</R.Fragment>)
    : loading
      ? <Skeleton active paragraph={{ rows: 3 }} />
      : (locale?.emptyText ?? <Empty />);
  return (
    <div className={cn(bordered && 'ui-bordered tw:rounded-md tw:px-4', className)} style={style}>
      {header}
      {/* With rows on screen, a reload dims them under a spinner instead of blanking the list. */}
      {loading && dataSource?.length ? <Spin spinning>{body}</Spin> : body}
      {footer}
    </div>
  );
}
List.Item = ListItem;
export function Avatar({
  children,
  src,
  alt,
  onError,
  shape,
  icon,
  size = 32,
  style,
  className,
  onClick,
}: Box & { src?: string; alt?: string; onError?: () => boolean; icon?: R.ReactNode; shape?: string }) {
  return (
    <span
      onClick={onClick}
      className={cn('lm-ui-avatar', className)}
      style={{ width: size, height: size, borderRadius: shape === 'square' ? 6 : undefined, ...style }}
    >
      {src ? <img onError={onError} alt={alt ?? ''} src={src} /> : (children ?? icon)}
    </span>
  );
}
Avatar.Group = ({ children, max, 'aria-label': label }: Box & { max?: { count: number }; 'aria-label'?: string }) => {
  const items = R.Children.toArray(children);
  const limit = max?.count ?? items.length;
  return (
    <div className="tw:flex tw:items-center" role="group" aria-label={label}>
      {items.slice(0, limit)}
      {items.length > limit && <Avatar size={24}>+{items.length - limit}</Avatar>}
    </div>
  );
};
export function Badge({
  children,
  count,
  dot,
  status,
  color,
  text,
  style,
  className,
}: Box & {
  count?: R.ReactNode;
  dot?: boolean;
  status?: string;
  color?: string;
  text?: R.ReactNode;
  overflowCount?: number;
  offset?: number[];
  showZero?: boolean;
}) {
  return (
    <span className={cn('tw:relative', className)}>
      {children}
      {(dot || status || !!count) && (
        <span
          style={{ background: color ?? 'var(--lm-' + (status || 'danger') + '-solid)', ...style }}
          className="tw:inline-block tw:rounded-full tw:min-w-2 tw:min-h-2 tw:text-white"
        >
          {count}
        </span>
      )}
      {text}
    </span>
  );
}
export function Progress({
  type,
  size,
  strokeWidth = 6,
  railColor,
  trailColor,
  percent = 0,
  showInfo = true,
  strokeColor,
  style,
  format,
}: Box & {
  percent?: number;
  strokeColor?: string | object;
  showInfo?: boolean;
  format?: (n: number) => R.ReactNode;
  status?: string;
  type?: string;
  trailColor?: string;
  railColor?: string;
  strokeWidth?: number;
}) {
  if (type === 'dashboard' || type === 'circle') {
    const arc = type === 'dashboard' ? 75 : 100;
    const diameter = typeof size === 'number' ? size : 120;
    const value = Math.max(0, Math.min(percent, 100));
    return (
      <span
        role="progressbar"
        aria-valuenow={value}
        className="tw:relative tw:inline-grid tw:place-items-center"
        style={{ width: diameter, height: diameter, ...style }}
      >
        <svg
          className="tw:absolute tw:inset-0"
          viewBox="0 0 100 100"
          fill="none"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
        >
          <g transform={`rotate(${arc === 75 ? 135 : -90} 50 50)`}>
            <circle
              cx="50"
              cy="50"
              r={50 - strokeWidth / 2}
              pathLength="100"
              stroke={railColor ?? trailColor ?? 'var(--lm-border)'}
              strokeDasharray={arc + ' 100'}
            />
            {value > 0 && (
              <circle
                cx="50"
                cy="50"
                r={50 - strokeWidth / 2}
                pathLength="100"
                stroke={typeof strokeColor === 'string' ? strokeColor : 'var(--lm-primary)'}
                strokeDasharray={(arc * value) / 100 + ' 100'}
              />
            )}
          </g>
        </svg>
        {showInfo && (format ? format(percent) : percent + '%')}
      </span>
    );
  }
  return (
    <span style={style}>
      <progress
        value={percent}
        max={100}
        style={{ accentColor: typeof strokeColor === 'string' ? strokeColor : 'var(--lm-primary)' }}
      />
      {showInfo && (format ? format(percent) : percent + '%')}
    </span>
  );
}
export function Statistic({
  title,
  value,
  suffix,
  prefix,
  style,
  precision,
  valueStyle,
}: Box & {
  value?: number | string;
  suffix?: R.ReactNode;
  prefix?: R.ReactNode;
  precision?: number;
  valueStyle?: R.CSSProperties;
  styles?: object;
}) {
  return (
    <div style={style}>
      {title}
      <h2 style={valueStyle}>
        {prefix}
        {typeof value === 'number' && precision ? value.toFixed(precision) : value}
        {suffix}
      </h2>
    </div>
  );
}
export function Timeline({
  items,
  style,
  className,
}: Box & {
  items?: Array<{
    label?: R.ReactNode;
    title?: R.ReactNode;
    children?: R.ReactNode;
    content?: R.ReactNode;
    color?: string;
    dot?: R.ReactNode;
    icon?: R.ReactNode;
  }>;
  mode?: string;
}) {
  return (
    <ol style={style} className={className}>
      {items?.map((x, i) => (
        <li key={i}>
          {x.dot ?? x.icon}
          {x.title ?? x.label}
          {x.content ?? x.children}
        </li>
      ))}
    </ol>
  );
}
