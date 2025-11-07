import React, { useState, useImperativeHandle, forwardRef, useRef, useEffect } from "react";
import Swal from "sweetalert2";
import Input from "../../../components/Input";
import Button from "../../../components/Buttons";
import { Trash2, SquarePen } from 'lucide-react';

/**
 * EditInfoUserModalContent
 * props:
 * - initialData (object) -> the user to edit
 * - onSave(updatedUser)
 * - onClose()
 *
 * exposes .submit() via ref
 */

function avatarPublicUrl(avatarPath) {
    if (!avatarPath) return null;
    if (/^https?:\/\//i.test(avatarPath)) return avatarPath;
    if (avatarPath.startsWith("/storage/")) return window.location.origin + avatarPath;
    if (avatarPath.startsWith("storage/")) return window.location.origin + "/" + avatarPath;
    return window.location.origin + "/storage/" + avatarPath.replace(/^\/+/, "");
}

const EditInfoUserModalContent = forwardRef(function EditInfoUserModalContent({ initialData = {}, onSave, onClose }, ref) {
    const [form, setForm] = useState({
        id: null,
        name: "",
        email: "",
        phone: "",
        role: "staff",
        status: "active",
        password: "",
        passwordConfirmation: "",
    });

    // photo states
    const [photoFile, setPhotoFile] = useState(null);
    const [photoPreview, setPhotoPreview] = useState("");
    const [avatarDeleted, setAvatarDeleted] = useState(false);
    const fileInputRef = useRef();

    // populate form when initialData changes
    useEffect(() => {
        setForm((s) => ({
            ...s,
            id: initialData.id ?? null,
            name: initialData.name ?? "",
            email: initialData.email ?? "",
            phone: initialData.phone ?? "",
            role: initialData.role ?? "staff",
            status: typeof initialData.status === "string" ? initialData.status : (initialData.active ? "active" : "inactive"),
            password: "",
            passwordConfirmation: "",
        }));
        // build preview URL from stored avatar path
        const initialAvatar = initialData.avatar ?? initialData.photo ?? "";
        setPhotoPreview(avatarPublicUrl(initialAvatar) || "");
        // reset file & delete flag
        setPhotoFile(null);
        setAvatarDeleted(false);
        if (fileInputRef.current) fileInputRef.current.value = "";
    }, [initialData]);

    useImperativeHandle(ref, () => ({ 
        submit: handleSubmit 
    }), [form, photoPreview, photoFile, avatarDeleted]);

    function handleChange(e) {
        if (!e) return;
        if (e.target) {
            const { name, value, type, checked } = e.target;
            setForm((s) => ({ ...s, [name]: type === "checkbox" ? checked : value }));
        }
    }

    function handlePhotoChange(e) {
        const f = e.target.files && e.target.files[0];
        if (!f) return;
        const maxMB = 5;
        if (f.size > maxMB * 1024 * 1024) {
            Swal.fire({
                icon: "error",
                title: "File too large",
                text: `Max ${maxMB} MB allowed.`,
                confirmButtonColor: "#dc2626",
            });
            e.target.value = "";
            return;
        }
        // immediate preview (data URL)
        const reader = new FileReader();
        reader.onload = function (ev) {
            setPhotoPreview(ev.target.result);
            setPhotoFile(f);
            setAvatarDeleted(false); // user replaced, so not deleted
        };
        reader.readAsDataURL(f);
    }

    function handlePhotoDelete() {
        setPhotoFile(null);
        setPhotoPreview("");
        setAvatarDeleted(true);
        if (fileInputRef.current) fileInputRef.current.value = "";
    }

    async function validate() {
        if (!form.name.trim()) { await Swal.fire({ icon: "error", title: "Validation Error", text: "Name is required.", confirmButtonColor: "#dc2626" }); return false; }
        if (!form.email.trim()) { await Swal.fire({ icon: "error", title: "Validation Error", text: "Email is required.", confirmButtonColor: "#dc2626" }); return false; }
        if (!/\S+@\S+\.\S+/.test(form.email)) { await Swal.fire({ icon: "error", title: "Validation Error", text: "Email is not valid.", confirmButtonColor: "#dc2626" }); return false; }
        if (form.phone && !/^[0-9+\-\s()]{6,}$/.test(form.phone)) { await Swal.fire({ icon: "error", title: "Validation Error", text: "Phone number looks invalid.", confirmButtonColor: "#dc2626" }); return false; }
        if (form.password) {
            if (form.password.length < 6) { await Swal.fire({ icon: "error", title: "Validation Error", text: "Password must be at least 6 characters.", confirmButtonColor: "#dc2626" }); return false; }
            if (form.password !== form.passwordConfirmation) { await Swal.fire({ icon: "error", title: "Validation Error", text: "Password and confirmation do not match.", confirmButtonColor: "#dc2626" }); return false; }
        }
        return true;
    }

    async function handleSubmit() {
        const ok = await validate();
        if (!ok) return false;

        // If user changed photo (photoFile) or marked deletion, send FormData.
        if (photoFile || avatarDeleted) {
            const fd = new FormData();
            fd.append('id', form.id);
            fd.append('name', form.name.trim());
            fd.append('email', form.email.trim());
            fd.append('phone', form.phone?.trim() || '');
            fd.append('role', form.role);
            fd.append('status', form.status);
            fd.append('active', form.status === 'active' ? 1 : 0);
            if (form.password) fd.append('password', form.password);
            if (photoFile) {
                fd.append('avatar', photoFile); // server expects 'avatar'
            }
            if (avatarDeleted) {
                fd.append('avatar_deleted', 1);
            }
            // method override because some clients have trouble with PUT+FormData
            fd.append('_method', 'PUT');

            onSave?.(fd); // parent must handle FormData payload
            return true;
        }

        // Otherwise send plain JSON object
        const payload = {
            id: form.id,
            name: form.name.trim(),
            email: form.email.trim(),
            phone: form.phone?.trim() || '',
            role: form.role,
            status: form.status,
            active: form.status === 'active',
            ...(form.password ? { password: form.password } : {}),
        };

        onSave?.(payload);
        return true;
    }

    return (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* left: photo */}
            <div className="md:col-span-1 flex flex-col items-center gap-3 p-3 rounded">
                <div className="w-40 h-40 rounded overflow-hidden bg-gray-100 flex items-center justify-center">
                    {photoPreview ? (
                        <img src={photoPreview} alt="preview" className="w-full h-full object-cover" />
                    ) : (
                        <div className="text-sm text-gray-500 text-center px-2">No photo<br />(recommended 1:1)</div>
                    )}
                </div>

                <div className="w-full flex flex-col gap-2">
                    <input ref={fileInputRef} id="photo" name="photo" type="file" accept="image/*" onChange={handlePhotoChange} className="hidden" />
                    <label htmlFor="photo" className="w-full">
                        <Button
                            variant="warning"
                            size="md"
                            icon={<SquarePen/>}
                            onClick={() => fileInputRef.current && fileInputRef.current.click()}
                            className="w-full"
                        >
                            Change Picture
                        </Button>
                    </label>
                    <Button
                        variant="danger"
                        size="md"
                        icon={<Trash2/>}
                        onClick={handlePhotoDelete}
                        className="w-full"
                    >
                        Delete Photo
                    </Button>
                    <div className="text-xs text-gray-500 text-center">Max 5 MB. JPG/PNG. Preview shown above.</div>
                </div>
            </div>

            {/* right: form */}
            <div className="md:col-span-2">
                <form onSubmit={(e) => { e.preventDefault(); handleSubmit(); }}>
                    <div className="grid grid-cols-1 gap-3">
                        <div>
                            <Input label="Name" name="name" id="name" value={form.name} onChange={handleChange} placeholder="Full name" />
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <Input label="Email" name="email" id="email" type="email" value={form.email} onChange={handleChange} placeholder="you@example.com" />
                        </div>
                        <div>
                            <Input label="Phone" name="phone" id="phone" type="tel" value={form.phone} onChange={handleChange} placeholder="+62 812-..." />
                        </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <Input label="Role" name="role" id="role" type="select" value={form.role} onChange={handleChange} options={[
                                { value: "staff", label: "Staff" },
                                { value: "manager", label: "Manager" },
                                { value: "admin", label: "Admin" },
                            ]} />
                        </div>
                        <div>
                            <Input label="Status" name="status" id="status" type="select" value={form.status} onChange={handleChange} options={[
                                { value: "active", label: "Active" },
                                { value: "inactive", label: "Inactive" },
                            ]} />
                        </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <Input label="Password" name="password" id="password" type="password" value={form.password} onChange={handleChange} placeholder="••••••••" />
                            <Input label="Confirm Password" name="passwordConfirmation" id="passwordConfirmation" type="password" value={form.passwordConfirmation} onChange={handleChange} placeholder="••••••••" />
                        </div>
                        <div className="text-xs text-red-500">
                            <p>leave blank to keep current</p>
                        </div>
                    </div>
                </form>
            </div>
        </div>
    );
});

export default EditInfoUserModalContent;
