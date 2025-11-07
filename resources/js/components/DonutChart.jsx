import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";

const FALLBACK_COLORS = [
    "#2f80ed", "#27ae60", "#f2c94c", "#9b51e0", "#ff6b4a", "#bdbdbd"
];

// helper baca css var dengan fallback (sama seperti yang kamu pakai)
const getCssVar = (name, fallback) => {
    try {
        if (typeof window === "undefined" || !window.getComputedStyle) return fallback;
        const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
        return v || fallback;
    } catch {
        return fallback;
    }
};

// default mapping category name -> css var name (prefix '--')
const DEFAULT_COLOR_MAP = {
    "Writing Instruments": "--color-writing",
    "Paper Products": "--color-paper",
    "Organizing & Filing": "--color-organizing",
    "Stationery Tools": "--color-tools",
    "Others": "--color-others",
};

export default function DonutChart({
    title = "",
    distribution = [], // [{ category, value, percent }]
    total = 0,
    totalLabel = "Total",
    valueKey = "value",
    nameKey = "category",
    height = 288, // px
    colors = FALLBACK_COLORS,
    // colorMap: object with category => color-string OR css-var-name (e.g. '--color-writing')
    colorMap = {},
    tooltipFormatter = null,
    noDataMessage = "No data",
}) {
    const noData = !distribution || distribution.length === 0 || total === 0;

    // merge default map with incoming prop (prop overrides defaults)
    const mergedColorMap = { ...DEFAULT_COLOR_MAP, ...(colorMap || {}) };

    const getColor = (category, index) => {
        const mapped = mergedColorMap?.[category];
        if (typeof mapped === "string") {
        // treat value starting with '--' as css var name
        if (mapped.startsWith("--")) return getCssVar(mapped, colors[index % colors.length]);
        return mapped;
        }
        return colors[index % colors.length];
    };

    const defaultTooltipFormatter = (val, _name, props) => {
        const label = props?.payload?.[nameKey] ?? _name;
        return [`${val}`, label];
    };

    return (
        <div className="flex flex-col items-center">
        {title && <div className="mb-4 text-lg font-semibold">{title}</div>}

        <div style={{ width: "100%", height: height }} className="relative">
            <ResponsiveContainer width="100%" height="100%">
            <PieChart>
                {!noData && (
                <Pie
                    data={distribution}
                    dataKey={valueKey}
                    nameKey={nameKey}
                    innerRadius="60%"
                    outerRadius="85%"
                    paddingAngle={4}
                    startAngle={90}
                    endAngle={-270}
                >
                    {distribution.map((entry, index) => {
                    const fill = getColor(entry[nameKey], index);
                    return <Cell key={`cell-${index}`} fill={fill} />;
                    })}
                </Pie>
                )}

                <Tooltip wrapperStyle={{ zIndex: 5 }} formatter={tooltipFormatter ?? defaultTooltipFormatter} />
            </PieChart>
            </ResponsiveContainer>

            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <div className="text-sm text-gray-500">{totalLabel}</div>
                <div className="text-2xl font-bold">{total}</div>
            </div>
        </div>

        <div className="mt-3 w-full grid grid-cols-2 gap-4">
            {noData ? (
            <div className="col-span-2 text-center text-gray-500">{noDataMessage}</div>
            ) : (
            distribution.map((d, i) => {
                const color = getColor(d[nameKey], i);
                const percent = Math.round(d.percent);
                return (
                <div key={d[nameKey]} className="space-y-2">
                    <div className="w-40">
                    <div className="text-sm text-gray-600">{d[nameKey]}</div>
                    <div className="text-sm font-semibold">
                        {percent}% <span className="text-gray-400">({d[valueKey]})</span>
                    </div>
                    </div>

                    <div className="w-full rounded-full overflow-hidden bg-gray-200 h-2">
                    <div
                        className="h-full rounded-full"
                        style={{
                        width: `${Math.max(2, Math.min(100, percent))}%`,
                        background: color,
                        }}
                    />
                    </div>
                </div>
                );
            })
            )}
        </div>
        </div>
    );
}
