import Input from "../../Input";

/**
 * ShowInfoUserModalContent
 *
 * Props:
 * - user: object (user data) { avatar, name, email, phone, role, active/status, ... }
 * - onClose() optional (ModalWrapper biasanya memberikan onClose)
 *
 * This component is purely presentational — the parent controls opening/closing.
 */


/** helper untuk membuat URL publik dari nilai avatar di DB */
function avatarPublicUrl(avatarPath) {
    if (!avatarPath) return null;
    if (/^https?:\/\//i.test(avatarPath)) return avatarPath;
    if (avatarPath.startsWith("/storage/")) return window.location.origin + avatarPath;
    if (avatarPath.startsWith("storage/")) return window.location.origin + "/" + avatarPath;
    // common stored value: "avatars/xxx.png"
    return window.location.origin + "/storage/" + avatarPath.replace(/^\/+/, "");
}

export default function ShowInfoUserModalContent({ user = {}, onClose = () => {} }) {
    const avatar = user.avatar ?? user.photo ?? "";
    const preview = avatarPublicUrl(avatar);

    const initials = (user.name || "")
        .split(" ")
        .map((s) => s[0] || "")
        .slice(0, 2)
        .join("")
        .toUpperCase();

    const isActive = typeof user.active === "boolean" ? user.active : (user.status === "active");

    return (
        <div className="p-4">
            <div className="flex flex-col items-center gap-4">
                <div className="w-28 h-28 rounded-full overflow-hidden bg-gray-100 flex items-center justify-center text-2xl font-semibold text-gray-600">
                    {preview ? (
                        <img src={preview} alt={user.name} className="w-full h-full object-cover" />
                    ) : (
                        <span>{initials || "?"}</span>
                    )}
                </div>

                <div className="w-full space-y-3">
                    <Input label="Name" type="text" value={user.name ?? "-"} readOnly disabled />
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <Input label="Email" type="email" value={user.email ?? "-"} readOnly disabled />
                        <Input label="Phone" type="tel" value={user.phone ?? "-"} readOnly disabled />
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <Input label="Role" type="email" value={user.role ?? "-"} readOnly disabled />
                        <Input label="Status" type="tel" value={user.status ?? "-"} readOnly disabled />
                    </div>
                </div>
            </div>
        </div>
    );
}
