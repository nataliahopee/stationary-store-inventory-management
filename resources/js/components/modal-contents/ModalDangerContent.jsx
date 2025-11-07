import { AlertTriangle } from "lucide-react";

/**
 * ModalDangerContent
 *
 * Props:
 * - message: string (short message / description)
 * - children: React node (optional) — if provided, will render instead of message
 * - details: string (optional) — rendered as smaller text under message
 *
 * This component does NOT render footer buttons — leave that to the caller/ModalWrapper.
 */
export default function ModalDangerContent({ message = "", children = null, details = null }) {
    return (
        <div className="flex gap-6 items-start">
            {/* icon */}
            <div className="flex-shrink-0">
                <div className="w-12 h-12 rounded-full bg-red-50 border border-red-100 flex items-center justify-center">
                    <AlertTriangle className="w-6 h-6 text-red-600" />
                </div>
            </div>

            {/* body */}
            <div className="flex-1 min-w-0">
                {children ? (
                    <div className="text-sm text-[var(--color-text)]">{children}</div>
                ) : (
                    <div className="text-md text-[var(--color-text)]">{message}</div>
                )}

                {details ? (
                    <div className="mt-3 text-xs text-gray-500">
                        {details}
                    </div>
                ) : null}
            </div>
        </div>
    );
}
