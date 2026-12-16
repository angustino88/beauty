import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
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
  Table,
  Tabs,
  Tag,
  Typography,
  theme,
} from "antd";
import { DeleteOutlined, PlusOutlined } from "@ant-design/icons";
import {
  classifyModelGroup,
  countModelGroups,
  MODEL_GROUPS,
  type ModelGroup,
} from "../modelGroup";
import {
  PREVIEW_TIMEOUT_MS,
  isPreviewRendering,
  previewErrorMessage,
  resolveAutoFillName,
  schedulePreviewTimeout,
  type PreviewError,
} from "../uploadState";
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
import type { Cabinet } from "@/features/interactive-dashboard/cabinets/catalog";
import type { Mount, RackDraft } from "@/features/interactive-dashboard/cabinets/rack";
import { validateGlb } from "@/features/interactive-dashboard/models/validateGlb";
import { getApiErrorMessage, notify } from "@/shared/notifications";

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
        <Slider min={-180} max={180} step={1} tooltip={{ open: false }} />
      </Form.Item>
      <Form.Item
        name="surface_pct"
        label={`Work surface · ${surfacePct}% of height`}
        extra="Where benches and instruments sit when stations or benches use this model, e.g. the desk top."
      >
        <Slider min={0} max={100} step={1} tooltip={{ open: false }} />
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

const EmbeddedLab = lazy(() => import("@/features/interactive-dashboard/cabinets/EmbeddedLab"));
const RackEditor = lazy(() => import("@/features/interactive-dashboard/cabinets/RackEditor"));

type PresetCatalog = {
  cabinets: Cabinet[];
  rackCabinets: Cabinet[];
};

let presetCatalogPromise: Promise<PresetCatalog> | null = null;
function loadPresetCatalog(): Promise<PresetCatalog> {
  if (!presetCatalogPromise) {
    presetCatalogPromise = Promise.all([
      import("@/features/interactive-dashboard/cabinets/catalog"),
      import("@/features/interactive-dashboard/cabinets/rack"),
    ]).then(([catalogMod, rackMod]) => ({
      cabinets: catalogMod.cabinets,
      rackCabinets: catalogMod.cabinets.filter(rackMod.supportsRack),
    }));
  }
  return presetCatalogPromise;
}

