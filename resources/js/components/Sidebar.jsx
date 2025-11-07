import React, { useEffect, useState, useRef } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import {Menu, Home, Package, Repeat, Users, Settings, Activity, ChevronDown, LogOut,} from "lucide-react";
import { useAuth } from "../auth";
import ModalWrapper from "../layouts/ModalWrapper";
import ModalDangerContent from "./modal-contents/ModalDangerContent";
import Button from "./Buttons";
import { avatarPublicUrl } from '../utils/avatar';

export default function Sidebar({ collapsed: collapsedProp = undefined }) {
    const { user, logout } = useAuth();
    const location = useLocation();
    const navigate = useNavigate();

    const [internalCollapsed, setInternalCollapsed] = useState(false);
    const collapsed = typeof collapsedProp === "boolean" ? collapsedProp : internalCollapsed;

    // helper untuk menandai apakah route sedang berada di group transactions
    const isTransactionsActive = location.pathname.startsWith("/transactions");

    useEffect(() => {
        if (typeof collapsedProp !== "boolean") {
        try {
            const raw = localStorage.getItem("sidebar_collapsed");
            if (raw === "1") setInternalCollapsed(true);
        } catch (e) {
            // ignore
        }
        }
    }, [collapsedProp]);

    useEffect(() => {
        if (typeof collapsedProp !== "boolean") {
        try {
            localStorage.setItem("sidebar_collapsed", internalCollapsed ? "1" : "0");
        } catch (e) {}
        }
    }, [internalCollapsed, collapsedProp]);

    // dropdown state (transactions)
    const [openTransactions, setOpenTransactions] = useState(false);

    // refs and popover positioning (for collapsed popover mode)
    const btnTransactionsRef = useRef(null);
    const popoverRef = useRef(null);
    const [popoverPos, setPopoverPos] = useState({ top: 0, left: 0 });

    // Close popover if clicking outside (only relevant when collapsed)
    useEffect(() => {
    function handleDocClick(e) {
        if (!collapsed) return;
        if (!openTransactions) return;
        if (
        popoverRef.current &&
        !popoverRef.current.contains(e.target) &&
        btnTransactionsRef.current &&
        !btnTransactionsRef.current.contains(e.target)
        ) {
        setOpenTransactions(false);
        }
    }
    document.addEventListener("mousedown", handleDocClick);
    return () => document.removeEventListener("mousedown", handleDocClick);
    }, [openTransactions, collapsed]);

    // compute popover position when opening in collapsed mode
    useEffect(() => {
    if (collapsed && openTransactions && btnTransactionsRef.current) {
        const rect = btnTransactionsRef.current.getBoundingClientRect();
        // use viewport coordinates (fixed positioning)
        setPopoverPos({
        top: rect.top + 4, // small offset
        left: rect.right + 8, // place just right of sidebar/button
        });
    }
    }, [openTransactions, collapsed]);

    // open transactions dropdown automatically when route is under /transactions,
    // otherwise close it (this also closes when user navigates to other menus)
    useEffect(() => {
        if (location.pathname.startsWith("/transactions")) {
        setOpenTransactions(true);
        } else {
        setOpenTransactions(false);
        }
    }, [location.pathname]);

    // close transactions dropdown/popover whenever sidebar collapsed state changes
    useEffect(() => {
    // if sidebar toggles (open -> close OR close -> open), ensure dropdown/popover is closed
    setOpenTransactions(false);
    }, [collapsed]);


    const transactionsChildren = [
        { key: "incoming", to: "/transactions/incoming", label: "Incoming Transactions" },
        { key: "outgoing", to: "/transactions/outgoing", label: "Outgoing Transactions" },
    ];

    const otherMenus = [
        { key: "users", to: "/users", label: "Users Management", icon: Users, roles: ["admin"] },
        { key: "settings", to: "/settings", label: "Setting", icon: Settings, roles: ["admin", "manager", "staff"] },
        { key: "activity", to: "/activity-log", label: "Activity Log", icon: Activity, roles: ["admin"] },
    ];

    const [showLogoutModal, setShowLogoutModal] = useState(false);

    function handleLogoutClick() {
        setShowLogoutModal(true); // tampilkan modal konfirmasi
    }

    function confirmLogout() {
        logout();          // fungsi logout dari context/auth kamu
        navigate("/login"); // arahkan ke halaman login
    }


    // toggle handler (only changes internal state if uncontrolled)
    function toggleCollapsed() {
        if (typeof collapsedProp === "boolean") return; // controlled by parent, ignore
        setInternalCollapsed((s) => !s);
    }

    return (
        <aside
        className={`${collapsed ? "w-20" : "w-64"} bg-[var(--color-neutral)] flex-shrink-0 flex flex-col transition-all duration-200`}
        aria-label="Sidebar"
        >
            {/* TOP BAR inside sidebar: logo + hamburger */}
            <div className={`p-3`}>
                {!collapsed ? (
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <img
                            src="/images/logo.png"
                            alt="logo"
                            className="w-7 h-6"
                            title="INVELA"
                            />
                            <h1 className="text-md font-bold text-[var(--color-text)]">INVELA</h1>
                        </div>

                        <button
                            onClick={toggleCollapsed}
                            className="p-1 rounded hover:bg-[var(--color-menu-hover)]/30 focus:outline-none"
                            aria-label={collapsed ? "Open sidebar" : "Collapse sidebar"}
                            title={collapsed ? "Open sidebar" : "Collapse sidebar"}
                        >
                            <Menu className="w-5 h-5 text-[var(--color-text)]" />
                        </button>
                    </div>
                ) : (
                    <div className="flex flex-col items-center space-y-2">
                    {/* Hamburger at very top (center) */}
                    <button
                        onClick={toggleCollapsed}
                        className="p-1 rounded hover:bg-[var(--color-menu-hover)]/30 focus:outline-none"
                        aria-label={collapsed ? "Open sidebar" : "Collapse sidebar"}
                        title={collapsed ? "Open sidebar" : "Collapse sidebar"}
                    >
                        <Menu className="w-5 h-5 text-[var(--color-text)]" />
                    </button>

                    {/* Logo below hamburger, centered */}
                    <img
                        src="/images/logo.png"
                        alt="logo"
                        className="w-6 h-6"
                        title="INVELA"
                    />
                    </div>
                )}
            </div>

        {/* PROFILE */}
        {user && (
            <div className={collapsed ? "flex flex-col items-center gap-2 mb-5 py-4" : "flex flex-col items-center gap-2 mb-5 py-4"}>
                <img
                    src={avatarPublicUrl(user.avatar) || "/images/default-avatar.png"}
                    alt={`${user.name} avatar`}
                    className={collapsed ? "w-10 h-10 rounded-full" : "w-16 h-16 p-1 rounded-full border-1 border-white object-cover"}
                    title={collapsed ? user.name : undefined} // tooltip saat collapsed
                />

                {/* hanya tampilkan nama & role ketika sidebar tidak collapsed */}
                {!collapsed && (
                <div className="text-center">
                    <div className="font-semibold">{user.name}</div>
                    <div className="text-xs text-gray-500">{user.role}</div>
                </div>
                )}
            </div>
        )}

        {/* NAV (scrollable) */}
        <nav className="mt-2 px-2 py-2 overflow-auto flex-1 space-y-1">
            {/* Dashboard */}
            {["admin", "manager", "staff"].includes(user?.role) && (
            <NavLink
                to="/dashboard"
                end
                title={collapsed ? "Dashboard" : undefined}
                className={({ isActive }) =>
                `group flex ${collapsed ? "justify-center" : "items-center gap-3"} p-2 rounded-lg text-sm transition-colors ${
                    isActive
                    ? "bg-[var(--color-text)] text-white"
                    : "text-[var(--color-text)] hover:text-white hover:bg-[var(--color-menu-hover)]"
                }`
                }
            >
                <Home className="w-5 h-5 text-current" />
                {!collapsed && <span className="truncate">Dashboard</span>}
            </NavLink>
            )}

            {/* Item Management */}
            {["admin", "manager", "staff"].includes(user?.role) && (
            <NavLink
                to="/items"
                title={collapsed ? "Item Management" : undefined}
                className={({ isActive }) =>
                `group flex ${collapsed ? "justify-center" : "items-center gap-3"} p-2 rounded-lg text-sm transition-colors ${
                    isActive
                    ? "bg-[var(--color-text)] text-white"
                    : "text-[var(--color-text)] hover:text-white hover:bg-[var(--color-menu-hover)]"
                }`
                }
            >
                <Package className="w-5 h-5 text-current" />
                {!collapsed && <span className="truncate">Item Management</span>}
            </NavLink>
            )}

            {/* Transactions parent */}
            {["admin", "manager", "staff"].includes(user?.role) && (
                <div className="relative">
                    <button
                        ref={btnTransactionsRef}
                        type="button"
                        onClick={() => setOpenTransactions((s) => !s)}
                        aria-expanded={openTransactions}
                        aria-controls="transactions-dropdown"
                        title={collapsed ? "Transactions" : undefined}
                        className={
                            // If collapsed: center icon; apply active/bg and hover styles.
                            // If not collapsed: keep neutral appearance (no bg on hover/active).
                            collapsed
                            ? `group w-full flex justify-center p-2 rounded-lg text-sm transition-colors
                                ${isTransactionsActive ? "bg-[var(--color-text)] text-white" : "text-[var(--color-text)] hover:bg-[var(--color-menu-hover)] hover:text-white"}`
                            : `group w-full flex items-center justify-between gap-3 p-2 rounded-lg text-sm text-[var(--color-text)]`
                        }
                    >
                        <div className={collapsed ? "" : "flex items-center gap-3"}>
                            <Repeat className={collapsed ? "w-5 h-5 text-current" : "w-5 h-5 text-current"} />
                            {!collapsed && <span>Transactions</span>}
                        </div>

                        {/* Chevron only visible when not collapsed (keep behavior) */}
                        {!collapsed && (
                            <ChevronDown
                            className={`w-4 h-4 transition-transform cursor-pointer ${openTransactions ? "rotate-180" : "rotate-0"}`}
                            />
                        )}
                    </button>

                    {/* 1) Inline dropdown when sidebar is OPEN */}
                    {!collapsed && (
                    <div
                        id="transactions-dropdown"
                        className={`mt-1 overflow-hidden transition-all ${openTransactions ? "max-h-40" : "max-h-0"}`}
                        style={{ transitionProperty: "max-height", transitionDuration: "250ms" }}
                    >
                        <div className="relative pl-6">
                            {/* vertical line */}
                            <div className="absolute left-3 top-2 bottom-2 w-px bg-[var(--color-text)]" />
                            {/* dropdown menu */}
                            <div className="flex flex-col space-y-1">
                                {transactionsChildren.map((child) => (
                                <NavLink
                                    key={child.key}
                                    to={child.to}
                                    title={collapsed ? child.label : undefined}
                                    className={({ isActive }) =>
                                    `block text-sm pl-4 py-2 rounded-lg transition-colors ${
                                        isActive
                                        ? "bg-[var(--color-text)] text-white font-medium"
                                        : "text-[var(--color-text)] hover:text-white hover:bg-[var(--color-menu-hover)]"
                                    }`
                                    }
                                    onClick={() => setOpenTransactions(false)}
                                >
                                    {child.label}
                                </NavLink>
                                ))}
                            </div>
                        </div>
                    </div>
                    )}

                    {/* 2) Popover when sidebar is COLLAPSED */}
                    {collapsed && openTransactions && (
                    <div
                        ref={popoverRef}
                        style={{
                        position: "fixed",
                        top: popoverPos.top,
                        left: popoverPos.left,
                        zIndex: 60,
                        }}
                        className="bg-[var(--color-neutral)] rounded-lg shadow-lg p-4 min-w-[220px]"
                    >
                        <h1 className="text-sm text-[var(--color-text)] mb-3">Transactions</h1>
                        <div className="relative pl-3">
                            <div className="absolute left-0 top-2 bottom-2 w-px bg-[var(--color-text)]" />
                            <div className="flex flex-col gap-1">
                                {transactionsChildren.map((child) => (
                                <NavLink
                                    key={child.key}
                                    to={child.to}
                                    className={({ isActive }) =>
                                    `block text-sm pl-4 py-2 rounded-lg transition-colors ${
                                        isActive
                                        ? "bg-[var(--color-text)] text-white font-medium"
                                        : "text-[var(--color-text)] hover:text-white hover:bg-[var(--color-menu-hover)]"
                                    }`
                                    }
                                    onClick={() => setOpenTransactions(false)}
                                >
                                    {child.label}
                                </NavLink>
                                ))}
                            </div>
                        </div>
                    </div>
                    )}
                </div>
            )}

            {/* other menus */}
            {otherMenus
            .filter((m) => m.roles.includes(user?.role))
            .map((m) => {
                const Icon = m.icon;
                return (
                <NavLink
                    key={m.key}
                    to={m.to}
                    title={collapsed ? m.label : undefined}
                    className={({ isActive }) =>
                    `group flex ${collapsed ? "justify-center" : "items-center gap-3"} p-2 rounded-lg text-sm transition-colors ${
                        isActive
                        ? "bg-[var(--color-text)] text-white"
                        : "text-[var(--color-text)] hover:text-white hover:bg-[var(--color-menu-hover)]"
                    }`
                    }
                >
                    <Icon className="w-5 h-5 text-current" />
                    {!collapsed && <span className="truncate">{m.label}</span>}
                </NavLink>
                );
            })}
        </nav>

        {/* bottom logout */}
        <div className="p-4">
            <div className="flex justify-center">
            <button
                onClick={handleLogoutClick}
                className="flex items-center text-sm justify-center gap-2 px-3 py-2 rounded hover:bg-slate-100 cursor-pointer"
                title="Log Out"
            >
                <LogOut className="w-3 h-3 text-[var(--color-text)]" />
                {!collapsed && <span>Log Out</span>}
            </button>
            </div>
        </div>
        <ModalWrapper
            isOpen={showLogoutModal}
            onClose={() => setShowLogoutModal(false)}
            title="Confirm Logout"
            size="sm"
            position="top-center"
            footer={
                <div className="flex justify-end gap-3">
                    <Button
                        variant="neutral"
                        size="md"
                        onClick={() => setShowLogoutModal(false)}
                    >
                        Batal
                    </Button>
                    <Button
                        variant="danger"
                        size="md"
                        // icon={<LogOut />}
                        onClick={confirmLogout}
                    >
                        Logout
                    </Button>
                </div>
            }
        >
            <ModalDangerContent
                message="Are you sure you want to log out?"
                details="You will be required to log in again to access the application."
            />
        </ModalWrapper>

        </aside>

        
    );
}
