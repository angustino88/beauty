import * as R from 'react';
import CoreForm, {
  Field,
  FieldContext,
  type FormInstance as Instance,
  type FormProps as CoreProps,
  type FieldProps,
  type Store,
} from '@rc-component/form';
import CoreSelect, {
  Option,
  type SelectProps as CoreSelectProps,
  type BaseOptionType,
  type DefaultOptionType,
} from '@rc-component/select';
import { Picker, RangePicker, type PickerProps, type RangePickerProps } from '@rc-component/picker';
import config from '@rc-component/picker/generate/dayjs';
import locale from '@rc-component/picker/locale/en_US';
import type { Dayjs } from 'dayjs';
import NumberInput, { type InputNumberProps } from '@rc-component/input-number';
import Segments, { type SegmentedProps } from '@rc-component/segmented';
import {
  ArrowRight,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Clock,
  X,
  Search,
  Info,
} from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import { Button, type Box } from './elements';
import { ConfigProvider, DisabledContext as Disabled, PopupContainer as Popup } from './config';
import { Tooltip } from './overlays';
export { ConfigProvider };
import Rating from '@rc-component/rate';
export function Rate({ tooltips, ...p }: R.ComponentProps<typeof Rating> & { tooltips?: string[] }) {
  return (
    <Rating
      character="★"
      characterRender={(node, info) => <span title={tooltips?.[info.index ?? 0]}>{node}</span>}
      {...p}
    />
  );
}
import Scale from '@rc-component/slider';
export function Slider({ ...p }: R.ComponentProps<typeof Scale>) {
  return <Scale {...p} />;
}
export { default as Cascader } from '@rc-component/cascader';
export type FormInstance<T = Store> = Instance<T> & {
  scrollToField: (field: string | (string | number)[], opts?: ScrollIntoViewOptions & { focus?: boolean }) => void;
};
function useForm<T = Store>(existing?: Instance<T>): [FormInstance<T>] {
  const [form] = CoreForm.useForm<T>(existing);
  return [
    Object.assign(form, {
      scrollToField(field: string | (string | number)[], opts?: ScrollIntoViewOptions & { focus?: boolean }) {
        const el = document.getElementById(Array.isArray(field) ? field.join('_') : field);
        el?.scrollIntoView(opts);
        if (opts?.focus) el?.focus();
      },
    }),
  ];
}
export type FormProps<T = Store> = CoreProps<T> & {
  layout?: string;
  requiredMark?: unknown;
  labelCol?: unknown;
  wrapperCol?: unknown;
  colon?: boolean;
  disabled?: boolean;
  size?: string;
  scrollToFirstError?: boolean | ScrollIntoViewOptions;
  labelAlign?: string;
};
function FormRoot<T = Store>({
  className,
  layout,
  requiredMark,
  disabled,
  size,
  scrollToFirstError,
  ...props
}: FormProps<T>) {
  const [form] = useForm(props.form);
  return (
    <Disabled.Provider value={!!disabled}>
      <CoreForm
        {...props}
        form={form}
        className={cn(
          'lm-ui-form',
          requiredMark === false && 'ui-no-marker',
          size && 'ui-' + size,
          'lm-ui-form-' + (layout || 'horizontal'),
          className,
        )}
        onFinishFailed={(e) => {
          if (scrollToFirstError && e.errorFields.length) form.scrollToField(e.errorFields[0].name as string[]);
          props.onFinishFailed?.(e);
        }}
      />
    </Disabled.Provider>
  );
}
type ItemProps = Omit<FieldProps, 'children'> &
  Omit<Box, 'children'> & {
    children?: R.ReactNode | ((form: Instance) => R.ReactNode);
    label?: R.ReactNode;
    required?: boolean;
    extra?: R.ReactNode;
    help?: R.ReactNode;
    noStyle?: boolean;
    hidden?: boolean;
    validateStatus?: string;
    tooltip?: R.ReactNode;
    labelCol?: unknown;
    wrapperCol?: unknown;
    hasFeedback?: boolean;
    layout?: string;
    htmlFor?: string;
  };
