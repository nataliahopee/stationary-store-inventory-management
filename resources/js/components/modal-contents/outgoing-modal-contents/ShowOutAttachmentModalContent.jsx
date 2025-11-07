import React, { useMemo, useState } from "react";
import Button from "../../../components/Buttons";
import { FolderOpen } from "lucide-react";

/**
 * ShowOutAttachmentModalContent
 *
 * - attachments: array of objects returned by backend (various shapes)
 * - initialIndex: index to show first (clamped)
 */
export default function ShowOutAttachmentModalContent({ attachments = [], initialIndex = 0, onClose = () => {} }) {
    // helper: get file extension from filename or path
    const getExtension = (name = "") => {
        if (!name) return "";
        const m = name.split(".").pop();
        return m ? String(m).toLowerCase() : "";
    };

    // helper: map mime to short format (fallback to extension)
    const deriveFormat = (att) => {
        const mime = att.mime_type ?? att.mime ?? att.content_type ?? att.type ?? null;
        if (mime) {
            // example: image/jpeg -> JPEG
            const parts = String(mime).split("/");
            if (parts.length === 2) return parts[1].toUpperCase();
            return String(mime).toUpperCase();
        }
        const name = att.name ?? att.file_name ?? att.filename ?? att.path ?? att.file_path ?? "";
        const ext = getExtension(name);
        if (ext) return ext.toUpperCase();
        return null;
    };

    // normalize attachments (try many common backend keys)
    const normalizedAttachments = useMemo(() => {
        return (attachments || []).map((a) => {
            // common fields mapping
            const name =
                a.name ??
                a.file_name ??
                a.filename ??
                (a.file_path ? String(a.file_path).split("/").pop() : null) ??
                a.title ??
                "untitled";

            // url/path: try full url or storage path
            const url =
                a.url ??
                a.file_url ??
                (a.file_path ? (a.file_path.startsWith("http") ? a.file_path : `/storage/${a.file_path}`) : null) ??
                a.path ??
                a.src ??
                "";

            // size in bytes: try multiple keys
            const size =
                a.size ??
                a.file_size ??
                a.filesize ??
                a.size_bytes ??
                (a.byte_size ? Number(a.byte_size) : null) ??
                null;

            // uploaded/created at: various keys
            const uploadedAt =
                a.uploaded_at ??
                a.uploadedAt ??
                a.created_at ??
                a.createdAt ??
                a.timestamp ??
                a.time ??
                null;

            const format = deriveFormat(a);

            return {
                raw: a,
                name: String(name),
                url: String(url || ""),
                size: size === undefined ? null : (size === null ? null : Number(size)),
                format,
                uploadedAt,
            };
        });
    }, [attachments]);

    // clamp initial index into valid range
    const safeInitial = useMemo(() => {
        const len = Math.max(0, normalizedAttachments.length);
        if (len === 0) return 0;
        const idx = Number(initialIndex) || 0;
        if (idx < 0) return 0;
        if (idx >= len) return len - 1;
        return idx;
    }, [normalizedAttachments, initialIndex]);

    const [selectedIdx, setSelectedIdx] = useState(safeInitial);
    const selected = normalizedAttachments[selectedIdx] ?? null;

    function formatBytes(bytes) {
        if (bytes === null || bytes === undefined) return "-";
        const n = Number(bytes);
        if (Number.isNaN(n)) return "-";
        if (n < 1024) return `${n} B`;
        const kb = n / 1024;
        if (kb < 1024) return `${kb.toFixed(1)} KB`;
        const mb = kb / 1024;
        return `${mb.toFixed(1)} MB`;
    }

    function formatDate(iso) {
        if (!iso) return "-";
        try {
            const d = new Date(iso);
            if (Number.isNaN(d.getTime())) return "-";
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
            <div className="mb-3 text-sm font-medium">Outgoing Attachment</div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="col-span-1 md:col-span-1 flex items-start">
                    <div className="w-full">
                        {selected && selected.url ? (
                            // show image if url likely points to an image; otherwise show generic preview box
                            <img
                                src={selected.url}
                                alt={selected.name}
                                className="w-full max-h-[360px] object-contain rounded-lg border border-gray-300 bg-white"
                                onError={(e) => {
                                    // fallback if img can't load (show placeholder)
                                    e.currentTarget.style.display = "none";
                                }}
                            />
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
                                        <img src={att.url} alt={att.name} className="w-full h-full object-cover" onError={(e) => { e.currentTarget.style.objectFit = "contain"; }} />
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center bg-gray-100 text-xs text-gray-600 p-2 text-center">{att.name}</div>
                                    )}
                                </button>
                            ))
                        )}
                    </div>

                    <div className="mt-2 border-t pt-4">
                        {selected ? (
                            <div className="text-sm text-gray-700">
                                <div className="font-semibold text-lg truncate">{selected.name}</div>

                                <div className="mt-2 text-sm text-gray-500">
                                    {selected.format ? <><span className="mr-2">{selected.format}</span> &middot; </> : null}
                                    <span>{selected.size ? formatBytes(selected.size) : "-"}</span>
                                </div>

                                <div className="mt-2 text-sm text-gray-500">
                                    Uploaded at: {selected.uploadedAt ? formatDate(selected.uploadedAt) : "-"}
                                </div>

                                {/* optional: download button if url present */}
                                {selected.url ? (
                                    <div className="mt-4">
                                        <Button
                                            variant="primary"
                                            onClick={() => window.open(selected.url, "_blank")}
                                            icon={<FolderOpen/>}
                                        >
                                            Open
                                        </Button>
                                    </div>
                                ) : null}

                            </div>
                        ) : (
                            <div className="text-sm text-gray-500">Select an image to see details</div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
