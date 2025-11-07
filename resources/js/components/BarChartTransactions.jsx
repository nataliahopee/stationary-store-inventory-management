import React, { useMemo } from "react";
import {
    ResponsiveContainer,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    Tooltip,
    Legend,
    CartesianGrid,
    LabelList,
} from "recharts";

/**
 * props:
 * - transactions: array of { type: "incoming"|"outgoing", date: ISOString, quantity: number, ... }
 * - year: number (e.g. 2025)
 * - mode: "count" | "quantity"  (count = number of transactions, quantity = sum(quantity))
 * - colors: { incoming: string, outgoing: string } optional (CSS color values)
 */
export default function BarChartTransactions({
    transactions = [],
    year = new Date().getFullYear(),
    title = "Transaction Trends",
    mode = "count",
    colors = { incoming: "var(--color-incoming)", outgoing: "var(--color-outgoing)" },
}) {
    // Build monthly aggregated series (Jan..Dec)
    const data = useMemo(() => {
        const months = [
        "Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"
        ];
        // init 12 months
        const series = months.map((m, i) => ({
            month: m,
            monthIndex: i,
            incoming: 0,
            outgoing: 0,
        }));

        transactions.forEach((t) => {
            if (!t || !t.date) return;
            const d = new Date(t.date);
            if (d.getFullYear() !== Number(year)) return;
            const idx = d.getMonth();
            const key = t.type === "incoming" ? "incoming" : "outgoing";
            if (mode === "quantity") {
                series[idx][key] += Number(t.quantity || 0);
            } else {
                // count mode
                series[idx][key] += 1;
            }
        });

        return series;
    }, [transactions, year, mode]);

    // tooltip formatter
    function tooltipFormatter(value, name) {
        // name from Recharts is the Bar's `name` prop (e.g. "Incoming" or "Outgoing")
        const key = String(name || "").toLowerCase();
        const label = key.includes("incoming") ? "Incoming" : key.includes("outgoing") ? "Outgoing" : String(name);
        return [value, label];
    }


    return (
        <div>
            {/* <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold">{title}</h3>
                <div className="text-sm text-gray-500">{year}</div>
            </div> */}

            <div style={{ width: "100%", height: 300 }}>
                <ResponsiveContainer>
                    <BarChart data={data} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} />
                        <XAxis dataKey="month" />
                        <YAxis />
                        <Tooltip formatter={tooltipFormatter} />
                        <Legend verticalAlign="bottom" height={36} />
                        <Bar
                            dataKey="incoming"
                            name="Incoming"
                            fill={colors.incoming}
                            barSize={12}
                            radius={[6,6,0,0]}
                        >
                        <LabelList dataKey="incoming" position="top" formatter={(v) => (v ? v : "")} />
                        </Bar>

                        <Bar
                            dataKey="outgoing"
                            name="Outgoing"
                            fill={colors.outgoing}
                            barSize={12}
                            radius={[6,6,0,0]}
                        >
                        <LabelList dataKey="outgoing" position="top" formatter={(v) => (v ? v : "")} />
                        </Bar>
                    </BarChart>
                </ResponsiveContainer>
            </div>
        </div>
    );
}