const Status = R.createContext<{ status?: string }>({});
function Item({
  label,
  style,
  className,
  required,
  extra,
  help,
  noStyle,
  hidden,
  validateStatus,
  tooltip,
  htmlFor,
  children,
  ...field
}: ItemProps) {
  const id = htmlFor ?? (field.name == null ? undefined : [field.name].flat().join('_'));
  const req = required ?? field.rules?.some((r) => typeof r === 'object' && r.required);
  const box = (control: R.ReactNode, error?: R.ReactNode) =>
    noStyle ? (
      control
    ) : (
      <div
        hidden={hidden}
        className={cn('lm-ui-form-item', error && 'lm-ui-form-item-has-error', className)}
        style={style}
      >
        {label != null && (
          <label htmlFor={id} className="lm-ui-form-item-label">
            {req && <span aria-hidden="true" className="ui-required" />}
            {label}
            {tooltip != null && (
              <Tooltip title={tooltip}>
                <Info aria-label={typeof tooltip === 'string' ? tooltip : 'More information'} className="lm-ui-form-item-tooltip" size={14} />
              </Tooltip>
            )}
          </label>
        )}
        <div className="lm-ui-form-item-control">
          {control}
          {(error || help) && (
            <div
              id={id ? `${id}_help` : undefined}
              role={error ? 'alert' : undefined}
              className={cn('tw:mt-1 tw:text-sm', (error || validateStatus === 'error') ? 'tw:text-danger-fg' : 'tw:text-muted-foreground')}
            >
              {error || help}
            </div>
          )}
          {extra && (
            <div id={id ? `${id}_extra` : undefined} className="tw:mt-1 tw:text-sm tw:text-muted-foreground">
              {extra}
            </div>
          )}
        </div>
      </div>
    );
  if (field.name == null && typeof children !== 'function') return box(children);
  return (
    <Field {...field}>
      {(bind, meta, form) => {
        if (typeof children === 'function') return <>{box(children(form))}</>;
        if (!R.isValidElement<Record<string, unknown>>(children)) return <>{box(children)}</>;
        const fieldId = (children.props.id as string | undefined) ?? id;
        const describedBy = [
          children.props['aria-describedby'],
          (meta.errors.length || help) && fieldId ? `${fieldId}_help` : null,
          extra && fieldId ? `${fieldId}_extra` : null,
        ].filter(Boolean).join(' ');
        const merged = {
          ...bind,
          id: fieldId,
          'aria-invalid': meta.errors.length > 0,
          'aria-required': req || undefined,
          'aria-describedby': describedBy || undefined,
        };
        for (const k of Object.keys(bind)) {
          const handler = children.props[k];
          if (typeof handler === 'function' && typeof bind[k] === 'function')
            Object.assign(merged, {
              [k]: (...args: unknown[]) => {
                bind[k](...args);
                handler(...args);
              },
            });
        }
        return (
          <Status.Provider value={{ status: meta.errors.length ? 'error' : validateStatus }}>
            {box(R.cloneElement(children, merged), meta.errors[0])}
          </Status.Provider>
        );
      }}
    </Field>
  );
}
Item.useStatus = function useStatus() {
  return R.useContext(Status);
};
// eslint-disable-next-line react-refresh/only-export-components -- compound control namespace
export const Form = /* @__PURE__ */ Object.assign(FormRoot, {
  Item,
  List: CoreForm.List,
  useForm,
  useWatch: CoreForm.useWatch,
  useFormInstance: <T,>() => R.useContext(FieldContext) as Instance<T>,
});

type Decoration = {
  size?: string;
  status?: string;
  variant?: string;
  allowClear?: boolean | { clearIcon?: R.ReactNode };
  prefix?: R.ReactNode;
  suffix?: R.ReactNode;
  addonAfter?: R.ReactNode;
  addonBefore?: R.ReactNode;
  showCount?: boolean;
  count?: unknown;
};
type InputProps = Omit<R.InputHTMLAttributes<HTMLInputElement>, 'size' | 'prefix'> &
  Decoration & {
    ref?: R.Ref<InputRef>;
    onPressEnter?: R.KeyboardEventHandler<HTMLInputElement>;
    onClear?: () => void;
  };
