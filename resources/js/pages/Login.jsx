import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import Input from "../components/Input";
import Button from "../components/Buttons";
import Swal from "sweetalert2";

import { loginApi } from "../services/auth";
import { useAuth } from "../auth";

export default function Login() {
    const navigate = useNavigate();
    const { login } = useAuth();

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    
    function handleForgot(e) {
        e.preventDefault();
        navigate("/forget-password");
    }

    async function handleSubmit(e) {
        e.preventDefault();
        setError("");

        if (!email.trim() || !password.trim()) {
            await Swal.fire({
                icon: "warning",
                title: "Incomplete Fields",
                text: "Please enter both email and password.",
                confirmButtonColor: "#f59e0b",
            });
            return;
        }

        setLoading(true);
        try {
            // Call backend login
            const data = await loginApi(email.trim(), password);
            // loginApi returns res.data -> { message, user }
            const user = data.user;
            if (!user) throw new Error("No user returned");

            login(user); // from AuthProvider
            await Swal.fire({
                icon: "success",
                title: "Login Successful",
                text: `Welcome back, ${user.name || "User"}!`,
                timer: 1500,
                showConfirmButton: false,
            });

            navigate("/dashboard");
        } catch (err) {
            console.error(err);
            setError(err?.response?.data?.message || err.message || "Login failed, try again.");
            await Swal.fire({
                icon: "error",
                title: "Login Failed",
                text: err?.response?.data?.message || err.message || "Login failed, try again.",
                confirmButtonColor: "#dc2626",
            });
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="min-h-screen grid grid-cols-2">
            {/* left */}
            <div className="py-20 px-8 space-y-12">
                <div className="text-center text-[var(--color-text)] space-y-2">
                    <h1 className="text-xl font-bold">LOGIN</h1>
                    <p className="text-sm">Log in to monitor, organize, and control your store's stock.</p>
                </div>

                <div>
                    <form onSubmit={handleSubmit} className="space-y-4">
                        <Input
                            label="Email"
                            id="email"
                            type="email"
                            placeholder="you@example.com"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                        />

                        <Input
                            label="Password"
                            id="password"
                            type="password"
                            placeholder="••••••••"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                        />

                        <div className="flex justify-end text-xs">
                            <button
                                type="button"
                                onClick={handleForgot}
                                className="text-red-600 hover:underline"
                            >
                                Forgot password?
                            </button>
                        </div>

                        {error && <div className="text-sm text-red-600">{error}</div>}

                        <div>
                            <Button
                                type="submit"
                                variant="secondary"
                                size="md"
                                disabled={loading}
                                className="w-full mt-6"
                            >
                                {loading ? "Signing in..." : "Login"}
                            </Button>
                        </div>
                    </form>
                </div>
            </div>

            {/* right */}
            <div className="px-10 pt-15 bg-[#F8E8E9] text-center ">
                <h1 className="font-bold text-3xl mb-3">Welcome To</h1>
                <p className="text-lg mb-6">Stationery Store Inventory Management Application</p>

                <img src="/images/img-login3.png" alt="img login" className="h-72 w-auto mx-auto mb-6" />

                <div className="max-w-md mx-auto space-y-3 max-h-64 overflow-y-auto">
                    <div className="text-sm text-gray-600">Please use your registered email and password to sign in.</div>
                </div>
            </div>
        </div>
    );
}
