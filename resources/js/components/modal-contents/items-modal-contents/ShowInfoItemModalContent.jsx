import React, { useEffect, useMemo, useState } from "react";
import Input from "../../Input";
import { Image as ImageIcon } from "lucide-react";
import { getCategories } from "../../../services/dataService";

import { buildCategoryIconUrl } from "../../../utils/url";

/* helper: format bytes -> human readable */
function formatBytes(bytes) {
  if (bytes == null) return "-";
  if (typeof bytes !== "number") return String(bytes);
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B","KB","MB","GB","TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

/* helper: format ISO/Date -> readable (e.g. Mar 12, 2025 • 09:50) */
function formatDate(iso) {
  if (!iso) return "-";
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    const datePart = d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
    const timePart = d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
    return `${datePart} • ${timePart}`;
  } catch {
    return String(iso);
  }
}

function buildUrlFromFilePath(filePath) {
  if (!filePath) return "";
  // remove leading slashes
  const p = filePath.replace(/^\/+/, "");
  return `${window.location.origin}/storage/${p}`;
}

export default function ShowInfoItemModalContent({ item = {} }) {
  const categories = getCategories?.() || [];

  // normalize basic item fields (support both API names and legacy names)
  const itemName = item.item_name ?? item.name ?? "";
  const itemSkuOrCode = item.item_code ?? item.sku ?? item.code ?? "";
  const itemCategoryCode = item.category_code ?? (item.category?.code ?? "");
  const itemCategoryName = (item.category && (item.category.name ?? item.category.category_name)) || "";

  const categoryObj = useMemo(() => {
    if (!item) return null;
    // prefer loaded relation object (item.category.*) if present
    if (item.category && (item.category.id || item.category.category_name || item.category.name)) {
      return item.category;
    }
    // otherwise find from categories list by id or code
    if (item.category_id) {
      return categories.find((c) => String(c.id) === String(item.category_id)) || null;
    }
    if (item.category_code) {
      return categories.find((c) => String(c.category_code) === String(item.category_code)) || null;
    }
    return null;
  }, [categories, item]);

  // attachments may be in item.attachments (array) or a single item.attachment object
  const attachmentsRaw = useMemo(() => {
    if (!item) return [];
    if (Array.isArray(item.attachments)) return item.attachments;
    if (item.attachment) return [item.attachment];
    // older/different shape: maybe item.attachments_string or item.files
    if (Array.isArray(item.files)) return item.files;
    return [];
  }, [item]);

  // normalize each attachment to { name, url, size, uploadedAt, format }
  const normalizedAttachments = useMemo(() => {
    return attachmentsRaw
      .map((a, i) => {
        if (!a) return null;
        // if the attachment is a plain string (url), convert
        if (typeof a === "string") {
          const url = a;
          const name = url.split("/").pop() || `file-${i+1}`;
          const extMatch = name.match(/\.([0-9a-zA-Z]+)$/);
          const format = extMatch ? extMatch[1].toUpperCase() : "";
          return { name, url, size: null, uploadedAt: null, format };
        }

        // object case: support many possible keys returned by different APIs
        const filePath = a.file_path ?? a.path ?? a.url ?? a.src ?? "";
        const url = a.url ?? (a.file_path ? buildUrlFromFilePath(a.file_path) : (a.path ? buildUrlFromFilePath(a.path) : ""));
        const name = a.file_name ?? a.name ?? (url ? url.split("/").pop() : `file-${i+1}`);
        const size = a.size ?? a.fileSize ?? a.bytes ?? null;
        const uploadedAt = a.uploaded_at ?? a.uploadedAt ?? a.created_at ?? a.createdAt ?? null;
        const extMatch = (name || "").match(/\.([0-9a-zA-Z]+)$/);
        const format = extMatch ? extMatch[1].toUpperCase() : "";
        return { name, url, size, uploadedAt, format };
      })
      .filter(Boolean)
      .filter((na) => !!na.url); // require url to show
  }, [attachmentsRaw]);

  const [selectedIdx, setSelectedIdx] = useState(0);
  useEffect(() => {
    // reset selection each time item changes
    setSelectedIdx(0);
  }, [item?.id, normalizedAttachments.length]);

  const selected = normalizedAttachments[selectedIdx] ?? null;

  const categoryIconUrl = categoryObj?.icon_url ?? buildCategoryIconUrl(categoryObj?.category_icon ?? categoryObj?.icon);

  return (
    <div className="flex flex-col gap-6">
      {/* top row */}
      <div className="grid grid-cols-1 gap-6 md:flex items-center justify-center">
        <div className="w-28 h-28 flex items-center justify-center rounded-lg bg-gray-50 border border-gray-300 p-2 mx-auto md:mx-0">
          {categoryIconUrl ? (
            <img src={categoryIconUrl} alt={categoryObj?.category_name} className="w-full h-full object-contain" />
          ) : (
            <div className="text-gray-300">
              <ImageIcon className="w-10 h-10" />
            </div>
          )}
        </div>

        <div className="w-full md:flex-1 grid grid-cols-1 gap-4">
          <div>
            <Input label="Item Name" type="text" value={itemName} readOnly disabled />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input label="Item Code / SKU" type="text" value={itemSkuOrCode} readOnly disabled />
            <Input label="Category" type="text" value={itemCategoryName || (categoryObj?.category_name ?? categoryObj?.name) || itemCategoryCode} readOnly disabled />
          </div>
        </div>
      </div>

      {/* attachments */}
      <div>
        <div className="mb-3 text-sm font-medium">Attachment</div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="col-span-1 md:col-span-1 flex items-start">
            <div className="w-full">
              {selected && selected.url ? (
                <div className="relative">
                  <img src={selected.url} alt={selected.name} className="w-full max-h-[360px] object-contain rounded-lg border border-gray-300 bg-white" />
                  <div className="absolute right-2 top-2">
                    <a href={selected.url} target="_blank" rel="noopener noreferrer" className="text-xs bg-white/70 px-2 py-1 rounded shadow">Open</a>
                  </div>
                </div>
              ) : (
                <div className="w-full h-64 flex items-center justify-center rounded-lg border border-dashed bg-gray-50 text-gray-400">
                  No Image
                </div>
              )}
            </div>
          </div>

          <div className="col-span-1 md:col-span-2 flex flex-col">
            <div className="flex gap-3 overflow-x-auto py-2 pb-4">
              {normalizedAttachments.length === 0 ? (
                <div className="text-sm text-gray-500">No attachments</div>
              ) : (
                normalizedAttachments.map((att, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setSelectedIdx(i)}
                    className={`flex-shrink-0 w-28 h-28 rounded-md overflow-hidden border-2 transition-all ${i === selectedIdx ? "border-[var(--color-primary)] ring-2 ring-pink-100" : "border-gray-100 hover:border-gray-300"}`}
                    title={att.name}
                  >
                    <img src={att.url} alt={att.name} className="w-full h-full object-cover" />
                  </button>
                ))
              )}
            </div>

            <div className="mt-2 border-t pt-4">
              {selected ? (
                <div className="text-sm text-gray-700">
                  <div className="font-semibold text-lg">{selected.name}</div>
                  <div className="mt-2 text-sm text-gray-500">
                    {selected.format ? <><span>{selected.format}</span> &middot; </> : null}
                    <span>{selected.size ? formatBytes(Number(selected.size)) : "-"}</span>
                  </div>
                  <div className="mt-2 text-sm text-gray-500">
                    Uploaded at: {selected.uploadedAt ? formatDate(selected.uploadedAt) : "-"}
                  </div>
                </div>
              ) : (
                <div className="text-sm text-gray-500">Select an image to see details</div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
