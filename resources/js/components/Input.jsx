import { ChevronDown } from 'lucide-react';

export default function Input({
    label,
    type = "text",
    id,
    placeholder = "",
    value,
    onChange,
    options = [], // kalau type === "select"
    readOnly = false,
    disabled = false,
    className = "",
    ...rest
}) {
    // Pastikan value tidak pernah undefined => pakai fallback ke empty string
    const safeValue = value ?? "";

    // Pastikan onChange ada (fallback noop agar tidak crash)
    const safeOnChange = onChange ?? (() => {});

    // tambahan kelas untuk state disabled supaya tampil abu-abu dan cursor not-allowed
    const disabledClass = disabled ? "bg-gray-50 cursor-not-allowed opacity-90" : "";

    return (
        <div className="flex flex-col gap-2">
            {label && (
                <label htmlFor={id} className="text-sm text-[var(--color-text)]">
                    {label}
                </label>
            )}

            {type === "select" ? (
                <div className="relative">
                    <select
                        id={id}
                        value={safeValue}
                        onChange={safeOnChange}
                        disabled={disabled}
                        className={`appearance-none rounded-md border border-gray-300 px-3 pr-10 py-2 focus:border-[var(--color-secondary)] focus:ring-[var(--color-secondary)] sm:text-sm w-full cursor-pointer ${disabledClass} ${className}`}
                        {...rest}
                    >
                        {/* <option value="">{placeholder || "-- Select --"}</option> */}
                        {options.map((opt, index) =>
                        typeof opt === "string" ? (
                            <option key={index} value={opt}>
                            {opt}
                            </option>
                        ) : (
                            <option key={index} value={opt.value}>
                            {opt.label}
                            </option>
                        )
                        )}
                    </select>
                    {/* custom chevron */}
                    <ChevronDown
                        className={`absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 ${disabled ? "text-gray-300" : "text-gray-500"} pointer-events-none`}
                        aria-hidden="true"
                    />

                </div>
            ) : (
                <input
                    type={type}
                    id={id}
                    value={safeValue}
                    onChange={safeOnChange}
                    placeholder={placeholder}
                    readOnly={readOnly}
                    disabled={disabled}
                    className={`rounded-md border border-gray-300 px-3 py-2 focus:border-[var(--color-secondary)] focus:ring-[var(--color-secondary)] sm:text-sm ${disabledClass} ${className}`}
                    {...rest}
                />
            )}
        </div>
    );
}
