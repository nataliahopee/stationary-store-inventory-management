import USERS from "../data/users";
import ITEMS_RAW from "../data/items";
import CATEGORIES from "../data/category";
import INCOMING from "../data/incoming";
import OUTGOING from "../data/outgoing";
import ACTIVITY from "../data/activity";

/* --------------------------
  Basic getters
   -------------------------- */

// expose categories
export function getCategories() { return CATEGORIES; }

// build quick lookup map for category id -> category object
const buildCategoryMap = (() => {
  let map = null;
  return () => {
    if (map) return map;
    map = {};
    (CATEGORIES || []).forEach((c) => {
      map[c.id] = c;
    });
    return map;
  };
})();

// getItems now returns items with 'category' (category_name) resolved from category_id
export function getItems() {
  const catMap = buildCategoryMap();
  return (ITEMS_RAW || []).map((it) => {
    const cat = catMap[it.category_id];
    // keep original fields and add/override 'category' for backward compatibility
    return {
      ...it,
      category: cat?.category_name || it.category || "Others",
      category_code: cat?.category_code || it.category_code || null,
    };
  });
}

export function getUsers() { return USERS; }
export function getIncomingTransactions() { return INCOMING; }
export function getOutgoingTransactions() { return OUTGOING; }
export function getActivityLog() { return ACTIVITY; }

/* unify incoming & outgoing into one array with type field */
export function getAllTransactions() {
  const incoming = getIncomingTransactions().map((t) => ({ ...t, type: "incoming" }));
  const outgoing = getOutgoingTransactions().map((t) => ({ ...t, type: "outgoing" }));
  return [...incoming, ...outgoing].sort((a, b) => new Date(b.date) - new Date(a.date));
}

// get transactions for staff
export function getTransactionsForUser(user) {
  const all = getAllTransactions();

  if (!user || !user.role) return [];

  if (user.role === "admin" || user.role === "manager") {
    return all;
  } else if (user.role === "staff") {
    return all.filter((t) => t.createdById === user.id);
  }

  return [];
}

/* helper display for created by */
function capitalize(s) { if (!s) return ""; return s.charAt(0).toUpperCase() + s.slice(1); }
export function displayCreatedBy(tx) {
  if (!tx) return "";
  return `${tx.createdByName} - ${capitalize(tx.createdByRole)}`;
}

/* format date/time helper for UI (dd-mm-yyyy HH:MM) */
export function formatDateTime(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  return `${dd}-${mm}-${yyyy} ${hh}:${min}`;
}

// year filter
export function getAvailableYears(transactions) {
  const years = transactions.map((t) => new Date(t.date).getFullYear());
  return [...new Set(years)].sort((a, b) => a - b); // urut kecil → besar
}

/**
 * computeSummaryForUser(user)
 * - user: object returned by auth (should include id and role) OR null
 * - returns { totalItems, totalStock, incomingThisMonth, outgoingThisMonth }
 *
 * Behavior:
 * - totalItems = number of distinct items
 * - totalStock = sum of item.quantity
 * - incoming/outgoingThisMonth:
 *    - admin/manager => count of transactions in current month (all users)
 *    - staff => count of transactions in current month where createdById === user.id
 */
export function computeSummaryForUser(user) {
  const items = getItems();
  const transactions = getAllTransactions();

  const totalItems = items.length;
  const totalStock = items.reduce((acc, it) => acc + Number(it.quantity || 0), 0);

  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();

  // transactions in current month and year
  const txThisMonth = transactions.filter((t) => {
    const d = new Date(t.date);
    return d.getFullYear() === currentYear && d.getMonth() === currentMonth;
  });

  let incomingThisMonth = 0;
  let outgoingThisMonth = 0;

  if (!user || !user.role) {
    incomingThisMonth = 0;
    outgoingThisMonth = 0;
  } else if (user.role === "admin" || user.role === "manager") {
    incomingThisMonth = txThisMonth.filter((t) => t.type === "incoming").length;
    outgoingThisMonth = txThisMonth.filter((t) => t.type === "outgoing").length;
  } else if (user.role === "staff") {
    incomingThisMonth = txThisMonth.filter((t) => t.type === "incoming" && t.createdById === user.id).length;
    outgoingThisMonth = txThisMonth.filter((t) => t.type === "outgoing" && t.createdById === user.id).length;
  }

  return { totalItems, totalStock, incomingThisMonth, outgoingThisMonth };
}


