import api from './api'; // axios instance with baseURL + auth header

// summary cards
export async function fetchDashboardSummary() {
    const res = await api.get('/dashboard/summary');
    return res.data;
}

// table recent transactions
export async function fetchRecentTransactions(limit = 10) {
    const res = await api.get('/transactions/recent', { params: { limit } });
    // backend returns { data: [...] }
    return res.data.data ?? [];
}

// barchart/diagram batang transactions
export async function fetchTransactionsForChart(year = undefined) {
    const params = {};
    if (year) params.year = year;
    const res = await api.get('/transactions/chart', { params });
    // expect res.data = { years: [], year: 2025, data: [...] }
    return res.data || { years: [], year: null, data: [] };
}

// donutchart stock distribution
export async function fetchStockDistribution(year, monthIndex) {
    const params = {};
    if (year !== undefined && year !== null) params.year = year;
    if (monthIndex !== undefined && monthIndex !== null) params.month = monthIndex; // 0..11
    const res = await api.get('/transactions/stock-distribution', { params });
    // expected res.data = { total, distribution: [...] }
    return res.data ?? { total: 0, distribution: [] };
}

export async function fetchLowStockItems({ threshold = 5, limit = 6, sortAsc = true } = {}) {
    const params = { threshold, limit, sortAsc: sortAsc ? 'true' : 'false' };
    const res = await api.get('/items/low-stock', { params });
    // API returns { data: [...] }
    return res.data.data ?? [];
}