function UploadModal({
  source,
  open,
  onClose,
  onUploaded,
}: {
  source?: RackDraft;
  open: boolean;
  onClose: () => void;
  onUploaded: (asset: VisualModelAsset) => void;
}) {
  const [form] = Form.useForm<DetailsForm>();
  const [upload, uploading] = useUploadVisualModelAssetMutation();
  const [presetCatalog, setPresetCatalog] = useState<PresetCatalog | null>(null);
  const [showLab, setShowLab] = useState(false);
  const [editingRack, setEditingRack] = useState<Cabinet | undefined>(source?.rack);
  const [drafts, setDrafts] = useState<Record<string, Mount[]>>(
    source ? { [source.rack.id]: source.layout } : {},
  );
  const [file, setFile] = useState<File>();
  const [preparing, setPreparing] = useState(false);
  const [url, setUrl] = useState("");
  const [previewUrl, setPreviewUrl] = useState("");
  const [error, setError] = useState("");
  const [previewError, setPreviewError] = useState<PreviewError>("");
  const request = useRef(0);
  const autoFilledName = useRef<string | null>(null);
  const unmounted = useRef(false);
  const rotation = Form.useWatch("rotation", form) ?? 0;
  const surface = (Form.useWatch("surface_pct", form) ?? 100) / 100;

  useEffect(() => {
    unmounted.current = false;
    return () => {
      unmounted.current = true;
    };
  }, []);

  useEffect(() => {
    if (!open || presetCatalog) return;
    let active = true;
    void loadPresetCatalog().then((loaded) => {
      if (active) setPresetCatalog(loaded);
    });
    return () => {
      active = false;
    };
  }, [open, presetCatalog]);

  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );

  // Keep the object URL alive until the loader has read the selected GLB,
  // with a timeout fallback so saving cannot stay disabled forever when WebGL is unavailable.
  const previewFailed = previewError !== "";
  const rendering = isPreviewRendering(url, previewUrl, previewError);

  useEffect(
    () =>
      schedulePreviewTimeout(rendering, PREVIEW_TIMEOUT_MS, () => {
        setPreviewError("timeout");
      }),
    [rendering],
  );

  const handlePreviewLoaded = useCallback(() => {
    if (url) setPreviewUrl(url);
  }, [url]);

  const handlePreviewError = useCallback(() => {
    setPreviewError("render");
  }, []);

  const reset = () => {
    request.current++;
    autoFilledName.current = null;
    setShowLab(false);
    setEditingRack(undefined);
    setDrafts({});
    form.resetFields();
    setFile(undefined);
    setPreparing(false);
    setUrl("");
    setPreviewUrl("");
    setError("");
    setPreviewError("");
  };

  const choose = async (candidate?: File | Cabinet) => {
    if (!candidate) return;
    const current = ++request.current;
    setError("");
    setPreparing(true);
    try {
      const next =
        candidate instanceof File
          ? candidate
          : await (
              await import(
                "@/features/interactive-dashboard/cabinets/exportCabinet"
              )
            ).exportCabinet(candidate);
      if (unmounted.current || current !== request.current) return;
      await validateGlb(next);
      if (unmounted.current || current !== request.current) return;
      const nextUrl = URL.createObjectURL(next);
      setFile(next);
      setUrl(nextUrl);
      setPreviewUrl("");
      setPreviewError("");
      const { nextName, nextAutoFilled } = resolveAutoFillName(
        form.getFieldValue("name"),
        autoFilledName.current,
        next.name,
      );
      autoFilledName.current = nextAutoFilled;
      if (nextName !== null) form.setFieldValue("name", nextName);
    } catch (failure) {
      // Keep any previously chosen valid file; only report the rejected one.
      if (!unmounted.current && current === request.current) {
        setError((failure as Error).message);
      }
    } finally {
      if (!unmounted.current && current === request.current) {
        setPreparing(false);
      }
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
      okButtonProps={{
        disabled: !file || previewFailed || preparing || rendering,
        loading: uploading.isLoading,
      }}
      onCancel={() => {
        reset();
        onClose();
      }}
      onOk={async () => {
        if (!file) return;
        const details = fromForm(await form.validateFields());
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
      {(editingRack || showLab) && (
        <Modal
          open
          title={null}
          footer={null}
          closable={false}
          mask={{ closable: false }}
          onCancel={() => {
            setEditingRack(undefined);
            setShowLab(false);
          }}
          width="100vw"
          style={{ top: 0, padding: 0, maxWidth: "100vw", margin: 0 }}
          styles={{ container: { padding: 0 } }}
        >
          <Suspense fallback={<div>Loading models…</div>}>
            {editingRack ? (
              <RackEditor
                rack={editingRack}
                initial={drafts[editingRack.id]}
                close={() => setEditingRack(undefined)}
                onFile={(next, layout) => {
                  const rackId = editingRack.id;
                  setDrafts((currentDrafts) => ({
                    ...currentDrafts,
                    [rackId]: layout,
                  }));
                  setEditingRack(undefined);
                  void choose(next);
                }}
              />
            ) : (
              <EmbeddedLab
                close={() => setShowLab(false)}
                onFile={(next) => {
                  setShowLab(false);
                  void choose(next);
                }}
              />
            )}
          </Suspense>
        </Modal>
      )}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
          gap: 20,
        }}
      >
        <Form
          form={form}
          name="upload-model"
          layout="vertical"
          initialValues={toForm(EMPTY_DETAILS)}
          onValuesChange={(changed) => {
            if ("name" in changed) autoFilledName.current = null;
          }}
        >
          <Form.Item>
            <Button
              block
              onClick={() => setShowLab(true)}
              disabled={preparing || uploading.isLoading}
            >
              Browse lab devices and computers
            </Button>
          </Form.Item>
          <Form.Item
            label="Configure a rack"
            extra="Visual template only (not inventory). Live mounting is managed in the 3D dashboard."
          >
            <Select
              aria-label="Configure a rack"
              placeholder="Choose a rack to customize"
              value={null}
              loading={!presetCatalog}
              options={(presetCatalog?.rackCabinets ?? []).map(({ id, name }) => ({
                value: id,
                label: name,
              }))}
              onChange={(id: string) =>
                setEditingRack(
                  presetCatalog?.rackCabinets.find((model) => model.id === id),
                )
              }
              disabled={!presetCatalog || preparing || uploading.isLoading}
            />
          </Form.Item>
          <Form.Item
            label="Built-in cabinet"
            extra="Preview a preset here or choose your own GLB below."
          >
            <Select
              aria-label="Built-in cabinet"
              placeholder={
                presetCatalog
                  ? `Search ${presetCatalog.cabinets.length} cabinet presets`
                  : "Loading cabinet presets…"
              }
              value={null}
              showSearch={{ optionFilterProp: "label" }}
              options={(presetCatalog?.cabinets ?? []).map((model) => ({
                value: model.id,
                label: model.family + " · " + model.name,
              }))}
              onChange={(id: string) =>
                void choose(
                  presetCatalog?.cabinets.find((model) => model.id === id),
                )
              }
              loading={!presetCatalog || preparing}
              disabled={!presetCatalog || preparing || uploading.isLoading}
            />
          </Form.Item>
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
              disabled={preparing || uploading.isLoading}
              onChange={(event) => {
                void choose(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
            <div role="status">
              {preparing || rendering ? (
                "Preparing preview…"
              ) : (
                file && (
                  <Typography.Text>
                    {file.name} · {size(file.size)}
                  </Typography.Text>
                )
              )}
            </div>
          </Form.Item>
          <DetailsFields />
        </Form>
        <div>
          <ModelPreview
            model={preview}
            height={420}
            onRootExtras={handlePreviewLoaded}
            onError={handlePreviewError}
          />
          {previewFailed && (
            <Typography.Text type="danger" role="alert">
              {previewErrorMessage(previewError)}
            </Typography.Text>
          )}
        </div>
      </div>
    </Modal>
  );
}

function AssetDetail({
  onCopy,
  asset,
  onDeleted,
}: {
  asset: VisualModelAsset;
  onDeleted: () => void;
  onCopy: (draft: RackDraft) => void;
}) {
  const [form] = Form.useForm<DetailsForm>();
  const [draft, setDraft] = useState<RackDraft>();
  const draftSeq = useRef(0);
  const [update, updating] = useUpdateVisualModelAssetMutation();
  const [remove, removing] = useDeleteVisualModelAssetMutation();
  // Version this form was loaded from; the server rejects saves over someone else's edit.
  const [baseVersion, setBaseVersion] = useState(asset.version);
  const [previewFailed, setPreviewFailed] = useState(false);

  useEffect(() => {
    const seq = draftSeq;
    return () => {
      seq.current++;
    };
  }, []);

  const handleRootExtras = useCallback((extras: unknown) => {
    const seq = ++draftSeq.current;
    if (!extras || typeof extras !== "object" || !("rackLayout" in extras)) {
      setDraft(undefined);
      return;
    }
    void import("@/features/interactive-dashboard/cabinets/rack").then(
      ({ readRackDraft }) => {
        if (seq === draftSeq.current) setDraft(readRackDraft(extras));
      },
    );
  }, []);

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
      <div style={{ display: "grid", gridTemplateColumns: "minmax(260px, 340px) 1fr", gap: 20 }}>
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
            onRootExtras={handleRootExtras}
            onError={() => setPreviewFailed(true)}
          />
          {draft && (
            <Space style={{ marginTop: 10 }} wrap>
              <Button onClick={() => onCopy(draft)}>Configure a copy</Button>
              <Typography.Text type="secondary">
                Visual template only — live mounting stays in the 3D dashboard.
              </Typography.Text>
            </Space>
          )}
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
  const [uploadSource, setUploadSource] = useState<RackDraft>();
  const [uploadSession, setUploadSession] = useState(0);
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState<ModelGroup>("all");

  const openUpload = (draft?: RackDraft) => {
    setUploadSource(draft);
    setUploadSession((session) => session + 1);
    setUploadOpen(true);
  };

  const closeUpload = () => {
    setUploadOpen(false);
    setUploadSource(undefined);
  };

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
    <div style={{ display: "grid", gridTemplateColumns: "320px 1fr", gap: 16, alignItems: "start" }}>
      <Card
        size="small"
        title={`Library (${filtered.length})`}
        extra={
          <Button
            type="primary"
            size="small"
            icon={<PlusOutlined />}
            onClick={() => openUpload()}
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
                    fontSize: 12,
                    fontWeight: active ? 600 : 500,
                    lineHeight: "18px",
                    whiteSpace: "nowrap",
                    cursor: "pointer",
                    transition: "all 0.15s ease",
                  }}
                >
                  <span>{label}</span>
                  <span style={{ opacity: active ? 0.9 : 0.65, fontSize: 11 }}>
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
          locale={{ emptyText: assets.length ? "No matching models" : "No models yet" }}
          renderItem={(item) => (
            <List.Item
              onClick={() => setSelected(item.id)}
              style={{
                cursor: "pointer",
                paddingInline: 8,
                borderRadius: 6,
                background: item.id === asset?.id ? "var(--ant-color-primary-bg, #e6f4ff)" : undefined,
              }}
            >
              <List.Item.Meta
                title={item.name}
                description={`${size(item.size)} · used by ${item.usage_count}`}
              />
            </List.Item>
          )}
        />
      </Card>
      {asset ? (
        <AssetDetail key={asset.id} asset={asset} onCopy={openUpload} onDeleted={() => setSelected(undefined)} />
      ) : (
        <Card>
          <Empty description={assets.length ? "No models match this filter." : "Upload a GLB to start the library."}>
            {!assets.length && (
              <Button type="primary" icon={<PlusOutlined />} onClick={() => openUpload()}>
                Upload a model
              </Button>
            )}
          </Empty>
        </Card>
      )}
      <UploadModal
        key={uploadSession}
        source={uploadSource}
        open={uploadOpen}
        onClose={closeUpload}
        onUploaded={(created) => {
          closeUpload();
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
      <div>
        <Typography.Title level={3} style={{ marginBottom: 4 }}>
          3D models
        </Typography.Title>
        <Typography.Text type="secondary">
          Upload a GLB once and reuse it. Choose a station's, bench's or device's model in its own edit
          form; set catalog defaults here. The 3D dashboard only displays them.
        </Typography.Text>
      </div>
      {assets.isError ? (
        <Card>
          <Empty description="Cannot load the 3D model library.">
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
