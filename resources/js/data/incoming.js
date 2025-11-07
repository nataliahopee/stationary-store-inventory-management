import users from "./users";
import items from "./items";

function findUserName(id) {
    const u = users.find((x) => x.id === id);
    return u ? u.name : "Unknown";
}
function findUserRole(id) {
    const u = users.find((x) => x.id === id);
    return u ? u.role : "unknown";
}
function dtISO(y, m, d, hh = 9, mm = 0) {
    return new Date(y, m, d, hh, mm).toISOString();
}
function formatDateTime(iso) {
    const d = new Date(iso);
    const dd = String(d.getDate()).padStart(2, "0");
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const yyyy = d.getFullYear();
    const hh = String(d.getHours()).padStart(2, "0");
    const min = String(d.getMinutes()).padStart(2, "0");
    return `${dd}-${mm}-${yyyy} ${hh}:${min}`;
}

const now = new Date();
const thisYear = now.getFullYear();

// helper to pick random element
function rand(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
}

// build 50 incoming transactions spread across months and users/items
const incoming = [];
for (let i = 1; i <= 50; i++) {
    // spread months across current year and previous year for variety
    const year = Math.random() < 0.85 ? thisYear : thisYear - 1;
    const month = Math.floor(Math.random() * 12); // 0..11
    const day = Math.floor(Math.random() * 25) + 1; // 1..25
    const hour = Math.floor(Math.random() * 9) + 8; // 8..16
    const minute = Math.floor(Math.random() * 60);

    const item = rand(items);
    const user = rand(users);

    const qty = Math.floor(Math.random() * 180) + 1; // 1..180

    incoming.push({
        id: `in-${String(i).padStart(3, "0")}`,
        code: `IN-${year}-${String(i).padStart(3, "0")}`,
        date: dtISO(year, month, day, hour, minute),
        dateTime: formatDateTime(dtISO(year, month, day, hour, minute)),
        itemSku: item.sku,
        itemName: item.name,
        quantity: qty,
        supplier: ["PT. Alat Tulis Sejahtera", "CV. Tinta Jaya", "PT. PaperCo", "PT. SmallGoods"][Math.floor(Math.random() * 4)],
        notes: ["Batch restock", "Pengiriman reguler", "Order besar", "Promo supplier", "Stok penyesuaian"][Math.floor(Math.random() * 5)],
        createdById: user.id,
        createdByName: findUserName(user.id),
        createdByRole: findUserRole(user.id),
        attachments: [
            {
                name: "invoice-in.png",
                url: "/images/invoice.png",
                size: 582000,                       // bytes (example)
                uploadedAt: "2025-03-12T09:50:00Z"  // ISO 8601 preferred
            },
            {
                name: "2b-pencils-2.png",
                url: "/images/2b-pencils-2.png",
                size: 423500,
                uploadedAt: "2025-03-12T09:51:00Z"
            },
            {
                name: "2b-pencils-3.jpg",
                url: "/images/2b-pencils-3.jpg",
                size: 198700,
                uploadedAt: "2025-03-12T09:52:00Z"
            }
        ],
    });
}

export default incoming;
