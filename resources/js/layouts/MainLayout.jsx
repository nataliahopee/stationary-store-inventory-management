import { Outlet } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import Footer from "../components/Footer";

export default function MainLayout() {
    return (
        <div className="h-screen flex overflow-hidden bg-[var(--color-background)]">
            {/* Sidebar mengatur sendiri collapsed state */}
            <Sidebar />

            {/* Content area */}
            <div className="flex-1 flex flex-col">
                {/* Main area yang scroll mandiri */}
                <main className="flex-1 overflow-auto p-6">
                <Outlet />
                </main>

                <Footer />
            </div>
        </div>
    );
}
