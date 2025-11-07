import React, { forwardRef, useEffect, useImperativeHandle, useMemo, useState } from "react";
import Input from "../../components/Input";

/**
 * ExportTransactionModalContent
 *
 * Props:
 * - transactions: array of records (each should have a `date` ISO string)
 * - initialYear, initialMonth (optional)
 * - onChange? (optional) called when selection changes: onChange({ year, month })
 *
 * Exposes via ref:
 * - getValues() -> { year, month }
 * - validate() -> { ok: boolean, message?: string }
 */
const ExportTransactionModalContent = forwardRef(function ExportTransactionModalContent(
  { transactions = [], initialYear = "", initialMonth = "", onChange = () => {}, disabled = false },
  ref
) {
  const [year, setYear] = useState(initialYear ?? "");
  const [month, setMonth] = useState(initialMonth ?? "");

  // derive list of available years from transactions (descending)
  const availableYears = useMemo(() => {
    const s = new Set();
    (transactions || []).forEach((t) => {
      if (!t?.date) return;
      const y = new Date(t.date).getFullYear();
      s.add(y);
    });
    return Array.from(s).sort((a, b) => b - a);
  }, [transactions]);

  // derive months available:
  // - if a specific year selected -> months present in that year
  // - if "All years" (year === "") -> months present across all years
  const availableMonths = useMemo(() => {
    const s = new Set();
    (transactions || []).forEach((t) => {
      if (!t?.date) return;
      const d = new Date(t.date);
      if (!year) {
        // collect months across all years
        s.add(d.getMonth() + 1);
      } else {
        if (String(d.getFullYear()) === String(year)) {
          s.add(d.getMonth() + 1);
        }
      }
    });
    return Array.from(s).sort((a, b) => a - b);
  }, [transactions, year]);

  // prepare options for Input component
  const yearOptions = useMemo(() => availableYears.map((y) => ({ value: String(y), label: String(y) })), [availableYears]);
  const monthOptions = useMemo(() => availableMonths.map((m) => ({ value: String(m), label: new Date(0, m - 1).toLocaleString(undefined, { month: "long" }) })), [availableMonths]);

  useEffect(() => {
    // if the previously selected month no longer exists for new year selection, clear it
    if (month && !monthOptions.map((m) => m.value).includes(String(month))) {
      setMonth("");
    }
  }, [monthOptions, month]);

  useEffect(() => {
    onChange({ year, month });
  }, [year, month, onChange]);

  // expose methods to parent
  useImperativeHandle(ref, () => ({
    getValues: () => ({ year, month }),
    validate: () => {
      // allow All years (year === "") — not required
      // month is optional
      // If you want to force at least one filter, change logic here.
      return { ok: true };
    },
  }), [year, month]);

  return (
    <div className="space-y-4">
      <Input
        label="Year"
        type="select"
        id="exportYear"
        name="exportYear"
        value={year}
        onChange={(e) => setYear(e.target.value)}
        options={[{ value: "", label: "-- All Years --" }, ...yearOptions]}
        disabled={disabled}
      />

      <Input
        label="Month"
        type="select"
        id="exportMonth"
        name="exportMonth"
        value={month}
        onChange={(e) => setMonth(e.target.value)}
        options={[{ value: "", label: "-- All months --" }, ...monthOptions]}
        disabled={disabled || monthOptions.length === 0}
      />
    </div>
  );
});

export default ExportTransactionModalContent;