export type InputRef = {
  input: HTMLInputElement;
  focus: (options?: { cursor?: string }) => void;
  blur: () => void;
  select: () => void;
};
function TextInput({
  ref,
  className,
  style,
  size,
  status,
  allowClear,
  prefix,
  suffix,
  addonAfter,
  addonBefore,
  showCount,
  onPressEnter,
  onClear,
  onKeyDown,
  disabled,
  ...props
}: InputProps) {
  const node = R.useRef<HTMLInputElement>(null);
  const off = R.useContext(Disabled);
  const controlled = props.value !== undefined;
  const [typed, setTyped] = R.useState(() => String(props.defaultValue ?? '').length);
  const length = controlled ? String(props.value ?? '').length : typed;
  R.useImperativeHandle(ref, () => ({
    input: node.current!,
    focus: (opts) => {
      node.current?.focus();
      if (opts?.cursor === 'end') {
        const n = node.current?.value.length ?? 0;
        node.current?.setSelectionRange(n, n);
      }
    },
    blur: () => node.current?.blur(),
    select: () => node.current?.select(),
  }));
  const extra = !!(prefix || suffix || allowClear || addonAfter || addonBefore || showCount);
  const cls = cn('ui-field', size && 'ui-' + size, status === 'error' && 'ui-error', className);
  const input = (
    <input
      {...props}
      ref={node}
      className={cn('lm-ui-input', !extra && cls)}
      style={extra ? undefined : style}
      disabled={disabled ?? off}
      onChange={(e) => {
        if (!controlled) setTyped(e.target.value.length);
        props.onChange?.(e);
      }}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        if (e.key === 'Enter' && !e.nativeEvent.isComposing) onPressEnter?.(e);
      }}
    />
  );
  return extra ? (
    <span className={cn(cls, 'lm-ui-input-affix-wrapper')} style={style}>
      {addonBefore}
      {prefix}
      {input}
      {allowClear && length > 0 && !(disabled ?? off) && (
        <button
          type="button"
          aria-label="Clear"
          disabled={disabled ?? off}
          className="ui-clear"
          onClick={() => {
            const el = node.current;
            if (!el) return;
            Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(el, '');
            el.dispatchEvent(new Event('input', { bubbles: true }));
            if (!controlled) setTyped(0);
            onClear?.();
            el.focus();
          }}
        >
          <X size={14} />
        </button>
      )}
      {suffix}
      {showCount && (
        <span className="ui-count" aria-hidden="true">
          {length}
          {props.maxLength ? `/${props.maxLength}` : ''}
        </span>
      )}
      {addonAfter}
    </span>
  ) : (
    input
  );
}
function TextArea({
  autoSize,
  showCount,
  status,
  onPressEnter,
  className,
  style,
  disabled,
  ...props
}: R.TextareaHTMLAttributes<HTMLTextAreaElement> & {
  autoSize?: boolean | { minRows?: number; maxRows?: number };
  showCount?: boolean;
  allowClear?: boolean;
  status?: string;
  onPressEnter?: R.KeyboardEventHandler<HTMLTextAreaElement>;
}) {
  const off = R.useContext(Disabled);
  return (
    <>
      <textarea
        {...props}
        disabled={disabled ?? off}
        className={cn('lm-ui-input ui-field', status === 'error' && 'ui-error', className)}
        rows={props.rows ?? (typeof autoSize === 'object' ? autoSize.minRows : undefined)}
        style={{
          fieldSizing: autoSize ? 'content' : undefined,
          maxHeight: typeof autoSize === 'object' && autoSize.maxRows ? autoSize.maxRows + 'lh' : undefined,
          ...style,
        }}
        onKeyDown={(e) => {
          props.onKeyDown?.(e);
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) onPressEnter?.(e);
        }}
      />
      {showCount && (
        <div className="tw:mt-1 tw:text-right tw:text-xs tw:tabular-nums tw:text-muted-foreground" aria-hidden="true">
          {String(props.value ?? '').length}
          {props.maxLength ? `/${props.maxLength}` : ''}
        </div>
      )}
    </>
  );
}
function SearchInput({
  onSearch,
  enterButton,
  loading,
  style,
  className,
  ...p
}: InputProps & { onSearch?: (value: string) => void; enterButton?: R.ReactNode; loading?: boolean }) {
  const ref = R.useRef<InputRef>(null);
  return (
    <div className={cn('tw:flex tw:gap-1', className)} style={style}>
      <TextInput
        {...p}
        ref={ref}
        onPressEnter={(e) => onSearch?.(e.currentTarget.value)}
        onClear={() => onSearch?.('')}
      />
      <Button
        aria-label={enterButton && enterButton !== true ? undefined : 'Search'}
        icon={<Search />}
        loading={loading}
        onClick={() => onSearch?.(ref.current?.input.value ?? '')}
      >
        {enterButton === true ? null : enterButton}
      </Button>
    </div>
  );
}
// eslint-disable-next-line react-refresh/only-export-components -- compound control namespace
export const Input = /* @__PURE__ */ Object.assign(TextInput, { TextArea, Search: SearchInput });
export function InputNumber<T extends number | string = number>({
  size,
  status,
  addonAfter,
  ...p
}: Omit<InputNumberProps<T>, 'size'> & {
  addonAfter?: R.ReactNode;
  size?: string;
  status?: string;
  variant?: string;
}) {
  const off = R.useContext(Disabled);
  const field = (
    <NumberInput
      {...p}
      disabled={p.disabled ?? off}
      prefixCls="lm-ui-input-number"
      className={cn('ui-field', size && 'ui-' + size, status === 'error' && 'ui-error', p.className)}
    />
  );
  if (addonAfter == null) return field;
  return (
    <span className="lm-ui-input-number-group">
      {field}
      <span className="lm-ui-input-number-addon">{addonAfter}</span>
    </span>
  );
}
export type SelectProps<V = unknown, O extends BaseOptionType = DefaultOptionType> = CoreSelectProps<V, O> & {
  size?: string;
  status?: string;
  variant?: string;
  loading?: boolean;
  popupMatchSelectWidth?: boolean | number;
  popupRender?: (node: R.ReactElement) => R.ReactElement;
  onOpenChange?: (open: boolean) => void;
};
export function Select<V, O extends BaseOptionType = DefaultOptionType>({
  size,
  status,
  popupRender,
  popupMatchSelectWidth,
  onOpenChange,
  ...p
}: SelectProps<V, O>) {
  const off = R.useContext(Disabled),
    host = R.useContext(Popup);
  return (
    <CoreSelect<V, O>
      virtual={(p.options?.length ?? 0) > 100}
      listHeight={320}
      listItemHeight={32}
      prefixCls="lm-ui-select"
      getPopupContainer={host}
      popupMatchSelectWidth={popupMatchSelectWidth}
      popupRender={popupRender}
      onPopupVisibleChange={onOpenChange}
      notFoundContent="No matches"
      suffix={<ChevronDown size={14} aria-hidden="true" />}
      clearIcon={<X size={14} aria-hidden="true" />}
      {...p}
      className={cn(size && 'ui-' + size, status === 'error' && 'ui-error', p.className)}
      disabled={p.disabled ?? off}
    />
  );
}
Select.Option = Option;
/**
 * A text field with suggestions. The text is always the option's `value`: a rich option `label` is for the menu only,
 * otherwise it would be drawn in the field on top of the typed text.
 */
