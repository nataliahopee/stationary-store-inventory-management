import React, { useState, useEffect, useMemo } from "react";
import { useAuth } from "../auth";
import WelcomeCard from "../components/WelcomeCard";
import SummaryCard from "../components/SummaryCard";
import BarChartTransactions from "../components/BarChartTransactions";
import DonutChart from "../components/DonutChart";
import RecentTransactions from "../components/table-contents/RecentTransactions";
import LowStockList from "../components/LowStockList";
import { computeSummaryForUser, 
        getAllTransactions, 
        getTransactionsForUser,
        getAvailableYears,
        getItems,
        getIncomingTransactions,
        getOutgoingTransactions,
        getAvailableMonths,
        computeStockDistributionByCategory,
        } from "../services/dataService";

import {fetchDashboardSummary, fetchTransactionsForChart, fetchStockDistribution } from "../services/dashboardDataService";

const MONTH_NAMES = [
    "January","February","March","April","May","June",
    "July","August","September","October","November","December"
];

export default function Dashboard() {
    const { user } = useAuth();

    // ----------- SUMMARY FROM BACKEND -----------
    const [summary, setSummary] = useState({
        totalItems: 0,
        totalStock: 0,
        incomingThisMonth: 0,
        outgoingThisMonth: 0,
    });
    const [summaryLoading, setSummaryLoading] = useState(true);

    useEffect(() => {
        let mounted = true;
        (async () => {
            setSummaryLoading(true);
            try {
                const data = await fetchDashboardSummary();
                if (!mounted) return;
                setSummary({
                    totalItems: data.totalItems ?? 0,
                    totalStock: data.totalStock ?? 0,
                    incomingThisMonth: data.incomingThisMonth ?? 0,
                    outgoingThisMonth: data.outgoingThisMonth ?? 0,
                });
            } catch (err) {
                console.error("Failed to fetch dashboard summary:", err);
                // optional: show toast / Swal
            } finally {
                if (mounted) setSummaryLoading(false);
            }
        })();
        return () => { mounted = false; };
    }, [user]);
    // --------------------------------------------

    // --- CHART DATA FROM BACKEND ---
    const [chartTransactions, setChartTransactions] = useState([]); // will hold {type,date,quantity,...}
    const [chartYears, setChartYears] = useState([]);
    const [selectedYearForChart, setSelectedYearForChart] = useState(null);
    const [chartLoading, setChartLoading] = useState(true);

    // initial fetch: get years + default year + data
    useEffect(() => {
        let mounted = true;
        (async () => {
            setChartLoading(true);
            try {
                // no year => controller returns latest-year data + years
                const res = await fetchTransactionsForChart();
                if (!mounted) return;
                setChartYears(res.years ?? []);
                const defaultYear = res.year ?? (res.years && res.years.length ? Math.max(...res.years) : new Date().getFullYear());
                setSelectedYearForChart((prev) => prev ?? defaultYear);
                setChartTransactions(res.data ?? []);
            } catch (err) {
                console.error("fetchTransactionsForChart initial error:", err);
                setChartYears([]);
                setChartTransactions([]);
            } finally {
                if (mounted) setChartLoading(false);
            }
        })();
        return () => { mounted = false; };
    }, [user]); // re-fetch if user changes (role matters)

    // fetch when selectedYearForChart changes
    useEffect(() => {
        if (!selectedYearForChart) return;
        let mounted = true;
        (async () => {
            setChartLoading(true);
            try {
                const res = await fetchTransactionsForChart(selectedYearForChart);
                if (!mounted) return;
                setChartTransactions(res.data ?? []);
            } catch (err) {
                console.error("fetchTransactionsForChart error:", err);
                setChartTransactions([]);
            } finally {
                if (mounted) setChartLoading(false);
            }
        })();
        return () => { mounted = false; };
    }, [selectedYearForChart, user]);

    // Use chartYears for the dropdown in the UI (instead of local years variable).
    // Provide a fallback array for rendering.
    const yearsForDropdown = chartYears.length ? chartYears : [new Date().getFullYear()];
    // --------------------------------------------
    
    // ---------- DONUT CHART from Backend ----------
    const items = getItems();
    const incoming = getIncomingTransactions();
    const outgoing = getOutgoingTransactions();
    const allTx = getAllTransactions(); // gunakan semua tx untuk daftar bulan (atau pakai transactions jika mau filter role)

    // build month options (sertakan current month di depan)
    const now = new Date();
    const current = {
        year: now.getFullYear(),
        monthIndex: now.getMonth(),
        key: `${now.getFullYear()}-${now.getMonth()}`,
        label: `${MONTH_NAMES[now.getMonth()]} ${now.getFullYear()}`,
    };

    const monthsFromTx = getAvailableMonths(allTx);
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

    const [selectedMonth, setSelectedMonth] = useState(current.key);
    useEffect(() => {
        // jika ada bulan baru (monthOptions berubah) tetap pilih current jika selectedMonth kosong
        if (!selectedMonth && monthOptions.length > 0) setSelectedMonth(monthOptions[0].key);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [monthOptions.length]);

    const selectedMonthObj = useMemo(() => {
        if (!selectedMonth) return null;
        const [y,m] = selectedMonth.split("-").map(Number);
        if (Number.isNaN(y) || Number.isNaN(m)) return null;
        return { year: y, monthIndex: m, key: selectedMonth, label: `${MONTH_NAMES[m]} ${y}` };
    }, [selectedMonth]);

    // compute distribution untuk donut (memakai service yang sudah kamu punya)
    const { totalItems, distribution } = useMemo(() => {
        if (!selectedMonthObj) return { totalItems: 0, distribution: [] };
        return computeStockDistributionByCategory(
        items,
        incoming,
        outgoing,
        selectedMonthObj.year,
        selectedMonthObj.monthIndex
        );
    }, [items, incoming, outgoing, selectedMonthObj]);

    const [donutDistribution, setDonutDistribution] = useState([]);
    const [donutTotal, setDonutTotal] = useState(0);
    const [donutLoading, setDonutLoading] = useState(false);

    useEffect(() => {
        if (!selectedMonthObj) return;
        let mounted = true;
        (async () => {
            setDonutLoading(true);
            try {
                // selectedMonthObj.monthIndex is 0..11 (matches our API 'month' param)
                const resp = await fetchStockDistribution(selectedMonthObj.year, selectedMonthObj.monthIndex);
                if (!mounted) return;
                setDonutDistribution(resp.distribution ?? []);
                setDonutTotal(resp.total ?? 0);
            } catch (err) {
                console.error("fetchStockDistribution error:", err);
                setDonutDistribution([]);
                setDonutTotal(0);
            } finally {
                if (mounted) setDonutLoading(false);
            }
        })();
        return () => { mounted = false; };
    }, [selectedMonthObj, user]);

    return (
        <div>
        <h1 className="text-2xl font-bold mb-4">Dashboard</h1>

        {/* ADMIN */}
        {user?.role === "admin" && (
            <div className="space-y-5">
                <WelcomeCard user={user} />
                <div className="grid grid-cols-1 lg:grid-cols-[3fr_2fr] lg:space-x-5 gap-y-5">
                    {/* summary card + transactions chart + tabel recent */}
                    <div className="space-y-5">
                        {/* summary grid */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <SummaryCard type="items" value={summary.totalItems} />
                            <SummaryCard type="stock" value={summary.totalStock} />
                            <SummaryCard type="incoming" value={summary.incomingThisMonth} />
                            <SummaryCard type="outgoing" value={summary.outgoingThisMonth} />
                        </div>
                        {/* barchart trasaction flow */}
                        <div className="p-6 bg-white shadow rounded-xl space-y-4">
                            <div className="flex items-center justify-between mb-4">
                                <div>
                                    <h1 className="text-lg font-semibold">Transaction Trends</h1>
                                </div>
                                {/* Dropdown filter tahun */}
                                <div>
                                    <select
                                        value={selectedYearForChart ?? ""}
                                        onChange={(e) => setSelectedYearForChart(Number(e.target.value))}
                                        className="border rounded-lg px-3 py-1 border-gray-400 text-gray-500 text-sm"
                                    >
                                        {yearsForDropdown.map((y) => (
                                            <option key={y} value={y}>{y}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            {/* Barchart */}
                            <BarChartTransactions
                                transactions={chartTransactions}
                                year={selectedYearForChart}
                                mode="count"
                                colors={{
                                    incoming: "var(--color-incoming)",
                                    outgoing: "var(--color-outgoing)",
                                }}
                            />
                        </div>
                        <div className="p-5 bg-white shadow rounded-xl">
                            <RecentTransactions 
                                user={user} 
                                limit={4} 
                                headerClassName="bg-[var(--color-table-dashboard)] text-[var(--color-text-table1)]" 
                            />
                        </div>
                    </div>

                    {/* donut chart + low stock list */}
                    <div className="space-y-5">
                        {/* donut chart */}
                        <div className="p-8 bg-white shadow rounded-xl">
                            <div className="flex items-center justify-between mb-4">
                                <h3 className="text-lg font-semibold">Stock Distribution</h3>

                                <div>
                                    <select
                                    value={selectedMonth || ""}
                                    onChange={(e) => setSelectedMonth(e.target.value)}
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

                            <DonutChart
                                title={""}
                                distribution={donutDistribution}
                                total={donutTotal}
                                totalLabel="Total Items"
                                tooltipFormatter={null} // optional: keep default
                                noDataMessage={donutLoading ? "Loading..." : "No data"}
                                colorMap={{
                                    "Writing Instruments": "--color-writing",
                                    "Paper Products": "--color-paper",
                                    "Organizing & Filing": "--color-organizing",
                                    "Stationary Tools": "--color-tools",
                                    Others: "--color-others",
                                }}
                            />
                        </div>
                        <div className="p-6 bg-white shadow rounded-xl">
                            <LowStockList
                                threshold={5}
                                limit={6}
                                title="Low Stock Items List"
                                onItemClick={(item) => {
                                    console.log("clicked item", item);
                                }}
                            />
                        </div>

                    </div>
                </div>
            </div>
        )}

        {/* MANAGER */}
        {user?.role === "manager" && (
            <div className="space-y-5">
                <WelcomeCard user={user} />
                <div className="grid grid-cols-1 lg:grid-cols-[3fr_2fr] lg:space-x-5 gap-y-5">
                    {/* summary card + transactions chart + tabel recent */}
                    <div className="space-y-5">
                        {/* summary grid */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <SummaryCard type="items" value={summary.totalItems} />
                            <SummaryCard type="stock" value={summary.totalStock} />
                            <SummaryCard type="incoming" value={summary.incomingThisMonth} />
                            <SummaryCard type="outgoing" value={summary.outgoingThisMonth} />
                        </div>
                        {/* barchart trasaction flow */}
                        <div className="p-6 bg-white shadow rounded-xl space-y-4">
                            <div className="flex items-center justify-between mb-4">
                                <div>
                                    <h1 className="text-lg font-semibold">Transaction Trends</h1>
                                </div>
                                {/* Dropdown filter tahun */}
                                <div>
                                    <select
                                        value={selectedYearForChart ?? ""}
                                        onChange={(e) => setSelectedYearForChart(Number(e.target.value))}
                                        className="border rounded-lg px-3 py-1 border-gray-400 text-gray-500 text-sm"
                                    >
                                        {yearsForDropdown.map((y) => (
                                            <option key={y} value={y}>{y}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            {/* Barchart */}
                            <BarChartTransactions
                                transactions={chartTransactions}
                                year={selectedYearForChart}
                                mode="count"
                                colors={{
                                    incoming: "var(--color-incoming)",
                                    outgoing: "var(--color-outgoing)",
                                }}
                            />
                        </div>
                        <div className="p-5 bg-white shadow rounded-xl">
                            <RecentTransactions user={user} limit={4} headerClassName="bg-[var(--color-table-dashboard)] text-[var(--color-text-table1)]" />
                        </div>
                    </div>

                    {/* donut chart + low stock list */}
                    <div className="space-y-5">
                        <div className="p-8 bg-white shadow rounded-xl">
                            <div className="flex items-center justify-between mb-4">
                                <h3 className="text-lg font-semibold">Stock Distribution</h3>

                                <div>
                                    <select
                                    value={selectedMonth || ""}
                                    onChange={(e) => setSelectedMonth(e.target.value)}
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

                            <DonutChart
                                title={""}
                                distribution={donutDistribution}
                                total={donutTotal}
                                totalLabel="Total Items"
                                tooltipFormatter={null}
                                noDataMessage={donutLoading ? "Loading..." : "No data"}
                                colorMap={{
                                    "Writing Instruments": "--color-writing",
                                    "Paper Products": "--color-paper",
                                    "Organizing & Filing": "--color-organizing",
                                    "Stationary Tools": "--color-tools",
                                    Others: "--color-others",
                                }}
                            />
                        </div>
                        <div className="p-6 bg-white shadow rounded-xl">
                            <LowStockList
                                threshold={5}
                                limit={6}
                                title="Low Stock Items List"
                                onItemClick={(item) => {
                                    console.log("clicked item", item);
                                }}
                            />
                        </div>

                    </div>
                </div>
            </div>
        )}

        {/* STAFF */}
        {user?.role === "staff" && (
            <div className="space-y-5">
                <WelcomeCard user={user} />
                {/* summary grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    <SummaryCard type="items" value={summary.totalItems} />
                    <SummaryCard type="stock" value={summary.totalStock} />
                    <SummaryCard type="incoming" value={summary.incomingThisMonth} />
                    <SummaryCard type="outgoing" value={summary.outgoingThisMonth} />
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-[3fr_2fr] lg:space-x-5 gap-y-5">
                    <div className="p-5 bg-white rounded shadow">
                        <RecentTransactions user={user} limit={4} headerClassName="bg-[var(--color-table-dashboard)] text-[var(--color-text-table1)]" />
                    </div>
                    {/* barchart trasaction flow */}
                    <div className="p-6 bg-white shadow rounded-xl space-y-4">
                        <div className="flex items-center justify-between mb-4">
                            <div>
                                <h1 className="text-lg font-semibold">Transaction Trends</h1>
                            </div>
                            {/* Dropdown filter tahun */}
                            <div>
                                <select
                                    value={selectedYearForChart ?? ""}
                                    onChange={(e) => setSelectedYearForChart(Number(e.target.value))}
                                    className="border rounded-lg px-3 py-1 border-gray-400 text-gray-500 text-sm"
                                >
                                    {yearsForDropdown.map((y) => (
                                        <option key={y} value={y}>{y}</option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        {/* Barchart */}
                        <BarChartTransactions
                            transactions={chartTransactions}
                            year={selectedYearForChart}
                            mode="count"
                            colors={{
                                incoming: "var(--color-incoming)",
                                outgoing: "var(--color-outgoing)",
                            }}
                        />
                    </div>
                </div>
            </div>
        )}
        </div>
    );
}
