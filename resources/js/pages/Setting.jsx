import React, { useEffect, useMemo, useRef, useState } from "react";
import Button from "../components/Buttons";
import Input from "../components/Input";
import { Camera, Trash2, Edit2, Eye, Lock, Save } from "lucide-react";
import { getUsers } from "../services/dataService";
import Swal from "sweetalert2";

import { fetchCurrentUser, updateProfile, uploadAvatar, deleteAvatar, updatePassword } from "../services/user";
import { useAuth } from "../auth";
import { avatarPublicUrl } from '../utils/avatar';


/**
 * My Setting page - connected to backend
 *
 * Requirements:
 * - AuthProvider must export { user, refreshUser }
 * - services/user.js must implement fetchCurrentUser, updateProfile, updatePassword, uploadAvatar, deleteAvatar
 * - Backend endpoints:
 *    GET  /api/user
 *    PUT  /api/user
 *    PUT  /api/user/password
 *    POST /api/user/avatar
 *    DELETE /api/user/avatar
 */

export default function Setting() {
    const { user: authUser, refreshUser } = useAuth(); // user from auth (should include id)
    const usersAll = useMemo(() => getUsers() || [], []);

    // find full user record from dummy data if authUser is minimal
    const initialUserRecord = useMemo(() => {
        if (!authUser) return null;
        // match by id (try strict equals or string/number tolerance)
        const found = usersAll.find((u) => String(u.id) === String(authUser.id));
        return found ?? { ...authUser };
    }, [authUser, usersAll]);


    // local profile state (we'll edit this locally)
    // const [profile, setProfile] = useState(() => initialUserRecord ?? null);
    const [profile, setProfile] = useState(null);
    useEffect(() => {
    // if authUser minimal, fetch server data
    (async () => {
        try {
        const u = authUser?.id ? await fetchCurrentUser() : null;
        setProfile(u || authUser || null);
        } catch (err) {
        setProfile(authUser || null);
        }
    })();
    }, [authUser]);

    
    // keep profile sync when initialUserRecord changes (e.g., data loaded)
    useEffect(() => setProfile(initialUserRecord ?? null), [initialUserRecord]);

    // which panel is active: "show" | "edit" | "password"
    const [activePanel, setActivePanel] = useState("show");

    // EDIT form state
    const [editName, setEditName] = useState("");
    const [editPhone, setEditPhone] = useState("");
    const [editEmail, setEditEmail] = useState("");
    const [editErrors, setEditErrors] = useState({ name: "", email: "" });
    const [savingProfile, setSavingProfile] = useState(false);
    // when profile changes, populate edit fields
    useEffect(() => {
        if (profile) {
        setEditName(profile.name || "");
        setEditPhone(profile.phone || "");
        setEditEmail(profile.email || "");
        setEditErrors({ name: "", email: "" });
        }
    }, [profile]);

    // PASSWORD form state
    const [currentPassword, setCurrentPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [pwError, setPwError] = useState("");
    const [savingPassword, setSavingPassword] = useState(false);

    // photo preview / upload
    const [photoPreview, setPhotoPreview] = useState(profile?.avatar ?? null);
    const fileInputRef = useRef(null);

    useEffect(() => {
        setPhotoPreview(profile?.avatar ? avatarPublicUrl(profile.avatar) : null);
    }, [profile]);

    // helper: check uniqueness for name/email among other users
    const isNameTaken = (name) => {
        if (!name) return false;
        const lower = name.trim().toLowerCase();
        return usersAll.some((u) => String(u.id) !== String(profile?.id) && (u.name || "").trim().toLowerCase() === lower);
    };
    const isEmailTaken = (email) => {
        if (!email) return false;
        const lower = email.trim().toLowerCase();
        return usersAll.some((u) => String(u.id) !== String(profile?.id) && (u.email || "").trim().toLowerCase() === lower);
    };

    // handle Upload photo (open hidden file input)
    const handleUploadClick = () => {
        if (fileInputRef.current) fileInputRef.current.click();
    };

    // const handleFileChange = (e) => {
    //     const f = e.target.files && e.target.files[0];
    //     if (!f) return;
    //     // create preview
    //     const url = URL.createObjectURL(f);
    //     setPhotoPreview(url);
    //     // simulate saving: update profile.avatar to preview url
    //     setProfile((p) => ({ ...(p || {}), avatar: url }));
    //     // Note: in a real app you'd send the file to backend here
    // };

    const handleFileChange = async (e) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;

    // show local preview immediately
    const url = URL.createObjectURL(f);
    setPhotoPreview(url);

    try {
            const res = await uploadAvatar(f); // service handles FormData
            // backend returns user & avatar path
            const avatarPath = res.avatar; // e.g. "avatars/abc.jpg"
            // build public URL
            const publicUrl = `${window.location.origin}/storage/${avatarPath}`;
            setPhotoPreview(publicUrl);
            setProfile(res.user);
            // also refresh auth context
            await refreshUser();
            Swal.fire({ icon: 'success', title: 'Uploaded', timer: 1200, showConfirmButton: false });
        } catch (err) {
            console.error(err);
            Swal.fire({ icon: 'error', title: 'Upload failed', text: err?.response?.data?.message || err.message });
        }
    };

    function avatarPublicUrl(avatarPath) {
  if (!avatarPath) return null;

  // already absolute URL
  if (/^https?:\/\//i.test(avatarPath)) return avatarPath;

  // already has /storage/ prefix
  if (avatarPath.startsWith('/storage/')) {
    return window.location.origin + avatarPath;
  }

  // already has storage prefix without leading slash
  if (avatarPath.startsWith('storage/')) {
    return window.location.origin + '/' + avatarPath;
  }

  // common case: stored as "avatars/xxx.jpg" -> prefix with /storage/
  return window.location.origin + '/storage/' + avatarPath.replace(/^\/+/, '');
}



    // const handleDeletePhoto = async () => {
    //     const res = await Swal.fire({
    //         icon: "warning",
    //         title: "Delete profile photo?",
    //         text: "Are you sure you want to remove your profile photo?",
    //         showCancelButton: true,
    //         confirmButtonText: "Delete",
    //         cancelButtonText: "Cancel",
    //         confirmButtonColor: "#dc2626",
    //     });

    //     if (!res.isConfirmed) return;

    //     setPhotoPreview(null);
    //     setProfile((p) => ({ ...(p || {}), avatar: null }));

    //     await Swal.fire({
    //         icon: "success",
    //         title: "Deleted",
    //         text: "Profile photo removed.",
    //         timer: 1400,
    //         showConfirmButton: false,
    //     });
    // };

    const handleDeletePhoto = async () => {
        const res = await Swal.fire({
                icon: "warning",
                title: "Delete profile photo?",
                text: "Are you sure you want to remove your profile photo?",
                showCancelButton: true,
                confirmButtonText: "Delete",
                cancelButtonText: "Cancel",
                confirmButtonColor: "#dc2626",
            });
        if (!res.isConfirmed) return;

        try {
            await deleteAvatar();
            setPhotoPreview(null);
            await refreshUser();
            setProfile(prev => ({ ...(prev||{}), avatar: null }));
            Swal.fire({ icon: 'success', title: 'Deleted', timer: 1200, showConfirmButton: false });
        } catch (err) {
            Swal.fire({ icon: 'error', title: 'Delete failed' });
        }
    };


    // handle Save Edit
    const handleSaveEdit = async (e) => {
        e?.preventDefault?.();
        setEditErrors({ name: "", email: "" });

        // client-side simple validation
        const errs = { name: "", email: "" };
        let ok = true;
        if (!editName.trim()) {
            errs.name = "Name is required";
            ok = false;
        }
        if (!editEmail.trim()) {
            errs.email = "Email is required";
            ok = false;
        } else {
            const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!re.test(editEmail.trim())) {
                errs.email = "Invalid email";
                ok = false;
            }
        }

        setEditErrors(errs);
        if (!ok) {
            const firstError = errs.name || errs.email;
            await Swal.fire({ icon: "error", title: "Validation Error", text: firstError, confirmButtonColor: "#dc2626" });
            return;
        }

        setSavingProfile(true);
        try {
        const payload = {
            name: editName.trim(),
            email: editEmail.trim(),
            phone: editPhone?.trim() || null,
        };
        const res = await updateProfile(payload);
        setProfile(res.user);
        // sync auth context
        try { await refreshUser(); } catch (_) {}
        Swal.fire({ icon: "success", title: "Saved", text: "Profile changes saved.", timer: 1200, showConfirmButton: false });
        setActivePanel("show");
        } catch (err) {
        console.error(err);
        const message = err?.response?.data?.message || err.message || "Failed to save";
        // If validation errors returned from backend, show them
            if (err?.response?.data?.errors) {
                const errors = err.response.data.errors;
                setEditErrors({
                    name: errors.name?.[0] ?? "",
                    email: errors.email?.[0] ?? "",
                });
            }
            await Swal.fire({ icon: "error", title: "Error", text: message, confirmButtonColor: "#dc2626" });
        } finally {
            setSavingProfile(false);
        }
    };

    // handle Change Password
    const handleSavePassword = async (e) => {
        e?.preventDefault?.();
        setPwError("");

        if (!newPassword || newPassword.length < 6) {
            setPwError("Password must be at least 6 characters");
            await Swal.fire({ icon: "error", title: "Validation Error", text: "Password must be at least 6 characters", confirmButtonColor: "#dc2626" });
            return;
        }
        if (newPassword !== confirmPassword) {
            setPwError("Passwords do not match");
            await Swal.fire({ icon: "error", title: "Validation Error", text: "Passwords do not match", confirmButtonColor: "#dc2626" });
            return;
        }

        setSavingPassword(true);
        try {
            // if you want to require current password, include currentPassword
            await updatePassword({ password: newPassword, password_confirmation: confirmPassword, current_password: currentPassword || undefined });
            setNewPassword("");
            setConfirmPassword("");
            setCurrentPassword("");
            await Swal.fire({ icon: "success", title: "Password updated", text: "Your password has been updated.", timer: 1200, showConfirmButton: false });
            setActivePanel("show");
        } catch (err) {
            console.error(err);
            const message = err?.response?.data?.message || err.message || "Failed to change password";
            await Swal.fire({ icon: "error", title: "Error", text: message, confirmButtonColor: "#dc2626" });
        } finally {
            setSavingPassword(false);
        }
    };


    if (!profile) {
        return (
        <div>
            <h1 className="text-2xl font-bold mb-4">My Setting</h1>
            <div className="bg-white p-6 rounded shadow">User not found or not logged in.</div>
        </div>
        );
    }
    
    const avatarUrl = photoPreview ?? avatarPublicUrl(profile?.avatar);


    // UI helpers
    const renderProfileCard = () => (
        <div>
            <div className="bg-white rounded-xl shadow p-6 flex flex-col items-center">
                {/* foto section */}
                <div className="relative">
                    {/* outer wrapper: buat border + gap dengan padding */}
                    <div className="rounded-full ring-4 ring-[var(--color-secondary)]/20 p-1">
                        {/* inner container memotong image jadi lingkaran */}
                        <div className="w-36 h-36 rounded-full overflow-hidden bg-gray-100">
                            {avatarUrl ? (
                                <img
                                src={avatarUrl}
                                alt={profile.name}
                                className="object-cover w-full h-full block"
                                />
                            ) : (
                                <div className="w-full h-full flex items-center justify-center text-gray-400 text-xl">
                                    {(profile.name || "").split(" ").map(s => s[0]).slice(0,2).join("")}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* camera icon overlay */}
                    <div className="absolute right-3 bottom-0 bg-[var(--color-secondary)] rounded-full border-2 border-white">
                        <button
                            onClick={handleUploadClick}
                            className="flex items-center justify-center w-7 h-7 rounded-full text-white hover:bg-white hover:text-[var(--color-secondary)]"
                            title="Upload new photo"
                        >
                        <Camera className="w-4 h-4" />
                        </button>
                    </div>
                </div>

                <input ref={fileInputRef} onChange={handleFileChange} type="file" accept="image/*" className="hidden" />

                <div className="mt-4 text-center">
                    <div className="text-lg font-semibold">{profile.name}</div>
                    <div className="text-sm text-gray-500 capitalize">{profile.role}</div>
                </div>

            </div>
            <div className="mt-4 flex flex-col space-y-2 w-full">
                <Button 
                    // icon={<Camera />} 
                    onClick={handleUploadClick} 
                    variant="primary" 
                    size="md" 
                    className="w-full"
                >
                    Upload New Photo
                </Button>
                <Button 
                    // icon={<Trash2 />} 
                    onClick={handleDeletePhoto} 
                    variant="danger" 
                    size="md"
                    className="w-full"
                >
                    Delete Photo
                </Button>
            </div>
        </div>
    );

    const renderShowCard = () => (
        <div className="bg-white rounded-xl shadow p-6">
            <h3 className="text-lg font-semibold mb-4">Show My Profile</h3>

            <div className="grid grid-cols-2 gap-4">
                <div>
                    <Input 
                        label="User ID" 
                        type="text" 
                        id="show_user_id" 
                        value={String(profile.id)} 
                        disabled
                    />
                </div>
                <div>
                    <Input 
                        label="Role" 
                        type="text" 
                        id="show_role" 
                        value={profile.role} 
                        disabled 
                    />
                </div>

                <div>
                    <Input 
                        label="Name" 
                        type="text" 
                        id="show_name" 
                        value={profile.name} 
                        disabled
                    />
                </div>
                <div>
                    <Input 
                        label="Phone" 
                        type="text" 
                        id="show_phone" 
                        value={profile.phone} 
                        disabled
                    />
                </div>

                <div className="col-span-2">
                    <Input 
                        label="Email" 
                        type="text" 
                        id="show_email" 
                        value={profile.email} 
                        disabled 
                    />
                </div>
            </div>
        </div>
    );

    const renderEditCard = () => (
        <form className="bg-white rounded-xl shadow p-6" onSubmit={handleSaveEdit}>
            <h3 className="text-lg font-semibold mb-4">Edit Profile</h3>

            <div className="grid grid-cols-2 gap-4">
                <div>
                    <Input 
                        label="User ID" 
                        type="text" 
                        id="edit_user_id" 
                        value={String(profile.id)} 
                        disabled
                    />
                </div>
                <div>
                    <Input 
                        label="Role" 
                        type="text" 
                        id="edit_role" 
                        value={profile.role} 
                        disabled
                    />
                </div>

                <div>
                    <Input label="Name" type="text" id="edit_name" value={editName} onChange={(e) => setEditName(e.target.value)} />
                    {editErrors.name && <div className="mt-1 text-sm text-red-600">{editErrors.name}</div>}
                </div>
                <div>
                    <Input label="Phone" type="text" id="edit_phone" value={editPhone} onChange={(e) => setEditPhone(e.target.value)} />
                    {editErrors.phone && <div className="mt-1 text-sm text-red-600">{editErrors.phone}</div>}
                </div>

                <div className="col-span-2">
                    <Input label="Email" type="text" id="edit_email" value={editEmail} onChange={(e) => setEditEmail(e.target.value)} />
                    {editErrors.email && <div className="mt-1 text-sm text-red-600">{editErrors.email}</div>}
                </div>

                <div className="col-span-2 flex justify-end gap-3 pt-2">
                    <Button 
                        variant="neutral" 
                        size="md" 
                        onClick={() => { setActivePanel("show"); }}
                        >
                        Cancel
                    </Button>
                    <Button 
                        icon={<Save size={18} strokeWidth={1.5} />}
                        variant="secondary" 
                        size="md" 
                        type="submit"
                        disabled={savingProfile}
                    >
                        {savingProfile ? "Saving..." : "Save Changes"}
                    </Button>
                </div>
            </div>
        </form>
    );

    const renderPasswordCard = () => (
    <form
        className="bg-white rounded-xl shadow p-6 flex flex-col min-h-[280px]" // atur min-h sesuai kebutuhan
        onSubmit={handleSavePassword}
    >
        <h3 className="text-lg font-semibold mb-4">Change Password</h3>

        {/* konten form yang akan tumbuh memenuhi area */}
        <div className="flex-grow">
            <div className="grid grid-cols-1 gap-4 max-w-full">
                <div>
                <Input
                    label="New Password"
                    type="password"
                    id="newPassword"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full"
                />
                </div>

                <div>
                <Input
                    label="Confirm New Password"
                    type="password"
                    id="confirmPassword"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full"
                />
                </div>

                {pwError && <div className="text-sm text-red-600 mt-1">{pwError}</div>}
            </div>
        </div>

        {/* footer tombol: selalu di bawah, rata kanan */}
        <div className="mt-15 flex justify-end gap-3">
        <Button variant="neutral" size="md" onClick={() => setActivePanel("show")} type="button">
            Cancel
        </Button>

        <Button 
            icon={<Lock size={18} strokeWidth={1.5} />}
            variant="secondary" 
            size="md" 
            type="submit"
            disabled={savingPassword}
        >
            {savingPassword ? "Saving..." : "Save Password"}
        </Button>
        </div>
    </form>
);

    return (
        <div>
            {/* judul */}
            <div className="text-2xl font-bold mb-8">
                <h1>My Setting</h1>
            </div>
            <div className="grid grid-cols-12 gap-6">
                <div className="col-span-12 md:col-span-4"></div>
                {/* button switch */}
                <div className="col-span-12 md:col-span-8 flex items-end gap-3 mb-4">
                    <Button
                        icon={<Eye />}
                        variant={activePanel === "show" ? "switch" : "neutral"}
                        size="md"
                        onClick={() => setActivePanel("show")}
                    >
                        Show My Profile
                    </Button>

                    <Button
                        icon={<Edit2 />}
                        variant={activePanel === "edit" ? "switch" : "neutral"}
                        size="md"
                        onClick={() => setActivePanel("edit")}
                    >
                        Edit Profile
                    </Button>

                    <Button
                        icon={<Lock />}
                        variant={activePanel === "password" ? "switch" : "neutral"}
                        size="md"
                        onClick={() => setActivePanel("password")}
                    >
                        Change Password
                    </Button>
                </div>
            </div>

            {/* cards */}
            <div className="grid grid-cols-12 gap-6">
                <div className="col-span-12 md:col-span-4">
                    {renderProfileCard()}
                </div>
                <div className="col-span-12 md:col-span-8">
                    <div>
                        {activePanel === "show" && renderShowCard()}
                        {activePanel === "edit" && renderEditCard()}
                        {activePanel === "password" && renderPasswordCard()}
                    </div>
                </div>
            </div>
        </div>
    );
}
