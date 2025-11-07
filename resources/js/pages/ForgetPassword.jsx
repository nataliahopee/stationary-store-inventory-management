import React, { useState } from "react";
import Button from "../components/Buttons";
import Input from "../components/Input";
import { Link } from 'react-router-dom';

export default function ForgetPassword() {
    const [email, setEmail] = useState("");

    const handleSubmit = (e) => {
        e.preventDefault();
        alert(`Reset link sent to: ${email} (demo only)`);
        // nanti di sini bisa kamu ubah pakai SweetAlert2 juga
    };

    return (
    <div className="relative min-h-screen bg-[var(--color-neutral)] overflow-hidden">

        {/* 🩷 Container pink di belakang */}
        <div className="absolute bottom-0 left-0 w-full h-[30vh] bg-[var(--color-primary)] z-0"></div>

        {/* 💡 Konten utama */}
        <div className="relative z-10 grid grid-cols-1 md:grid-cols-[2fr_3fr] min-h-screen">
            {/* Kiri: Card Form */}
            <div className="flex items-center justify-center">
                <div className="space-y-6">
                    <div>
                        <h1 className="text-xl font-semibold text-gray-800 text-center">
                            Forgot Password
                        </h1>
                        <p className="text-sm text-gray-500 text-center">
                            Enter your email to receive a password reset link
                        </p>
                    </div>
                    <div className="bg-white shadow-md rounded-xl p-8 w-full min-w-sm space-y-5">
                        <form onSubmit={handleSubmit} className="space-y-6">
                            <div>
                                <Input
                                    label="Email"
                                    type="email"
                                    placeholder="you@example.com"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    required
                                />
                            </div>
                            
                            <div className="text-center space-y-3">
                            <Button
                                variant="primary"
                                size="md"
                                className="w-full"
                            >
                                Send Reset Link
                            </Button>
                                <Link to="/" className="text-[var(--color-primary)] text-xs hover:underline">Back To Login</Link>
                            </div>
                        </form>
                    </div>
                </div>
            </div>

            {/* Kanan: Gambar */}
            <div className="flex items-center justify-center p-6">
                <img
                    src="/images/fw-img.png"
                    alt="forget password img"
                    className="w-[80%] h-auto"
                />
            </div>
        </div>
    </div>

    );
}
