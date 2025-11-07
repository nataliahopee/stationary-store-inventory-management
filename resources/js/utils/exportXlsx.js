import * as XLSX from "xlsx";
import { saveAs } from "file-saver";

/**
 * exportRowsToXlsx
 * @param {Array} rows - array of objects (data)
 * @param {Array} columns - array of { label: string, key: string | function(row) }
 * @param {Object} options - { sheetName, filename }
 */
export function exportRowsToXlsx(rows = [], columns = [], options = {}) {
    const { sheetName = "Sheet1", filename = "export.xlsx" } = options;

    // header row
    const header = columns.map((c) => c.label ?? "");

    // data rows: evaluate each column.key (string path or function)
    const dataRows = (rows || []).map((r) =>
        columns.map((c) => {
        try {
            if (typeof c.key === "function") return c.key(r);
            // support nested keys like "user.name"
            if (!c.key) return "";
            const parts = String(c.key).split(".");
            let v = r;
            for (const p of parts) {
            if (v == null) break;
            v = v[p];
            }
            // return primitive; Dates should be formatted by caller (or handle here if needed)
            return v == null ? "" : v;
        } catch (e) {
            return "";
        }
        })
    );

    const aoa = [header, ...dataRows];

    // build worksheet & workbook
    const ws = XLSX.utils.aoa_to_sheet(aoa);

    // simple column width heuristic
    const colWidths = header.map((h, idx) => {
        let max = String(h || "").length;
        for (const row of dataRows) {
        const cell = row[idx];
        const len = cell ? String(cell).length : 0;
        if (len > max) max = len;
        }
        return { wch: Math.min(Math.max(8, Math.ceil(max * 1.1)), 60) };
    });
    ws["!cols"] = colWidths;

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, sheetName);

    const wbout = XLSX.write(wb, { bookType: "xlsx", type: "array" });
    const blob = new Blob([wbout], { type: "application/octet-stream" });
    const outName = filename.toLowerCase().endsWith(".xlsx") ? filename : `${filename}.xlsx`;
    saveAs(blob, outName);

    return { ok: true, filename: outName, count: rows.length };
}