// helpers untuk month label
const MONTH_NAMES = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December"
];

export function getAvailableMonths(transactions) {
  // transactions: array dengan t.date (ISO)
  const keys = new Set();
  transactions.forEach((t) => {
    const d = new Date(t.date);
    const key = `${d.getFullYear()}-${d.getMonth()}`; // e.g. "2025-8"
    keys.add(key);
  });

  const arr = Array.from(keys).map((k) => {
    const [y, m] = k.split("-").map(Number);
    return {
      year: y,
      monthIndex: m, // 0..11
      key: k,
      label: `${MONTH_NAMES[m]} ${y}`,
    };
  });

  // sort ascending by year,month
  arr.sort((a, b) => (a.year - b.year) || (a.monthIndex - b.monthIndex));
  return arr;
}

/**
 * computeStockDistributionByCategory
 * - items: array of items, each item MUST have: sku, quantity, category (string)
 * - incoming: array of incoming transactions (has itemSku, quantity, date)
 * - outgoing: array of outgoing transactions (has itemSku, quantity, date)
 * - year, monthIndex: month we want snapshot (monthIndex 0..11)
 *
 * Algorithm:
 * - assume item.quantity === current stock (snapshot now)
 * - for each item, compute sum of movements (incoming - outgoing) that OCCUR AFTER the selected month end
 * - stockAtEndOfMonth = currentStock - movementsAfter
 * - aggregate stockAtEndOfMonth per item.category
 */
export function computeStockDistributionByCategory(items, incoming, outgoing, year, monthIndex) {
  // end of selected month (exclusive boundary for "after")
  const endOfMonth = new Date(year, monthIndex + 1, 0, 23, 59, 59, 999); // last ms of month

  // index transactions by itemSku for performance
  const incomingBySku = {};
  incoming.forEach((t) => {
    if (!t.itemSku) return;
    const d = new Date(t.date);
    // only consider transactions AFTER endOfMonth (we need movements after selected month)
    if (d > endOfMonth) {
      incomingBySku[t.itemSku] = (incomingBySku[t.itemSku] || 0) + Number(t.quantity || 0);
    }
  });

  const outgoingBySku = {};
  outgoing.forEach((t) => {
    if (!t.itemSku) return;
    const d = new Date(t.date);
    if (d > endOfMonth) {
      outgoingBySku[t.itemSku] = (outgoingBySku[t.itemSku] || 0) + Number(t.quantity || 0);
    }
  });

  // compute stock per category
  const perCategory = {};
  let totalItems = 0;

  items.forEach((it) => {
    const sku = it.sku;
    const currentQty = Number(it.quantity || 0);
    const movInAfter = incomingBySku[sku] || 0;
    const movOutAfter = outgoingBySku[sku] || 0;

    // Estimated stock at end of selected month
    const stockAtEnd = currentQty - (movInAfter - movOutAfter);

    const cat = it.category || "Others";
    perCategory[cat] = (perCategory[cat] || 0) + Math.max(0, stockAtEnd); // don't allow negative display
    totalItems += Math.max(0, stockAtEnd);
  });

  // convert to array, compute percent
  const result = Object.keys(perCategory).map((cat) => {
    const value = perCategory[cat];
    const percent = totalItems > 0 ? (value / totalItems) * 100 : 0;
    return { category: cat, value, percent };
  }).sort((a, b) => b.value - a.value);

  return { totalItems, distribution: result };
}

/**
 * getLowStockItems
 * - threshold: angka (default 5) -> ambil item yang quantity <= threshold
 * - limit: number|null -> batasi hasil
 * - sortAsc: kalau true urut dari paling sedikit ke banyak (default true)
 *
 * mengembalikan array item (yang sama struktur seperti di items.js)
 */
export function getLowStockItems({ threshold = 5, limit = null, sortAsc = true } = {}) {
  const items = getItems() || [];
  const low = items
    .map(it => ({ ...it, quantity: Number(it.quantity || 0) }))
    .filter(it => it.quantity <= Number(threshold))
    .sort((a, b) => (sortAsc ? a.quantity - b.quantity : b.quantity - a.quantity));

  return Number.isInteger(limit) ? low.slice(0, limit) : low;
}