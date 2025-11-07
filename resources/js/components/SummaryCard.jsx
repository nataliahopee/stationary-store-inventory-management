import { Package, Layers, ArrowDownCircle, ArrowUpCircle } from "lucide-react";

export default function SummaryCard({ type, value }) {
    // Mapping config: tiap type punya title, warna, dan icon
    const config = {
            items: {
            title: "Total Items",
            color: "var(--color-total-items)",
            icon: <Package size={28} color="white" />,
        },
            stock: {
            title: "Total Stock Available",
            color: "var(--color-stock-available)",
            icon: <Layers size={28} color="white" />,
        },
            incoming: {
            title: "Incoming Transaction This Month",
            color: "var(--color-incoming)",
            icon: <ArrowDownCircle size={28} color="white" />,
        },
            outgoing: {
            title: "Outgoing Transaction This Month",
            color: "var(--color-outgoing)",
            icon: <ArrowUpCircle size={28} color="white" />,
        },
    };

    const cfg = config[type] || {};

    return (
        <div className="flex items-center bg-white shadow rounded-xl p-4">
            {/* Bagian Icon */}
            <div
            className="flex items-center justify-center rounded-xl w-14 h-14 flex-shrink-0"
            style={{ backgroundColor: cfg.color }}
            >
                {cfg.icon}
            </div>


            {/* Bagian Title & Value */}
            <div className="ml-4">
                <p className="text-gray-500 text-xs font-medium">{cfg.title}</p>
                <p className="text-xl font-bold text-[var(--color-text)]">{value}</p>
            </div>
        </div>
    );
}
