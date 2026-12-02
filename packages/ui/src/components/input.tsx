import type { ComponentProps } from "react";
import { cn } from "#registry/legion/lib/utils";

function Input({ className, type, ...props }: ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "h-8 w-full min-w-0 rounded-md border border-input bg-field px-2.5 py-1 text-sm pointer-coarse:text-base",
        "selection:bg-primary selection:text-primary-foreground placeholder:text-muted-foreground",
        "file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
        "disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-disabled",
        "aria-invalid:border-danger",
        className
      )}
      {...props}
    />
  );
}

export { Input };
