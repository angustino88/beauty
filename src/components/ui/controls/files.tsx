import Transport, { type RcFile, type UploadProps as TransportProps } from '@rc-component/upload';
import { useRef, useState } from 'react';
import { Button } from './elements';
import { cn } from '@/shared/lib/utils';
export type { RcFile };
export type UploadFile = {
  uid: string;
  name: string;
  status?: 'done' | 'error' | 'uploading' | 'removed';
  url?: string;
  thumbUrl?: string;
  originFileObj?: RcFile;
  size?: number;
  type?: string;
  percent?: number;
  response?: unknown;
};
export type UploadProps = Omit<TransportProps, 'onChange' | 'beforeUpload' | 'customRequest'> & {
  customRequest?: (options: Parameters<NonNullable<TransportProps['customRequest']>>[0]) => void;
  beforeUpload?: (file: RcFile, list: RcFile[]) => unknown;
  fileList?: UploadFile[];
  defaultFileList?: UploadFile[];
  showUploadList?: boolean | object;
  listType?: string;
  maxCount?: number;
  onChange?: (info: { file: UploadFile; fileList: UploadFile[] }) => void;
  onRemove?: (file: UploadFile) => unknown;
  onPreview?: (file: UploadFile) => void;
  drag?: boolean;
};
export function Upload({
  beforeUpload,
  fileList,
  defaultFileList = [],
  listType,
  showUploadList = true,
  maxCount,
  onChange,
  onRemove,
  onPreview,
  drag,
  className,
  ...p
}: UploadProps) {
  const [local, set] = useState(defaultFileList),
    pending = useRef<UploadFile[]>([]);
  const files = fileList ?? local;
  function update(file: UploadFile) {
    const map = new Map(pending.current.map((x) => [x.uid, x]));
    if (file.status === 'removed') map.delete(file.uid);
    else map.set(file.uid, { ...map.get(file.uid), ...file });
    const list = [...map.values()].slice(maxCount ? -maxCount : 0);
    pending.current = list;
    set(list);
    onChange?.({ file, fileList: list });
  }
  return (
    <div className={cn('lm-ui-upload-wrapper', drag && 'lm-ui-upload-drag', className)}>
      <Transport
        {...p}
        beforeUpload={async (file, list) => {
          if (list[0] === file) pending.current = files;
          const result = await beforeUpload?.(file, list);
          if (result === Upload.LIST_IGNORE) return false;
          const send = result !== false && !!(p.action || p.customRequest);
          update({
            name: file.name,
            uid: file.uid,
            originFileObj: file,
            type: file.type,
            size: file.size,
            status: send ? 'uploading' : undefined,
          });
          return send ? (result instanceof Blob ? result : true) : false;
        }}
        onSuccess={(response, f) => update({ name: f.name, uid: f.uid, status: 'done', response })}
        onError={(_, response, f) => update({ name: f.name, uid: f.uid, status: 'error', response })}
      />
      {showUploadList &&
        files.map((f) => (
          <div key={f.uid} className="tw:flex tw:items-center tw:gap-2 tw:text-left">
            {(f.thumbUrl || f.url) && listType?.startsWith('picture') && (
              <img src={f.thumbUrl || f.url} alt="" width={48} />
            )}
            <a className="tw:min-w-0 tw:wrap-anywhere" href={f.url} onClick={() => onPreview?.(f)}>
              {f.name}
            </a>
            <Button
              size="small"
              disabled={p.disabled}
              onClick={async () => {
                if ((await onRemove?.(f)) !== false) {
                  pending.current = files;
                  update({ ...f, status: 'removed' });
                }
              }}
            >
              Remove
            </Button>
          </div>
        ))}
    </div>
  );
}
Upload.Dragger = (p: UploadProps) => <Upload {...p} drag />;
Upload.LIST_IGNORE = Symbol('ignore');