export function AutoComplete(p: SelectProps<string>) {
  return <Select labelRender={({ value }) => value} {...p} mode="combobox" />;
}
const dateDefaults = {
  generateConfig: config,
  locale,
  allowClear: { clearIcon: <X size={14} aria-hidden="true" /> },
  prevIcon: <ChevronLeft size={16} aria-hidden="true" />,
  nextIcon: <ChevronRight size={16} aria-hidden="true" />,
  superPrevIcon: <ChevronsLeft size={16} aria-hidden="true" />,
  superNextIcon: <ChevronsRight size={16} aria-hidden="true" />,
};
/** rc-picker draws an empty span for `allowClear: true`, so always pass the icon. */
const pickerClear = (v: PickerProps<Dayjs>['allowClear']) =>
  v === false ? false : { ...dateDefaults.allowClear, ...(typeof v === 'object' ? v : null) };
/** Dates read as "22 Dec 2026", like the rest of the app; typing 2026-12-22 still works. */
const DATE_FORMATS = ['DD MMM YYYY', 'YYYY-MM-DD', 'DD/MM/YYYY'];
const calendarIcon = <CalendarDays size={16} aria-hidden="true" />;
const clockIcon = <Clock size={16} aria-hidden="true" />;
type PickerStyle = { size?: string; status?: string; variant?: string };
type Single = Omit<PickerProps<Dayjs>, 'locale' | 'generateConfig' | 'size' | 'onChange' | 'value'> &
  PickerStyle & { value?: Dayjs | null; onChange?: (date: Dayjs, text: string) => void };
