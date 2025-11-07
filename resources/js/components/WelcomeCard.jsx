export default function WelcomeCard({ user }) {
    // mapping sambutan per role
    const roleMessages = {
        admin: "Manage the system easily and monitor all warehouse activities here!",
        manager: "Monitor your team and inventory more easily today.",
        staff: "Have a good day, don't forget to check your latest transactions.",
    };

    const currentDate = new Date().toLocaleDateString("en-ID", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
    });

    return (
        <div className="flex justify-between items-center px-10 py-5 md:py-3 lg:py-0 bg-[var(--color-primary)] rounded-xl shadow">
            {/* Bagian kiri */}
            <div className="space-y-2">
                <div className="text-sm text-white">{currentDate}</div>
                <h2 className="text-3xl font-bold text-white">
                    Hello {user?.name || "User"}!
                </h2>
                <p className="text-white text-sm">
                    {roleMessages[user?.role] || "Selamat datang di aplikasi kami."}
                </p>
            </div>

            {/* Bagian kanan (illustrasi) */}
            <div className="relative flex items-end">
                <img
                    src="/images/welcome-illustration.png"
                    alt="illustration"
                    className="w-70 h-auto object-contain relative -top-6"
                />
            </div>
        </div>
    );
}
