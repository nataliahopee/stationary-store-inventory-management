import React, { useMemo, useState } from "react";
import Button from "../../Buttons";

/**
 * ShowInAttachmentModalContent
 * props:
 * - attachments: array of { name, url, size, format?, uploadedAt? } or backend keys like
 *   { file_name, file_path, mime_type, size, uploaded_at, url }
 * - initialIndex: number (optional)
 * - onClose() (optional)
 */
export default function ShowInAttachmentModalContent({ attachments = [], initialIndex = 0, onClose = () => {} }) {
  // normalize attachments (safe fields)
  const normalizedAttachments = useMemo(() => {
    return (attachments || []).map((a) => {
      // name fallback: prefer file_name (backend) then name
      const name = a.name ?? a.file_name ?? a.fileName ?? "untitled";

      // url fallback: prefer explicit url, else build from file_path
      const url = a.url ?? (a.file_path ? `/storage/${a.file_path}` : "") ?? "";

      // size: prefer a.size (bytes), or other possible keys
      const size = a.size ?? a.size_bytes ?? a.file_size ?? null;

      // format: prefer provided format, else derive from mime_type (e.g. "image/jpeg" -> "jpeg")
      let format = a.format ?? null;
      if (!format && a.mime_type) {
        try {
          const parts = String(a.mime_type).split("/");
          format = parts[1] ?? parts[0] ?? null;
        } catch {
          format = null;
        }
      }

      // uploadedAt: accept uploaded_at, uploadedAt, created_at as fallback
      const uploadedAt = a.uploaded_at ?? a.uploadedAt ?? a.createdAt ?? a.created_at ?? null;

      return { name, url, size, format, uploadedAt };
    });
  }, [attachments]);

  const [selectedIdx, setSelectedIdx] = useState(
    Math.min(Math.max(0, initialIndex || 0), Math.max(0, normalizedAttachments.length - 1))
  );
  const selected = normalizedAttachments[selectedIdx] ?? null;

  function formatBytes(bytes) {
    if (bytes === null || bytes === undefined) return null;
    const b = Number(bytes) || 0;
    if (b < 1024) return `${b} B`;
    const kb = b / 1024;
    if (kb < 1024) return `${kb.toFixed(1)} KB`;
    const mb = kb / 1024;
    return `${mb.toFixed(1)} MB`;
  }

  function formatDate(iso) {
    if (!iso) return "-";
    try {
      const d = new Date(iso);
      const dd = String(d.getDate()).padStart(2, "0");
      const mm = String(d.getMonth() + 1).padStart(2, "0");
      const yyyy = d.getFullYear();
      const hh = String(d.getHours()).padStart(2, "0");
      const min = String(d.getMinutes()).padStart(2, "0");
      return `${dd}-${mm}-${yyyy} ${hh}:${min}`;
    } catch {
      return "-";
    }
  }

  return (
    <div>
      {/* attachments */}
      <div>
        <div className="mb-3 text-sm font-medium">Incoming Attachment</div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="col-span-1 md:col-span-1 flex items-start">
            <div className="w-full">
              {selected && selected.url ? (
                <img src={selected.url} alt={selected.name} className="w-full max-h-[360px] object-contain rounded-lg border border-gray-300 bg-white" />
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
                  >
                    {att.url ? (
                      <img src={att.url} alt={att.name} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-gray-50 text-xs text-gray-400">{att.name}</div>
                    )}
                  </button>
                ))
              )}
            </div>

            <div className="mt-2 border-t pt-4">
              {selected ? (
                <div className="text-sm text-gray-700">
                  <div className="font-semibold text-lg">{selected.name}</div>
                  <div className="mt-2 text-sm text-gray-500">
                    {selected.format ? <><span className="uppercase">{selected.format}</span> &middot; </> : null}
                    <span>{selected.size ? formatBytes(selected.size) : "-"}</span>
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
