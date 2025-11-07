import React, { useState, useImperativeHandle, forwardRef, useRef } from "react";
import Input from "../../../components/Input";
import Button from "../../../components/Buttons";
import { Save, Upload, Trash2 } from 'lucide-react';
import Swal from "sweetalert2";

/**
 * AddUserModalContent
 * - forwardRef exposes .submit() so parent can trigger submit from footer button
 * props:
 * - onSave(formValues)
 * - onClose()
 */
const AddUserModalContent = forwardRef(function AddUserModalContent({ onSave, onClose }, ref) {
    const [form, setForm] = useState({
        name: "",
        email: "",
        phone: "",
        role: "staff",
        status: "active", // "active" or "inactive"
        password: "",
        passwordConfirmation: "",
    });

    // photo states (file + preview base64)
    const [photoFile, setPhotoFile] = useState(null);
    const [photoPreview, setPhotoPreview] = useState(""); // data URL
    const fileInputRef = useRef();

    // expose submit method
    useImperativeHandle(
        ref,
        () => ({
            submit: handleSubmit,
        }),
        [form, photoPreview, photoFile]
    );

    function handleChange(e) {
        if (!e) return;
        if (e.target) {
            const { name, value, type, checked } = e.target;
            setForm((s) => ({ ...s, [name]: type === "checkbox" ? checked : value }));
        }
    }

    function handlePhotoChange(e) {
        const f = e.target.files && e.target.files[0];
        if (!f) {
            // no file chosen / user canceled
            return;
        }

        // basic file type/size check (optional)
        const maxMB = 5;
        if (f.size > maxMB * 1024 * 1024) {
            alert(`File is too large. Max ${maxMB} MB allowed.`);
            e.target.value = ""; // reset input
            return;
        }

        // read as data URL for preview and payload
        const reader = new FileReader();
        reader.onload = function (ev) {
            const dataUrl = ev.target.result;
            setPhotoPreview(dataUrl);
            setPhotoFile(f);
        };
        reader.readAsDataURL(f);
    }

    function handlePhotoDelete() {
        setPhotoFile(null);
        setPhotoPreview("");
        if (fileInputRef.current) fileInputRef.current.value = "";
    }

    function validate() {
        if (!form.name.trim()) return "Name is required.";
        if (!form.email.trim()) return "Email is required.";
        // minimal email regex
        const emailOk = /\S+@\S+\.\S+/.test(form.email);
        if (!emailOk) return "Email is not valid.";
        // phone optional but if present, minimal digits
        if (form.phone && !/^[0-9+\-\s()]{6,}$/.test(form.phone))
            return "Phone number looks invalid.";
        if (!form.password) return "Password is required.";
        if (form.password.length < 6) return "Password must be at least 6 characters.";
        if (form.password !== form.passwordConfirmation)
            return "Password and confirmation do not match.";
        return null;
    }

    async function handleSubmit() {
        const err = validate();
        if (err) {
                await Swal.fire({
                icon: "error",
                title: "Validation Error",
                text: err,
                confirmButtonColor: "#dc2626", // merah Tailwind
                confirmButtonText: "OK",
            });
            return false;
        }

        // prepare payload: include boolean active for compatibility
        const payload = {
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        role: form.role,
        status: form.status,
        active: form.status === "active",
        password: form.password,
        // kirim file nyata jika user memilih file (frontend)
        photoFile: photoFile || null,
        // tetap sertakan preview (opsional)
        photo: photoPreview || null,
        };

        // call parent onSave
        onSave?.(payload);
        return true;
    }

    return (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Left column: photo area */}
            <div className="md:col-span-1 flex flex-col items-center gap-3 p-3 rounded">
                <div className="w-40 h-40 rounded overflow-hidden bg-gray-100 flex items-center justify-center">
                    {photoPreview ? (
                        <img src={photoPreview} alt="preview" className="w-full h-full object-cover" />
                    ) : (
                        <div className="text-sm text-gray-500 text-center px-2">
                        No photo<br />(recommended 1:1)
                        </div>
                    )}
                </div>

                <div className="w-full flex flex-col gap-2">
                    {/* File input (hidden default styled) */}
                    <input
                        ref={fileInputRef}
                        id="photo"
                        name="photo"
                        type="file"
                        accept="image/*"
                        onChange={handlePhotoChange}
                        className="hidden"
                    />

                    <label htmlFor="photo" className="w-full">
                        <Button
                            variant="secondary"
                            size="md"
                            icon={<Upload/>}
                            onClick={() => fileInputRef.current && fileInputRef.current.click()}
                            className="w-full"
                        >
                            Upload Photo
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

                    <div className="text-xs text-gray-500 text-center">
                        Max 5 MB. JPG/PNG. Preview shown above.
                    </div>
                </div>
            </div>

            {/* Right column: form inputs */}
            <div className="md:col-span-2">
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        handleSubmit();
                    }}
                >
                    <div className="grid grid-cols-1 gap-3">
                        <div>
                            <Input
                                label="Name"
                                name="name"
                                id="name"
                                value={form.name}
                                onChange={handleChange}
                                placeholder="Full name"
                                required
                            />
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <Input
                                    label="Email"
                                    name="email"
                                    id="email"
                                    type="email"
                                    placeholder="you@example.com"
                                    value={form.email}
                                    onChange={handleChange}
                                    required
                                />
                            </div>
                            <div>
                                <Input
                                    label="Phone"
                                    name="phone"
                                    id="phone"
                                    type="tel"
                                    placeholder="+62 812-3456-7890"
                                    value={form.phone}
                                    onChange={handleChange}
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <Input
                                    label="Role"
                                    name="role"
                                    id="role"
                                    type="select"
                                    value={form.role}
                                    onChange={handleChange}
                                    options={[
                                        { value: "staff", label: "Staff" },
                                        { value: "manager", label: "Manager" },
                                        { value: "admin", label: "Admin" },
                                    ]}
                                />
                            </div>
                            <div>
                                <Input
                                    label="Status"
                                    name="status"
                                    id="status"
                                    type="select"
                                    value={form.status}
                                    onChange={handleChange}
                                    options={[
                                        { value: "active", label: "Active" },
                                        { value: "inactive", label: "Inactive" },
                                    ]}
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <Input
                                label="Password"
                                name="password"
                                id="password"
                                type="password"
                                placeholder="••••••••"
                                value={form.password}
                                onChange={handleChange}
                            />
                            <Input
                                label="Confirm Password"
                                name="passwordConfirmation"
                                id="passwordConfirmation"
                                type="password"
                                placeholder="••••••••"
                                value={form.passwordConfirmation}
                                onChange={handleChange}
                            />
                        </div>

                        {/* hidden submit for keyboard enter */}
                        <div className="hidden">
                            <Button 
                                type="submit"
                                icon={<Save/>}
                                size="md"
                            >
                                Save
                            </Button>
                        </div>
                    </div>
                </form>
            </div>
        </div>
    );
});

export default AddUserModalContent;
