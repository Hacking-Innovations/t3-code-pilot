"use client";
/** Search box for crew Find (frames 05, 06): search icon, input, clear button. */
import { SearchIcon, XIcon } from "lucide-react";
import { forwardRef } from "react";
import { cn } from "@/lib/utils";

export interface ToolSearchProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
}

export const ToolSearch = forwardRef<HTMLInputElement, ToolSearchProps>(function ToolSearch(
  { value, onChange, placeholder = "Search tool name or code", className, disabled },
  ref,
) {
  return (
    <div
      data-slot="tool-search"
      className={cn(
        "flex h-14 w-full items-center gap-3 rounded-md border-2 border-input bg-background px-4 has-[input:focus-visible]:border-ring",
        className,
      )}
    >
      <SearchIcon aria-hidden className="size-6 shrink-0" />
      <input
        ref={ref}
        type="search"
        inputMode="search"
        autoComplete="off"
        enterKeyHint="search"
        aria-label="Search tool name or code"
        placeholder={placeholder}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className="h-full min-w-0 flex-1 bg-transparent text-lg outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
      />
      {value ? (
        <button
          type="button"
          onClick={() => onChange("")}
          className="-mr-2 flex size-target shrink-0 items-center justify-center rounded-md hover:bg-muted"
        >
          <XIcon aria-hidden className="size-6" />
          <span className="sr-only">Clear search</span>
        </button>
      ) : null}
    </div>
  );
});
