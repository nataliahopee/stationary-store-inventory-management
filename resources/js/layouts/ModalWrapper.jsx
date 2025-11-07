import React, { useEffect, useRef, useState } from "react";

export default function ModalWrapper({
    isOpen = false,
    onClose = () => {},
    title = "",
    children,
    footer = null,         // <-- React node for footer (buttons)
    size = "md",           // sm | md | lg
    ariaLabel = "Modal dialog",
    position = "center",
}) {
    const dialogRef = useRef(null);
    const [entered, setEntered] = useState(false);
    const scrollLockRef = useRef(null);

    useEffect(() => {
    if (!isOpen) return;

    // animate in
    requestAnimationFrame(() => setEntered(true));

    // focus
    setTimeout(() => dialogRef.current?.focus?.(), 0);

    // escape to close
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);

    // LOCK SCROLL: save current scrollY and body styles, then fix body
    if (typeof window !== "undefined" && typeof document !== "undefined") {
        const scrollY = window.scrollY || window.pageYOffset || 0;
        const body = document.body;
        const prevStyle = {
            position: body.style.position || "",
            top: body.style.top || "",
            left: body.style.left || "",
            right: body.style.right || "",
            width: body.style.width || "",
            overflow: body.style.overflow || "",
        };

        scrollLockRef.current = { scrollY, prevStyle };

        // apply lock
        body.style.position = "fixed";
        body.style.top = `-${scrollY}px`;
        body.style.left = "0";
        body.style.right = "0";
        body.style.width = "100%";
        body.style.overflow = "hidden";
    }

    return () => {
        // cleanup key listener
        document.removeEventListener("keydown", onKey);

        // UNLOCK SCROLL: restore previous body styles and scroll position
        if (scrollLockRef.current && typeof window !== "undefined" && typeof document !== "undefined") {
            const { scrollY, prevStyle } = scrollLockRef.current;
            const body = document.body;

            // restore styles
            body.style.position = prevStyle.position;
            body.style.top = prevStyle.top;
            body.style.left = prevStyle.left;
            body.style.right = prevStyle.right;
            body.style.width = prevStyle.width;
            body.style.overflow = prevStyle.overflow;

            // restore scroll (use requestAnimationFrame to ensure styles applied)
            requestAnimationFrame(() => window.scrollTo(0, scrollY));
            scrollLockRef.current = null;
        }

        // reset animation flag
        setEntered(false);
        };
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    const sizeClass = 
        size === "sm" 
        ? "max-w-md" : 
        size === "lg" ? 
        "max-w-4xl" : 
        "max-w-3xl";

    const positionClass = (() => {
        switch (position) {
        case "top":
            return "items-start pt-20"; // agak ke bawah dari top
        case "top-start":
            return "items-start justify-start pt-20 pl-6";
        case "top-end":
            return "items-start justify-end pt-20 pr-6";
        case "top-center":
            return "items-start justify-center pt-15";
        case "center":
        default:
            return "items-center justify-center";
        }
    })();

    return (
        <div
            className={`fixed inset-0 z-50 flex ${positionClass} overflow-auto bg-black/40 transition-opacity duration-300 ease-out ${entered ? "opacity-100" : "opacity-0"}`}
            role="dialog"
            aria-modal="true"
            aria-label={ariaLabel}
            onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
        >
            <div
                ref={dialogRef}
                tabIndex={-1}
                className={`bg-white rounded-lg shadow-lg w-full mx-4 ${sizeClass} max-h-[90vh] transform transition-all duration-300 ease-out ${entered ? "opacity-100 translate-y-0 scale-100" : "opacity-0 translate-y-4 scale-95"}`}
                style={{ display: "flex", flexDirection: "column" }}
            >
                {/* Header (fixed) */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-gray-300 flex-none">
                    <h3 className="text-lg font-semibold">{title}</h3>
                    <button
                        type="button"
                        aria-label="Close"
                        onClick={onClose}
                        className="text-gray-500 hover:text-gray-700 p-1 rounded-lg cursor-pointer"
                    >
                        ✕
                    </button>
                </div>

                {/* Body (scrollable) */}
                <div className="px-6 py-4 overflow-auto flex-1">
                    {children}
                </div>

                {/* Footer (fixed) */}
                {footer && (
                    <div className="px-6 py-3 border-t border-gray-300 flex-none bg-white rounded-b-lg">
                        {footer}
                    </div>
                )}
            </div>
        </div>
    );
}