export function DatePicker({ size, status, onChange, ...p }: Single) {
  const off = R.useContext(Disabled),
    host = R.useContext(Popup);
  return (
    <Picker
      {...dateDefaults}
      format={!p.picker || p.picker === 'date' ? (p.showTime ? undefined : DATE_FORMATS) : undefined}
      suffixIcon={p.picker === 'time' ? clockIcon : calendarIcon}
      getPopupContainer={host}
      disabled={off}
      {...p}
      allowClear={pickerClear(p.allowClear)}
      onChange={(v, s) => onChange?.(Array.isArray(v) ? v[0] : v, Array.isArray(s) ? s[0] : s)}
      className={cn('ui-field', size && 'ui-' + size, status === 'error' && 'ui-error', p.className)}
    />
  );
}
/** A range has two inputs but at most one <label>: name the ones a label or placeholder doesn't. */
function RangeInput({ ref, ...p }: R.ComponentProps<'input'> & { 'date-range'?: string }) {
  const name = p.id ? undefined : p.placeholder || (p['date-range'] === 'end' ? 'End' : 'Start');
  return <input {...p} ref={ref} aria-label={p['aria-label'] ?? name} />;
}
const rangeComponents = { input: RangeInput };
function Range({
  size,
  status,
  ...p
}: Omit<RangePickerProps<Dayjs>, 'locale' | 'generateConfig' | 'size'> & PickerStyle) {
  const off = R.useContext(Disabled),
    host = R.useContext(Popup);
  return (
    <RangePicker
      {...dateDefaults}
      components={rangeComponents}
      suffixIcon={p.picker === 'time' ? clockIcon : calendarIcon}
      separator={<ArrowRight size={14} aria-hidden="true" />}
      disabled={off}
      getPopupContainer={host}
      {...p}
      allowClear={pickerClear(p.allowClear)}
      className={cn('ui-field', size && 'ui-' + size, status === 'error' && 'ui-error', p.className)}
    />
  );
}
DatePicker.RangePicker = Range;
export function TimePicker(p: Single) {
  return <DatePicker {...p} picker="time" />;
}
export function Segmented<T extends number | string>({
  size,
  block,
  options,
  ...p
}: Omit<SegmentedProps<T>, 'size' | 'options'> & {
  options: (T | { label: R.ReactNode; icon?: R.ReactNode; value: T; disabled?: boolean })[];
} & { size?: string; block?: boolean }) {
  return (
    <Segments<T>
      options={options.map((o) =>
        typeof o === 'object'
          ? {
              ...o,
              label: (
                <>
                  {o.icon}
                  {o.label}
                </>
              ),
            }
          : o,
      )}
      {...p}
      prefixCls="lm-ui-segmented"
      className={cn(block && 'tw:w-full', size && 'ui-' + size, p.className)}
    />
  );
}
type OptionValue = string | number | boolean;
type ChoiceProps = Omit<R.InputHTMLAttributes<HTMLInputElement>, 'type' | 'size' | 'value'> & {
  value?: OptionValue;
  indeterminate?: boolean;
};
type ChoiceGroup<T extends OptionValue> = Box & {
  value?: T;
  defaultValue?: T;
  onChange?: (event: { target: { value: T } }) => void;
  options?: (T | { label: R.ReactNode; value: T; disabled?: boolean })[];
  optionType?: string;
  buttonStyle?: string;
  name?: string;
};
const Group = R.createContext<{
  values: OptionValue[];
  name?: string;
  disabled?: boolean;
  change: (v: OptionValue, e: R.ChangeEvent<HTMLInputElement>) => void;
} | null>(null);
function Choice({
  kind,
  children,
  style,
  className,
  indeterminate,
  value,
  disabled,
  onChange,
  ...p
}: ChoiceProps & { kind: 'checkbox' | 'radio' }) {
  const group = R.useContext(Group),
    off = R.useContext(Disabled);
  const checked = group ? value !== undefined && group.values.includes(value) : p.checked;
  return (
    <label className={cn('lm-ui-' + kind + '-wrapper', checked && 'ui-checked', className)} style={style}>
      <input
        {...p}
        ref={(el) => {
          if (el) el.indeterminate = !!indeterminate;
        }}
        disabled={disabled ?? group?.disabled ?? off}
        type={kind}
        name={group?.name ?? p.name}
        value={String(value ?? '')}
        checked={checked}
        onChange={(e) => {
          onChange?.(e);
          if (value !== undefined) group?.change(value, e);
        }}
      />
      {children}
    </label>
  );
}
function RadioItem(p: ChoiceProps) {
  return <Choice {...p} kind="radio" />;
}
function CheckItem(p: ChoiceProps) {
  return <Choice {...p} kind="checkbox" />;
}
function RadioGroup<T extends OptionValue = OptionValue>({
  children,
  value,
  defaultValue,
  options,
  onChange,
  style,
  className,
  disabled,
  name,
  optionType,
}: ChoiceGroup<T>) {
  const id = R.useId(),
    [v, set] = R.useState(defaultValue);
  return (
    <Group.Provider
      value={{
        name: name || id,
        values: [value ?? v].filter((x) => x != null),
        disabled,
        change: (next) => {
          set(next as T);
          onChange?.({ target: { value: next as T } });
        },
      }}
    >
      <div className={cn('lm-ui-radio-group', optionType === 'button' && 'ui-buttons', className)} style={style}>
        {options?.map((x) =>
          typeof x === 'object' ? (
            <RadioItem key={String(x.value)} value={x.value} disabled={x.disabled}>
              {x.label}
            </RadioItem>
          ) : (
            <RadioItem key={String(x)} value={x}>
              {x}
            </RadioItem>
          ),
        ) ?? children}
      </div>
    </Group.Provider>
  );
}
function CheckGroup<T extends OptionValue>({
  children,
  value,
  defaultValue,
  options,
  onChange,
  style,
  className,
  disabled,
}: Omit<ChoiceGroup<T>, 'value' | 'onChange' | 'defaultValue'> & {
  value?: T[];
  defaultValue?: T[];
  onChange?: (values: T[]) => void;
}) {
  const [v, set] = R.useState<T[]>(defaultValue ?? []),
    values = value ?? v;
  return (
    <Group.Provider
      value={{
        values,
        disabled,
        change: (next, e) => {
          const result = e.target.checked ? [...values, next as T] : values.filter((x) => x !== next);
          set(result);
          onChange?.(result);
        },
      }}
    >
      <div style={style} className={cn('lm-ui-checkbox-group', className)}>
        {options?.map((x) =>
          typeof x === 'object' ? (
            <CheckItem key={String(x.value)} value={x.value} disabled={x.disabled}>
              {x.label}
            </CheckItem>
          ) : (
            <CheckItem key={String(x)} value={x}>
              {x}
            </CheckItem>
          ),
        ) ?? children}
      </div>
    </Group.Provider>
  );
}
// eslint-disable-next-line react-refresh/only-export-components -- compound control namespace
export const Radio = /* @__PURE__ */ Object.assign(RadioItem, { Button: RadioItem, Group: RadioGroup });
// eslint-disable-next-line react-refresh/only-export-components -- compound control namespace
export const Checkbox = /* @__PURE__ */ Object.assign(CheckItem, { Group: CheckGroup });
export function Switch({
  onClick,
  checked,
  value,
  defaultChecked,
  disabled,
  onChange,
  checkedChildren,
  unCheckedChildren,
  loading,
  size,
  ...p
}: Omit<Box, 'title' | 'onClick'> & {
  onClick?: (value: boolean, event: R.MouseEvent) => void;
  value?: boolean;
  checked?: boolean;
  defaultChecked?: boolean;
  onChange?: (checked: boolean) => void;
  checkedChildren?: R.ReactNode;
  unCheckedChildren?: R.ReactNode;
  loading?: boolean;
}) {
  const [v, set] = R.useState(defaultChecked),
    active = checked ?? value ?? v,
    off = R.useContext(Disabled);
  return (
    <button
      role="switch"
      type="button"
      aria-checked={!!active}
      {...p}
      disabled={disabled || loading || off}
      className={cn('lm-ui-switch', size && 'ui-' + size, active && 'ui-checked', p.className)}
      onClick={(e) => {
        set(!active);
        onChange?.(!active);
        onClick?.(!active, e);
      }}
    >
      {active ? checkedChildren : unCheckedChildren}
    </button>
  );
}
