import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import {
  Button,
  Card,
  Empty,
  Form,
  Input,
  List,
  Modal,
  Segmented,
  Select,
  Slider,
  Space,
  Tabs,
  Tag,
  Typography,
  theme,
} from "@/components/ui/controls";
import { Table } from "@/components/tables/Table";
import { DeleteOutlined, PlusOutlined } from "@/shared/icons";
import {
  classifyModelGroup,
  countModelGroups,
  MODEL_GROUPS,
  type ModelGroup,
} from "../modelGroup";
import {
  assetCacheKey,
  resolveAsset,
  useDeleteVisualModelAssetMutation,
  useSelectVisualModelMutation,
  useUpdateVisualModelAssetMutation,
  useUploadVisualModelAssetMutation,
  useVisualModelAssetsQuery,
  useVisualModelSelectionsQuery,
  type AssetDetails,
  type ModelSegment,
  type VisualModel,
  type VisualModelAsset,
  type VisualModelSelection,
} from "@/features/interactive-dashboard/models/api";
import { ModelPreview } from "@/features/interactive-dashboard/models/ModelPreview";
import { validateGlb } from "@/features/interactive-dashboard/models/validateGlb";
import { getApiErrorMessage, notify } from "@/shared/notifications";
import { TableEmpty } from '@/shared/components/TableEmpty';

const size = (bytes: number) =>
  bytes < 1024 * 1024
    ? Math.max(1, Math.round(bytes / 1024)) + " KB"
    : (bytes / 1024 / 1024).toFixed(1) + " MB";

const EMPTY_DETAILS: AssetDetails = {
  name: "",
  source_url: "",
  license: "",
  rotation: 0,
  surface: 1,
};

/** The form edits the work surface in whole percent; integer slider steps avoid float rounding churn. */
type DetailsForm = Omit<AssetDetails, "surface"> & { surface_pct: number };
const toForm = (details: AssetDetails): DetailsForm => {
  const { surface, ...rest } = details;
  return { ...rest, surface_pct: Math.round(surface * 100) };
};
const fromForm = (values: Partial<DetailsForm>): AssetDetails => {
  const { surface_pct, ...rest } = values;
  return { ...EMPTY_DETAILS, ...rest, surface: (surface_pct ?? 100) / 100 };
};

/** Name, attribution and placement of a library model. */
function DetailsFields() {
  // Values are shown in the labels: slider tooltips re-align endlessly inside an animating modal.
  const form = Form.useFormInstance<DetailsForm>();
  const rotation = Form.useWatch("rotation", form) ?? 0;
  const surfacePct = Form.useWatch("surface_pct", form) ?? 100;
  return (
    <>
      <Form.Item
        name="name"
        label="Name"
        rules={[{ required: true, message: "Name the model." }]}
      >
        <Input maxLength={160} />
      </Form.Item>
      <Form.Item
        name="rotation"
        label={`Facing rotation · ${rotation}°`}
        extra="Turn the model so its front faces the room."
      >
        <Slider min={-180} max={180} step={1} ariaLabelForHandle="Facing rotation in degrees" />
      </Form.Item>
      <Form.Item
        name="surface_pct"
        label={`Work surface · ${surfacePct}% of height`}
        extra="Where benches and instruments sit when stations or benches use this model, e.g. the desk top."
      >
        <Slider min={0} max={100} step={1} ariaLabelForHandle="Work surface in percent of height" />
      </Form.Item>
      <Form.Item
        name="source_url"
        label="Source URL"
        rules={[{ type: "url", message: "Enter a full URL." }]}
      >
        <Input placeholder="https://" />
      </Form.Item>
      <Form.Item name="license" label="License / attribution">
        <Input maxLength={255} />
      </Form.Item>
    </>
  );
}

