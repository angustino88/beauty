import * as R from 'react';
import { createRoot } from 'react-dom/client';
import Hint from '@rc-component/tooltip';
type HintProps = R.ComponentProps<typeof Hint>;
import { Dialog, DialogContent, DialogTitle, DialogHeader, DialogBody, DialogFooter } from '../dialog';
import { Button, type ButtonProps, type Box } from './elements';
import { ConfigProvider } from './config';
import { cn } from '@/shared/lib/utils';
type Styles = Record<string, R.CSSProperties>;
export type TooltipProps = Partial<Omit<HintProps, 'children' | 'overlay' | 'styles'>> & {
  children?: R.ReactNode;
  title?: R.ReactNode;
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  overlayClassName?: string;
  styles?: Styles;
  arrow?: boolean | object;
  color?: string;
  getPopupContainer?: (node: HTMLElement) => HTMLElement;
  rootClassName?: string;
};
const popupHost = (node: HTMLElement) => node.closest<HTMLElement>('[data-slot="dialog-content"], [data-slot="sheet-content"]') ?? document.body;
const isPopup = (type: unknown) => type === Tooltip || type === Popover || type === Popconfirm || type === Dropdown;
function Floating({
  children,
  title,
  open,
  defaultOpen,
  onOpenChange,
  placement = 'top',
  getPopupContainer,
  overlayClassName,
  rootClassName,
  styles,
  trigger,
  mouseEnterDelay,
  mouseLeaveDelay,
  destroyOnHidden = true,
  zIndex,
  content,
  rich,
  classNames,
}: TooltipProps & { content?: R.ReactNode; rich?: boolean }) {
  if (!title && !content) return children;
  // A disabled button sends no events, and a popup inside another popup (a Popconfirm around a Tooltip) drops the
  // handlers it is given: both need an element of their own to attach to.
  const attaches = R.isValidElement(children) && !(children.props as Box).disabled && !isPopup(children.type);
  const child = attaches ? children : <span>{children}</span>;
  return (
    <Hint
      defaultVisible={defaultOpen}
      prefixCls={rich ? 'lm-ui-popover' : 'lm-ui-tooltip'}
      getTooltipContainer={getPopupContainer ?? popupHost}
      placement={placement}
      trigger={trigger ?? ['hover', 'focus']}
      mouseEnterDelay={mouseEnterDelay ?? 0.1}
      mouseLeaveDelay={mouseLeaveDelay ?? 0.12}
      destroyOnHidden={destroyOnHidden}
      zIndex={zIndex ?? 1500}
      showArrow={false}
      styles={styles}
      classNames={{ ...classNames, root: cn(classNames?.root, overlayClassName, rootClassName) }}
      {...(open === undefined ? {} : { visible: open })}
      onVisibleChange={onOpenChange}
      overlay={
        rich ? (
          <div style={styles?.body}>
            {title && <strong>{title}</strong>}
            {content}
          </div>
        ) : (
          title
        )
      }
    >
      {child}
    </Hint>
  );
}
export function Tooltip(p: TooltipProps) {
  return <Floating {...p} />;
}
export function Popover(p: TooltipProps & { content?: R.ReactNode }) {
  return <Floating {...p} rich />;
}
type ActionProps = {
  okText?: R.ReactNode;
  cancelText?: R.ReactNode;
  okButtonProps?: ButtonProps;
  cancelButtonProps?: ButtonProps;
  okType?: string;
  icon?: R.ReactNode;
};
export function Popconfirm({
  description,
  okText = 'OK',
  cancelText = 'Cancel',
  okButtonProps,
  cancelButtonProps,
  onConfirm,
  onCancel,
  icon,
  disabled,
  open,
  onOpenChange,
  okType,
  ...p
}: TooltipProps &
  ActionProps & {
    description?: R.ReactNode;
    onConfirm?: (event: R.MouseEvent) => unknown;
    onCancel?: (event: R.MouseEvent) => void;
  }) {
  const [show, set] = R.useState(false),
    [busy, wait] = R.useState(false);
  function change(v: boolean) {
    if (!disabled) {
      set(v);
      onOpenChange?.(v);
    }
  }
  return (
    <Popover
      {...p}
      trigger="click"
      open={open ?? show}
      onOpenChange={change}
      content={
        <>
          {icon}
          {description}
          <div className="tw:flex tw:gap-2 tw:justify-end tw:mt-3">
            <Button
              disabled={busy}
              {...cancelButtonProps}
              onClick={(e) => {
                e.stopPropagation();
                change(false);
                onCancel?.(e);
              }}
            >
              {cancelText}
            </Button>
            <Button
              type="primary"
              danger={okType === 'danger'}
              loading={busy}
              {...okButtonProps}
              onClick={async (e) => {
                e.stopPropagation();
                wait(true);
                try {
                  await onConfirm?.(e);
                  change(false);
                } finally {
                  wait(false);
                }
              }}
            >
              {okText}
            </Button>
          </div>
        </>
      }
    />
  );
}
export type ModalProps = Box &
  ActionProps & {
    open?: boolean;
    onCancel?: (event?: R.MouseEvent) => unknown;
    onOk?: (event?: R.MouseEvent) => unknown;
    confirmLoading?: boolean;
    closable?: boolean | { disabled?: boolean };
    mask?: boolean | { closable?: boolean };
    maskClosable?: boolean;
    keyboard?: boolean;
    footer?: R.ReactNode | ((node: R.ReactNode, buttons: { OkBtn: R.FC; CancelBtn: R.FC }) => R.ReactNode);
    width?: number | string;
    centered?: boolean;
    destroyOnHidden?: boolean;
    destroyOnClose?: boolean;
    afterClose?: () => void;
    afterOpenChange?: (open: boolean) => void;
    styles?: Styles;
    modalRender?: (node: R.ReactNode) => R.ReactNode;
    forceRender?: boolean;
    wrapClassName?: string;
    zIndex?: number;
    classNames?: Record<string, string>;
    focusTriggerAfterClose?: boolean;
    getContainer?: unknown;
    loading?: boolean;
    rootClassName?: string;
    drawer?: boolean;
    extra?: R.ReactNode;
    placement?: string;
  };
