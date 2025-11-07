import users from "./users";

function findUserName(id) {
    const u = users.find((x) => String(x.id) === String(id));
    return u ? u.name : "Unknown";
}
function findUserRole(id) {
    const u = users.find((x) => String(x.id) === String(id));
    return u ? u.role : "unknown";
}
function dtISO(y, m, d, hh = 9, mm = 0) {
    return new Date(y, m, d, hh, mm).toISOString();
}

const now = new Date();
const thisMonth = now.getMonth();
const thisYear = now.getFullYear();

/**
 * Activity log dummy
 * - columns: id, timestamp, userId, userName, role, activity, ip
 * - includes examples for: login, item add/edit/delete, incoming/outgoing tx add/edit/delete/export,
 *   admin user management (add/edit/delete), user edit own profile, user change password.
 */

const activity = [
    // recent logins
    {
        id: "act-001",
        timestamp: dtISO(thisYear, thisMonth, 26, 8, 2),
        userId: 1,
        userName: findUserName(1),
        role: findUserRole(1),
        activity: "User login",
        ip: "10.0.0.2",
    },
    {
        id: "act-002",
        timestamp: dtISO(thisYear, thisMonth, 26, 8, 10),
        userId: 3,
        userName: findUserName(3),
        role: findUserRole(3),
        activity: "User login",
        ip: "10.0.0.13",
    },

    // item operations
    {
        id: "act-003",
        timestamp: dtISO(thisYear, thisMonth, 24, 9, 15),
        userId: 5,
        userName: findUserName(5),
        role: findUserRole(5),
        activity: "Added new item SKU-011 (Sticky Notes)",
        ip: "192.168.1.20",
    },
    {
        id: "act-004",
        timestamp: dtISO(thisYear, thisMonth, 25, 11, 30),
        userId: 6,
        userName: findUserName(6),
        role: findUserRole(6),
        activity: "Edited item SKU-003 (Kertas A4) - updated quantity",
        ip: "192.168.1.21",
    },
    {
        id: "act-005",
        timestamp: dtISO(thisYear, thisMonth, 20, 14, 5),
        userId: 4,
        userName: findUserName(4),
        role: findUserRole(4),
        activity: "Deleted item SKU-009 (Stapler Mini)",
        ip: "192.168.1.22",
    },

    // incoming transactions
    {
        id: "act-006",
        timestamp: dtISO(thisYear, thisMonth, 23, 10, 12),
        userId: 2,
        userName: findUserName(2),
        role: findUserRole(2),
        activity: "Added incoming transaction IN-045 (Pensil 2B x 100)",
        ip: "192.168.1.23",
    },
    {
        id: "act-007",
        timestamp: dtISO(thisYear, thisMonth, 23, 12, 40),
        userId: 2,
        userName: findUserName(2),
        role: findUserRole(2),
        activity: "Edited incoming transaction IN-042 (change qty 50 -> 75)",
        ip: "192.168.1.23",
    },
    {
        id: "act-008",
        timestamp: dtISO(thisYear, thisMonth, 19, 15, 0),
        userId: 3,
        userName: findUserName(3),
        role: findUserRole(3),
        activity: "Deleted incoming transaction IN-037",
        ip: "192.168.1.24",
    },
    {
        id: "act-009",
        timestamp: dtISO(thisYear, thisMonth, 22, 16, 5),
        userId: 3,
        userName: findUserName(3),
        role: findUserRole(3),
        activity: "Exported incoming transactions report (monthly)",
        ip: "192.168.1.25",
    },

    // outgoing transactions
    {
        id: "act-010",
        timestamp: dtISO(thisYear, thisMonth, 18, 9, 35),
        userId: 7,
        userName: findUserName(7),
        role: findUserRole(7),
        activity: "Added outgoing transaction OUT-021 (Pulpen Hitam x 40)",
        ip: "192.168.1.26",
    },
    {
        id: "act-011",
        timestamp: dtISO(thisYear, thisMonth, 18, 10, 10),
        userId: 7,
        userName: findUserName(7),
        role: findUserRole(7),
        activity: "Edited outgoing transaction OUT-018 (notes updated)",
        ip: "192.168.1.26",
    },
    {
        id: "act-012",
        timestamp: dtISO(thisYear, thisMonth, 21, 13, 50),
        userId: 8,
        userName: findUserName(8),
        role: findUserRole(8),
        activity: "Deleted outgoing transaction OUT-019",
        ip: "192.168.1.27",
    },
    {
        id: "act-013",
        timestamp: dtISO(thisYear, thisMonth, 21, 14, 20),
        userId: 8,
        userName: findUserName(8),
        role: findUserRole(8),
        activity: "Exported outgoing transactions report (weekly)",
        ip: "192.168.1.27",
    },

    // user management by admin
    {
        id: "act-014",
        timestamp: dtISO(thisYear, thisMonth, 10, 11, 11),
        userId: 1,
        userName: findUserName(1),
        role: findUserRole(1),
        activity: "Admin added new user 'Clara Wijaya' (role: staff)",
        ip: "192.168.1.28",
    },
    {
        id: "act-015",
        timestamp: dtISO(thisYear, thisMonth, 12, 9, 5),
        userId: 1,
        userName: findUserName(1),
        role: findUserRole(1),
        activity: "Admin edited user 'Evi Hartono' (role -> manager)",
        ip: "192.168.1.28",
    },
    {
        id: "act-016",
        timestamp: dtISO(thisYear, thisMonth - 1, 29, 10, 40),
        userId: 1,
        userName: findUserName(1),
        role: findUserRole(1),
        activity: "Admin deleted user 'Temp User'",
        ip: "192.168.1.28",
    },

    // user own profile changes and password
    {
        id: "act-017",
        timestamp: dtISO(thisYear, thisMonth, 5, 17, 22),
        userId: 4,
        userName: findUserName(4),
        role: findUserRole(4),
        activity: "User updated own profile (name/email)",
        ip: "192.168.1.29",
    },
    {
        id: "act-018",
        timestamp: dtISO(thisYear, thisMonth, 6, 18, 3),
        userId: 6,
        userName: findUserName(6),
        role: findUserRole(6),
        activity: "User changed own password",
        ip: "192.168.1.30",
    },

    // additional varied entries to have richer history
    {
        id: "act-019",
        timestamp: dtISO(thisYear, thisMonth - 2, 14, 8, 0),
        userId: 9,
        userName: findUserName(9),
        role: findUserRole(9),
        activity: "Ran inventory audit report",
        ip: "192.168.1.31",
    },
    {
        id: "act-020",
        timestamp: dtISO(thisYear, thisMonth, 2, 9, 15),
        userId: 1,
        userName: findUserName(1),
        role: findUserRole(1),
        activity: "User login",
        ip: "10.0.0.2",
    },
    {
        id: "act-021",
        timestamp: dtISO(thisYear, thisMonth, 3, 14, 22),
        userId: 3,
        userName: findUserName(3),
        role: findUserRole(3),
        activity: "Created outgoing transaction OUT-001",
        ip: "192.168.1.11",
    },
    {
        id: "act-022",
        timestamp: dtISO(thisYear, thisMonth - 1, 12, 8, 10),
        userId: 2,
        userName: findUserName(2),
        role: findUserRole(2),
        activity: "Updated item SKU-002",
        ip: "192.168.1.12",
    },
    {
        id: "act-023",
        timestamp: dtISO(thisYear, thisMonth, 15, 10, 5),
        userId: 3,
        userName: findUserName(3),
        role: findUserRole(3),
        activity: "Exported incoming transactions report",
        ip: "192.168.1.13",
    },
    {
        id: "act-024",
        timestamp: dtISO(thisYear, thisMonth - 3, 18, 14, 10),
        userId: 9,
        userName: findUserName(9),
        role: findUserRole(9),
        activity: "Ran monthly stock reconciliation",
        ip: "192.168.1.19",
    },
];

export default activity;
