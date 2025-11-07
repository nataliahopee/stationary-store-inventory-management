import React, { useMemo, useState } from "react";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import {
    getAllTransactions,
    getIncomingTransactions,
    getOutgoingTransactions,
    getItems,
    getAvailableMonths,
    computeStockDistributionByCategory,
} from "../services/dataService";

const MONTH_NAMES = [
    "January","February","March","April","May","June",
    "July","August","September","October","November","December"
];

// fallback palette (dipakai kalau CSS var tidak tersedia)
const FALLBACK_COLORS = [
    "#2f80ed", "#27ae60", "#f2c94c", "#9b51e0", "#ff6b4a", "#bdbdbd"
];

export default function DonutChart({ initialMonthKey = null }) {
    const items = getItems();
    const incoming = getIncomingTransactions();
    const outgoing = getOutgoingTransactions();
    const allTx = getAllTransactions();

    const monthsFromTx = getAvailableMonths(allTx);

    const now = new Date();
    const current = {
        year: now.getFullYear(),
        monthIndex: now.getMonth(),
        key: `${now.getFullYear()}-${now.getMonth()}`,
        label: `${MONTH_NAMES[now.getMonth()]} ${now.getFullYear()}`,
    };

    const monthMap = {};
    const monthOptions = [];
    monthMap[current.key] = true;
    monthOptions.push(current);
    monthsFromTx.forEach((m) => {
        if (!monthMap[m.key]) {
        monthMap[m.key] = true;
        monthOptions.push(m);
        }
    });

    const [selected, setSelected] = useState(initialMonthKey ?? current.key);

    const selectedObj = useMemo(() => {
        if (!selected) return null;
        const [y, m] = selected.split("-").map(Number);
        if (Number.isNaN(y) || Number.isNaN(m)) return null;
        return { year: y, monthIndex: m, key: selected, label: `${MONTH_NAMES[m]} ${y}` };
    }, [selected]);

    const { totalItems, distribution } = useMemo(() => {
        if (!selectedObj) return { totalItems: 0, distribution: [] };
        return computeStockDistributionByCategory(items, incoming, outgoing, selectedObj.year, selectedObj.monthIndex);
    }, [items, incoming, outgoing, selectedObj]);

    const noData = !distribution || distribution.length === 0 || totalItems === 0;

    // helper baca css var dengan fallback
    const getCssVar = (name, fallback) => {
        try {
        if (typeof window === "undefined" || !window.getComputedStyle) return fallback;
        const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
        return v || fallback;
        } catch {
        return fallback;
        }
    };

    // map kategori ke CSS variable (sesuaikan key nama kategori jika berbeda di data)
    const categoryColorMap = useMemo(() => {
        return {
        "Writing Instruments": getCssVar("--color-writing", FALLBACK_COLORS[0]),
        "Paper Products": getCssVar("--color-paper", FALLBACK_COLORS[1]),
        "Organizing & Filing": getCssVar("--color-organizing", FALLBACK_COLORS[2]),
        "Stationary Tools": getCssVar("--color-tools", FALLBACK_COLORS[3]),
        "Others": getCssVar("--color-others", FALLBACK_COLORS[4]),
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []); // hanya perlu dihitung sekali di client

    return (
        <div>
            <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold">Stock Distribution</h3>

                <div>
                    <select
                        value={selected || ""}
                        onChange={(e) => setSelected(e.target.value)}
                        className="border rounded-lg px-3 py-1 border-gray-400 text-gray-500 text-sm"
                    >
                        {monthOptions.map((m) => (
                        <option key={m.key} value={m.key}>
                            {m.label}
                        </option>
                        ))}
                    </select>
                </div>
            </div>

            <div className="flex flex-col items-center">
                <div className="relative w-72 h-72 mx-auto">
                    <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                        {!noData && (
                            <Pie
                            data={distribution}
                            dataKey="value"
                            nameKey="category"
                            innerRadius="60%"
                            outerRadius="85%"
                            paddingAngle={4}
                            startAngle={90}
                            endAngle={-270}
                            >
                            {distribution.map((entry, index) => {
                                const fill = categoryColorMap[entry.category] ?? FALLBACK_COLORS[index % FALLBACK_COLORS.length];
                                return <Cell key={`cell-${index}`} fill={fill} />;
                            })}
                            </Pie>
                        )}

                        <Tooltip
                            formatter={(val, name, props) => {
                                const category = props?.payload?.category ?? name;
                                return [`${val}`, category];
                            }}
                            />

                        </PieChart>
                    </ResponsiveContainer>

                    <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                        <div className="text-sm text-gray-500">Total Items</div>
                        <div className="text-2xl font-bold">{totalItems}</div>
                        {/* <div className="text-sm text-gray-400">{selectedObj ? selectedObj.label : ""}</div> */}
                    </div>
                </div>

                <div className="mt-6 w-full grid grid-cols-2 gap-4">
                    {noData ? (
                        <div className="col-span-2 text-center text-gray-500">No data for selected month</div>
                    ) : (
                        distribution.map((d, i) => {
                        const color = categoryColorMap[d.category] ?? FALLBACK_COLORS[i % FALLBACK_COLORS.length];
                        return (
                            <div key={d.category} className="space-y-2">
                                <div className="w-40">
                                    <div className="text-sm text-gray-600">{d.category}</div>
                                    <div className="text-sm font-semibold">{Math.round(d.percent)}% <span className="text-gray-400">({d.value})</span></div>
                                </div>
                                {/* track full width */}
                                <div className="w-full rounded-full overflow-hidden bg-gray-200 h-2">
                                    <div
                                    className="h-full rounded-full"
                                    style={{
                                        width: `${Math.max(2, Math.min(100, d.percent))}%`, // clamp 2..100
                                        background: categoryColorMap[d.category] ?? "#ccc"
                                    }}
                                    />
                                </div>
                            </div>
                        );
                        })
                    )}
                </div>
            </div>
        </div>
    );
}