export function Modal({
  open = false,
  onCancel,
  onOk,
  title,
  children,
  confirmLoading,
  closable = true,
  mask,
  maskClosable,
  keyboard = true,
  footer,
  width = 520,
  afterClose,
  afterOpenChange,
  styles,
  style,
  className,
  modalRender,
  okText = 'OK',
  cancelText = 'Cancel',
  okButtonProps,
  cancelButtonProps,
  okType,
  drawer,
  extra,
  rootClassName,
  placement = 'right',
  classNames,
  zIndex,
  wrapClassName,
}: ModalProps) {
  const host = R.useRef<HTMLDivElement>(null);
  // antd placed a non-centred modal with style.top (e.g. top: '10%'). The kit dialog is centred
  // with a -50% shift, so keep the horizontal shift, drop the vertical one and fit the height.
  const top = drawer || style?.top === undefined ? undefined : typeof style.top === 'number' ? `${style.top}px` : style.top;
  const lastRef = R.useRef(false);
  R.useEffect(() => {
    if (open !== lastRef.current) {
      lastRef.current = open;
      afterOpenChange?.(open);
      if (!open) afterClose?.();
    }
  }, [open, afterClose, afterOpenChange]);
  const cancel = () => {
    if (!confirmLoading) onCancel?.();
  };
  const CancelBtn = () => (
    <Button disabled={confirmLoading} onClick={cancel} {...cancelButtonProps}>
      {cancelText}
    </Button>
  );
  const OkBtn = () => (
    <Button type="primary" danger={okType === 'danger'} loading={confirmLoading} onClick={onOk} {...okButtonProps}>
      {okText}
    </Button>
  );
  const actions = (
    <>
      {CancelBtn()}
      {OkBtn()}
    </>
  );
  const body = (
    <DialogContent
      aria-describedby={undefined}
      ref={host}
      className={cn(
        drawer ? 'lm-ui-drawer' : 'lm-ui-modal',
        drawer && placement === 'left' && 'ui-left',
        rootClassName,
        wrapClassName,
        className,
        classNames?.root,
      )}
      style={{
        maxWidth: 'calc(100vw - 24px)',
        width,
        zIndex,
        ...(drawer
          ? {
              top: 0,
              left: placement === 'left' ? 0 : 'auto',
              right: placement === 'left' ? 'auto' : 0,
              translate: 'none',
              height: '100dvh',
              maxHeight: '100dvh',
              borderRadius: 0,
            }
          : {}),
        ...styles?.container,
        ...style,
        ...(top ? { top, translate: '-50% 0', maxHeight: `calc(100dvh - 2 * ${top})` } : {}),
      }}
      showCloseButton={!!closable}
      closeDisabled={!!confirmLoading || (typeof closable === 'object' && closable.disabled)}
      onEscapeKeyDown={(e) => {
        // The dialog hears Esc before the focused field does: a part that uses Esc itself says so.
        if (!keyboard || confirmLoading || document.activeElement?.closest('[data-keeps-escape]') || host.current?.querySelector('.lm-ui-select-open,.rc-picker-open'))
          e.preventDefault();
      }}
      onPointerDownOutside={(e) => {
        if (maskClosable === false || (typeof mask === 'object' && mask.closable === false) || confirmLoading)
          e.preventDefault();
      }}
    >
      {title || extra ? (
        <DialogHeader style={styles?.header}>
          <DialogTitle variant={drawer ? undefined : 'form'}>{title}</DialogTitle>
          {extra}
        </DialogHeader>
      ) : (
        <DialogTitle className="tw:sr-only">Dialog</DialogTitle>
      )}
      <ConfigProvider getPopupContainer={() => host.current ?? document.body}>
        <DialogBody
          className={cn(drawer ? 'lm-ui-drawer-body tw:flex-1' : 'lm-ui-modal-body', classNames?.body)}
          style={styles?.body}
        >
          {children}
        </DialogBody>
      </ConfigProvider>
      {footer !== null && footer !== false && (
        <DialogFooter style={styles?.footer} className="lm-ui-modal-footer">
          {typeof footer === 'function' ? footer(actions, { OkBtn, CancelBtn }) : (footer ?? actions)}
        </DialogFooter>
      )}
    </DialogContent>
  );
  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) cancel();
      }}
    >
      {modalRender ? modalRender(body) : body}
    </Dialog>
  );
}
Modal.confirm = function confirm({
  content,
  icon,
  onCancel,
  onOk,
  ...props
}: ModalProps & { content?: R.ReactNode }) {
  const node = document.createElement('div');
  document.body.appendChild(node);
  const root = createRoot(node);
  function destroy() {
    root.unmount();
    node.remove();
  }
  function Prompt() {
    const [busy, set] = R.useState(false);
    return (
      <Modal
        {...props}
        open
        confirmLoading={busy}
        closable={false}
        maskClosable={false}
        onCancel={() => {
          onCancel?.();
          destroy();
        }}
        onOk={async () => {
          set(true);
          try {
            await onOk?.();
            destroy();
          } catch {
            set(false);
          }
        }}
      >
        {icon}
        {content}
      </Modal>
    );
  }
  root.render(<Prompt />);
  return { destroy };
};
export function Drawer({
  onClose,
  width,
  size,
  ...p
}: ModalProps & { onClose?: (event?: R.MouseEvent) => void; rootClassName?: string }) {
  return <Modal drawer width={width ?? (size === 'large' ? 736 : 420)} footer={null} onCancel={onClose} {...p} />;
}
type MenuClick = (info: { key: string; domEvent: R.MouseEvent }) => void;
type Entry = {
  key?: R.Key;
  label?: R.ReactNode;
  type?: string;
  icon?: R.ReactNode;
  danger?: boolean;
  disabled?: boolean;
  onClick?: MenuClick;
  children?: Entry[];
  title?: string;
};
export type MenuProps = { items?: Entry[]; onClick?: MenuClick; selectable?: boolean };
export function Dropdown({
  menu,
  open,
  onOpenChange,
  popupRender,
  children,
  ...p
}: TooltipProps & { menu?: MenuProps; popupRender?: (node: R.ReactElement) => R.ReactNode; disabled?: boolean }) {
  const [show, set] = R.useState(false);
  function change(v: boolean) {
    set(v);
    onOpenChange?.(v);
  }
  function items(entries: Entry[] = []): R.ReactNode {
    return entries.map((e, i) =>
      !e ? null : e.type === 'divider' ? (
        <hr key={i} role="separator" className="tw:my-1" />
      ) : e.type === 'group' ? (
        <R.Fragment key={e.key ?? i}>
          <div role="presentation" className="tw:px-2 tw:pt-2 tw:pb-1 tw:text-xs tw:font-medium tw:text-muted-foreground">
            {e.label}
          </div>
          {e.children && items(e.children)}
        </R.Fragment>
      ) : (
        <R.Fragment key={e.key ?? i}>
          <Button
            role="menuitem"
            tabIndex={-1}
            variant="text"
            block
            title={e.title}
            className="lm-ui-menu-item tw:justify-start"
            disabled={e.disabled}
            danger={e.danger}
            icon={e.icon}
            onClick={(domEvent) => {
              domEvent.stopPropagation();
              change(false);
              const arg = { key: String(e.key), domEvent };
              e.onClick?.(arg);
              menu?.onClick?.(arg);
            }}
          >
            {e.label}
          </Button>
          {e.children && items(e.children)}
        </R.Fragment>
      ),
    );
  }
  // Menu semantics and keys: arrows, Home and End move between items, Escape closes. The menu
  // takes focus when it opens so the keys work straight away, as in a native menu.
  const node = (
    <div
      role="menu"
      tabIndex={-1}
      className="lm-ui-menu tw:flex tw:min-w-40 tw:flex-col tw:outline-none"
      ref={(el) => {
        if (el && !el.contains(document.activeElement)) requestAnimationFrame(() => el.focus({ preventScroll: true }));
      }}
      onKeyDown={(event) => {
        const list = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]:not(:disabled)'));
        const at = list.indexOf(document.activeElement as HTMLElement);
        const go = (i: number) => {
          event.preventDefault();
          list[(i + list.length) % list.length]?.focus();
        };
        if (event.key === 'ArrowDown') go(at + 1);
        else if (event.key === 'ArrowUp') go(at < 0 ? -1 : at - 1);
        else if (event.key === 'Home') go(0);
        else if (event.key === 'End') go(-1);
        else if (event.key === 'Escape') {
          event.preventDefault();
          change(false);
        }
      }}
    >
      {items(menu?.items)}
    </div>
  );
  return (
    <Popover
      placement="bottomRight"
      {...p}
      open={open ?? show}
      onOpenChange={change}
      content={popupRender ? popupRender(node) : node}
    >
      {children}
    </Popover>
  );
}
