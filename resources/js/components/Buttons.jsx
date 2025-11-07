import React from "react";
import clsx from "clsx";

/**
 * Button component
 *
 * Props:
 * - children: node (button text)
 * - icon: React node (icon component) shown on the left when iconOnly=false
 * - iconOnly: boolean (true -> render only icon, no text; ariaLabel required)
 * - ariaLabel: string (required when iconOnly)
 * - variant: 'primary' | 'secondary' | 'neutral' | 'info' | 'warning' | 'danger'
 * - size: 'sm' | 'md' | 'lg'
 * - disabled: boolean
 * - type: 'button' | 'submit' | 'reset'
 * - className: extra classes
 * - onClick: function
 */
export default function Button({
    children,
    icon = null,
    iconOnly = false,
    ariaLabel = "",
    variant = "primary",
    size = "md",
    disabled = false,
    type = "button",
    className = "",
    onClick,
    ...rest
}) {
    // require ariaLabel for iconOnly buttons for accessibility
    if (iconOnly && !ariaLabel) {
        console.warn(
        "Button: 'ariaLabel' should be provided when using iconOnly for accessibility."
        );
    }

    const base =
        "inline-flex items-center justify-center rounded-lg transition focus:outline-none focus:ring-2 focus:ring-offset-1 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer";

    const variants = {
        primary: "bg-[var(--color-primary)] text-white hover:bg-[var(--color-primary-hover)] focus:ring-[var(--color-primary-hover)]/9",
        secondary:"bg-[var(--color-secondary)] text-white hover:bg-[var(--color-secondary-hover)] focus:ring-[var(--color-secondary-hover)]/9",
        switch:"bg-[#BEAEDB] text-white hover:bg-[#A093B9] focus:ring-[#A093B9]/9",
        neutral: "bg-gray-100 text-gray-800 hover:bg-gray-200 focus:ring-gray-300",
        info: "bg-[var(--color-info)] text-white hover:bg-[var(--color-info-hover)] focus:ring-sky-400",
        warning: "bg-[var(--color-warning)] text-white hover:bg-[var(--color-warning-hover)] focus:ring-amber-400",
        danger: "bg-[var(--color-danger)] text-white hover:bg-[var(--color-danger-hover)] focus:ring-red-500",
    };

    const sizes = {
        sm: {
            btn: "px-2 py-1 text-sm",
            icon: "w-4 h-4",
            gap: "gap-1",
        },
        md: {
            btn: "px-3 py-2 text-sm",
            icon: "w-5 h-5",
            gap: "gap-2",
        },
        lg: {
            btn: "px-4 py-2 text-base",
            icon: "w-6 h-6",
            gap: "gap-2",
        },
    };

    const chosenVariant = variants[variant] ?? variants.primary;
    const chosenSize = sizes[size] ?? sizes.md;

    // classes for icon + text, or icon-only
    const contentClasses = clsx(!iconOnly && "flex items-center", !iconOnly && chosenSize.gap);

    // icon wrapper classes (we'll ensure svg receives size classes)
    const iconWrapperClasses = clsx("flex items-center justify-center", chosenSize.icon, "flex-shrink-0");

    // helper to render icon properly:
    const renderIcon = () => {
        if (!icon) return null;

        // desired class for the SVG (size + color)
        const svgClass = clsx(chosenSize.icon, "text-current");

        // if icon is a valid React element (e.g. lucide icon), clone it and add className
        if (React.isValidElement(icon)) {
        // preserve any existing className on the icon
        const existing = icon.props?.className;
        return React.cloneElement(icon, { className: clsx(existing, svgClass) });
        }

        // otherwise wrap generic node into a span with sizing
        return <span className={svgClass}>{icon}</span>;
    };

    return (
        <button
        type={type}
        aria-label={iconOnly ? ariaLabel : undefined}
        disabled={disabled}
        onClick={onClick}
        className={clsx(
            base,
            chosenVariant,
            !iconOnly && chosenSize.btn,
            // if iconOnly make it square
            iconOnly ? "p-2" : "",
            className
        )}
        {...rest}
        >
        {/* Icon-only */}
        {iconOnly ? (
            // keep wrapper to center icon properly
            <span className={iconWrapperClasses}>{renderIcon()}</span>
        ) : (
            <span className={contentClasses}>
            {icon ? <span className={clsx(iconWrapperClasses, "mr-1")}>{renderIcon()}</span> : null}
            <span>{children}</span>
            </span>
        )}
        </button>
    );
}