function UploadModal({
  open,
  onClose,
  onUploaded,
}: {
  open: boolean;
  onClose: () => void;
  onUploaded: (asset: VisualModelAsset) => void;
}) {
  const [form] = Form.useForm<DetailsForm>();
  const [upload, uploading] = useUploadVisualModelAssetMutation();
  const [file, setFile] = useState<File>();
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [preparing, setPreparing] = useState(false);
  const [status, setStatus] = useState<"loading" | "ready" | "failed" | "timeout" | "unavailable">("loading");
  const request = useRef(0);
  const automaticName = useRef(true);
  const activeUrl = useRef("");
  const rotation = Form.useWatch("rotation", form) ?? 0;
  const surface = (Form.useWatch("surface_pct", form) ?? 100) / 100;
  const pending = preparing || (!!file && status === "loading");
  const disabled = !file || pending || status === "failed";

  const release = useCallback(() => {
    request.current++;
    if (activeUrl.current) URL.revokeObjectURL(activeUrl.current);
    activeUrl.current = "";
  }, []);
  useEffect(() => release, [release]);

  const loaded = useCallback(() => {
    if (url === activeUrl.current) setStatus("ready");
  }, [url]);
  // Without WebGL the preview can never load: allow the validated file at once instead of waiting.
  const unavailable = useCallback(() => {
    if (url === activeUrl.current) setStatus((value) => (value === "loading" ? "unavailable" : value));
  }, [url]);

  useEffect(() => {
    if (!url || status !== "loading") return;
    const timer = window.setTimeout(() => {
      if (activeUrl.current === url)
        setStatus((value) => value === "loading" ? "timeout" : value);
    }, 10_000);
    return () => window.clearTimeout(timer);
  }, [url, status]);

  const reset = () => {
    release();
    automaticName.current = true;
    form.resetFields();
    setFile(undefined);
    setUrl("");
    setError("");
    setPreparing(false);
  };

  const choose = async (candidate?: File) => {
    if (!candidate) return;
    const current = ++request.current;
    setPreparing(true);
    setError("");
    try {
      await validateGlb(candidate);
      if (current !== request.current) return;
      const next = URL.createObjectURL(candidate);
      if (activeUrl.current) URL.revokeObjectURL(activeUrl.current);
      activeUrl.current = next;
      setFile(candidate);
      setUrl(next);
      setStatus("loading");
      if (automaticName.current)
        form.setFieldValue("name", candidate.name.replace(/\.glb$/i, ""));
    } catch (failure) {
      if (current === request.current) setError((failure as Error).message);
    } finally {
      if (current === request.current) setPreparing(false);
    }
  };

  const preview: VisualModel | undefined = url
    ? {
        cacheKey: url,
        url,
        rotation,
        surface,
        scale: 1,
        offset_x: 0,
        offset_y: 0,
        offset_z: 0,
      }
    : undefined;

  return (
    <Modal
      open={open}
      title="Upload a 3D model"
      width={920}
      okText="Add to library"
      okButtonProps={{ disabled, loading: uploading.isLoading }}
      onCancel={() => {
        reset();
        onClose();
      }}
      onOk={async () => {
        if (!file || disabled) return;
        const current = request.current;
        const details = fromForm(await form.validateFields());
        if (current !== request.current) return;
        const body = new FormData();
        Object.entries(details).forEach(([key, value]) =>
          body.set(key, String(value ?? "")),
        );
        body.set("file", file);
        try {
          const { asset, created } = await upload(body).unwrap();
          if (created) notify.success(`“${asset.name}” added to the library`);
          else
            notify.info("This file is already in the library", {
              description: `It is stored as “${asset.name}”.`,
            });
          reset();
          onUploaded(asset);
        } catch (failure) {
          setError(getApiErrorMessage(failure, "Unable to upload the model."));
        }
      }}
      destroyOnHidden
    >
      <div className="tw:grid tw:grid-cols-1 tw:gap-5 tw:md:grid-cols-[minmax(260px,320px)_minmax(0,1fr)]">
        <Form form={form} name="upload-model" onValuesChange={(changed) => {
          if ("name" in changed) automaticName.current = !changed.name;
        }} layout="vertical" initialValues={toForm(EMPTY_DETAILS)}>
          <Form.Item
            label="GLB file"
            extra="Up to 15 MB with embedded textures. Draco/Meshopt geometry and KTX2/WebP textures are supported."
            validateStatus={error ? "error" : undefined}
            help={error || undefined}
          >
            <input
              type="file"
              aria-label="GLB file"
              accept=".glb,model/gltf-binary"
              disabled={uploading.isLoading}
              onChange={(e) => {
                void choose(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </Form.Item>
          <div role="status">
            {pending ? "Preparing preview…" : file && `${file.name} · ${Math.ceil(file.size / 1024)} KB`}
          </div>
          <DetailsFields />
        </Form>
        <div>
          <ModelPreview
            model={preview}
            height={420}
            onLoaded={loaded}
            onUnavailable={unavailable}
            onError={() => {
              if (url === activeUrl.current) setStatus("failed");
            }}
          />
          {file && status === "unavailable" && (
            <div role="alert">3D preview needs WebGL. You can still upload the validated file.</div>
          )}
          {file && status === "timeout" && (
            <div role="alert">Preview timed out. You can still upload the validated file.</div>
          )}
          {file && status === "failed" && (
            <Typography.Text type="danger">
              The model could not render. Re-export a self-contained GLB with embedded textures.
            </Typography.Text>
          )}
        </div>
      </div>
    </Modal>
  );
}

function AssetDetail({
  asset,
  onDeleted,
}: {
  asset: VisualModelAsset;
  onDeleted: () => void;
}) {
  const [form] = Form.useForm<DetailsForm>();
  const [update, updating] = useUpdateVisualModelAssetMutation();
  const [remove, removing] = useDeleteVisualModelAssetMutation();
  // Version this form was loaded from; the server rejects saves over someone else's edit.
  const [baseVersion, setBaseVersion] = useState(asset.version);
  const [previewFailed, setPreviewFailed] = useState(false);
  const rotation = Form.useWatch("rotation", form) ?? asset.rotation;
  const surfacePct = Form.useWatch("surface_pct", form);
  const surface = surfacePct == null ? asset.surface : surfacePct / 100;
  const preview = useMemo(
    () => resolveAsset({ ...asset, rotation, surface }),
    [asset, rotation, surface],
  );
  const current = { ...asset, version: baseVersion };

  return (
    <Card
      title={asset.name}
      extra={
        <Space>
          <Tag>{size(asset.size)}</Tag>
          <Tag color={asset.usage_count ? "blue" : undefined}>
            Used by {asset.usage_count}
          </Tag>
        </Space>
      }
    >
      <div className="tw:grid tw:grid-cols-1 tw:gap-5 tw:md:grid-cols-[minmax(260px,340px)_minmax(0,1fr)]">
        <Form
          form={form}
          name={`model-${asset.id}`}
          layout="vertical"
          initialValues={toForm(asset)}
          onFinish={async (details) => {
            try {
              const saved = await update({
                asset: current,
                details: fromForm(details),
              }).unwrap();
              setBaseVersion(saved.version);
              notify.success("Model saved", {
                description: asset.usage_count
                  ? `Updates ${asset.usage_count} resource(s) and catalog type(s) that use it.`
                  : undefined,
              });
            } catch (failure) {
              notify.error("Unable to save the model", {
                description: getApiErrorMessage(failure, "Please reload and try again."),
              });
            }
          }}
        >
          <DetailsFields />
          <Space wrap>
            <Button type="primary" htmlType="submit" loading={updating.isLoading}>
              Save
            </Button>
            <Button
              danger
              icon={<DeleteOutlined />}
              loading={removing.isLoading}
              disabled={asset.usage_count > 0}
              title={
                asset.usage_count
                  ? "Choose another model for the resources using it first."
                  : undefined
              }
              onClick={async () => {
                try {
                  await remove(current).unwrap();
                  notify.success(`“${asset.name}” deleted`);
                  onDeleted();
                } catch (failure) {
                  notify.error("Unable to delete the model", {
                    description: getApiErrorMessage(failure, "Please try again."),
                  });
                }
              }}
            >
              Delete
            </Button>
          </Space>
          {asset.usage_count > 0 && (
            <Typography.Paragraph type="secondary" style={{ marginTop: 8 }}>
              In use. Choose another model for those resources before deleting it.
            </Typography.Paragraph>
          )}
        </Form>
        <div>
          <ModelPreview
            key={assetCacheKey(asset)}
            model={preview}
            height={460}
            onError={() => setPreviewFailed(true)}
          />
          {previewFailed && (
            <Typography.Text type="danger">
              This model could not render. Upload a corrected GLB and select it instead.
            </Typography.Text>
          )}
        </div>
      </div>
    </Card>
  );
}

function LibraryTab({ assets }: { assets: VisualModelAsset[] }) {
  const { token } = theme.useToken();
  const [selected, setSelected] = useState<number>();
  const [uploadOpen, setUploadOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState<ModelGroup>("all");

  const counts = useMemo(() => countModelGroups(assets), [assets]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return assets.filter((item) => {
      if (group !== "all" && classifyModelGroup(item.name) !== group) return false;
      if (q && !item.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [assets, group, query]);

  const asset = filtered.find((item) => item.id === selected) ?? filtered[0];

  return (
    <div className="tw:grid tw:grid-cols-1 tw:items-start tw:gap-4 tw:md:grid-cols-[320px_minmax(0,1fr)]">
      <Card
        size="small"
        title={`Library (${filtered.length})`}
        extra={
          <Button
            type="primary"
            size="small"
            icon={<PlusOutlined />}
            onClick={() => setUploadOpen(true)}
          >
            Upload
          </Button>
        }
      >
        <Space direction="vertical" size="small" style={{ width: "100%", marginBottom: 10 }}>
          <Input.Search
            allowClear
            size="small"
            placeholder="Filter 3D models…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <div
            role="tablist"
            aria-label="Model categories"
            style={{ display: "flex", flexWrap: "wrap", gap: 6 }}
          >
            {MODEL_GROUPS.map(({ value, label }) => {
              const active = group === value;
              return (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setGroup(value)}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 5,
                    padding: "3px 9px",
                    borderRadius: token.borderRadiusSM,
                    border: `1px solid ${active ? token.colorPrimary : token.colorBorderSecondary}`,
                    background: active ? token.colorPrimaryBg : token.colorFillAlter,
                    color: active ? token.colorPrimaryText : token.colorTextSecondary,
                    fontSize: 'var(--lm-text-xs)',
                    fontWeight: active ? 600 : 500,
                    lineHeight: "18px",
                    whiteSpace: "nowrap",
                    cursor: "pointer",
                    transition: "all 0.15s ease",
                  }}
                >
                  <span>{label}</span>
                  <span style={{ fontWeight: 400, fontSize: 'var(--lm-text-xs)' }}>
                    {counts[value]}
                  </span>
                </button>
              );
            })}
          </div>
        </Space>
        <List
          aria-label="Library models"
          style={{ maxHeight: 520, overflowY: "auto" }}
          dataSource={filtered}
          locale={{ emptyText: <TableEmpty description={assets.length ? "No matching models" : "No models yet"} /> }}
          renderItem={(item) => (
            <List.Item
              onClick={() => setSelected(item.id)}
              style={{
                cursor: "pointer",
                paddingInline: 8,
                borderRadius: 6,
                background: item.id === asset?.id ? "var(--lm-primary-bg, #e6f4ff)" : undefined,
              }}
            >
              <List.Item.Meta
                title={
                  // The row's click handler does the work; the button makes it reachable by keyboard.
                  <button
                    type="button"
                    aria-current={item.id === asset?.id || undefined}
                    style={{ padding: 0, border: 0, background: "none", font: "inherit", color: "inherit", textAlign: "left", cursor: "pointer" }}
                  >
                    {item.name}
                  </button>
                }
                description={`${size(item.size)} · used by ${item.usage_count}`}
              />
            </List.Item>
          )}
        />
      </Card>
      {asset ? (
        <AssetDetail key={asset.id} asset={asset} onDeleted={() => setSelected(undefined)} />
      ) : (
        <Card>
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={assets.length ? "No models match this filter." : "Upload a GLB to start the library."}>
            {!assets.length && (
              <Button type="primary" icon={<PlusOutlined />} onClick={() => setUploadOpen(true)}>
                Upload a model
              </Button>
            )}
          </Empty>
        </Card>
      )}
      <UploadModal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onUploaded={(created) => {
          setUploadOpen(false);
          setSelected(created.id);
        }}
      />
    </div>
  );
}

const CATALOGS: { value: ModelSegment; label: string; help: string }[] = [
  {
    value: "station-types",
    label: "Station types",
    help: "Stations of this type show the model unless the station has its own.",
  },
  {
    value: "equipment-product-models",
    label: "Product models",
    help: "Devices of this product model show it unless the device has its own.",
  },
  {
    value: "equipment-categories",
    label: "Equipment categories",
    help: "Devices show their category's model when neither the device nor its product model has one.",
  },
];

function CatalogDefaultsTab({ assets }: { assets: VisualModelAsset[] }) {
  const [catalog, setCatalog] = useState<ModelSegment>("station-types");
  const rows = useVisualModelSelectionsQuery(catalog);
  const [select] = useSelectVisualModelMutation();
  const [saving, setSaving] = useState<number>();
  const options = assets.map((asset) => ({ label: asset.name, value: asset.id }));
  const info = CATALOGS.find((item) => item.value === catalog)!;

  return (
    <Card>
      <Space direction="vertical" size="middle" style={{ width: "100%" }}>
        <Segmented
          value={catalog}
          options={CATALOGS.map(({ value, label }) => ({ value, label }))}
          onChange={(value) => setCatalog(value as ModelSegment)}
        />
        <Typography.Text type="secondary">{info.help}</Typography.Text>
        <Table<VisualModelSelection>
          rowKey="id"
          size="middle"
          loading={false}
          dataSource={rows.data ?? []}
          locale={{ emptyText: rows.isFetching && !rows.data ? <span style={{ display: "none" }} /> : undefined }}
          pagination={{ pageSize: 20, hideOnSinglePage: true }}
          columns={[
            { title: "Name", dataIndex: "name" },
            {
              title: "Default 3D model",
              key: "model",
              width: 360,
              render: (_, row) => (
                <Select
                  aria-label={`3D model for ${row.name}`}
                  style={{ width: "100%" }}
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  placeholder="None"
                  value={row.visual_model_id ?? undefined}
                  options={options}
                  loading={saving === row.id}
                  disabled={saving === row.id}
                  onChange={async (value) => {
                    setSaving(row.id);
                    try {
                      await select({
                        segment: catalog,
                        id: row.id,
                        visualModelId: value ?? null,
                      }).unwrap();
                    } catch (failure) {
                      notify.error("Unable to save the default model", {
                        description: getApiErrorMessage(failure, "Please try again."),
                      });
                    } finally {
                      setSaving(undefined);
                    }
                  }}
                />
              ),
            },
          ]}
        />
      </Space>
    </Card>
  );
}

export default function VisualModelsPage() {
  const assets = useVisualModelAssetsQuery();
  const list = assets.data ?? [];
  return (
    <Space direction="vertical" size="large" style={{ width: "100%" }}>
      <PageHeader
        title="3D models"
        description="Upload a GLB once and reuse it. Choose a station's, bench's or device's model in its own edit form; set catalog defaults here. The 3D dashboard only displays them."
      />
      {assets.isError ? (
        <Card>
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Cannot load the 3D model library.">
            <Button onClick={() => assets.refetch()}>Retry</Button>
          </Empty>
        </Card>
      ) : (
        <Tabs
          items={[
            {
              key: "library",
              label: `Library (${list.length})`,
              children: assets.isLoading ? <Card loading /> : <LibraryTab assets={list} />,
            },
            {
              key: "defaults",
              label: "Catalog defaults",
              children: <CatalogDefaultsTab assets={list} />,
            },
          ]}
        />
      )}
    </Space>
  );
}
