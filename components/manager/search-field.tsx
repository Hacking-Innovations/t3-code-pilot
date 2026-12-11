"use client";
/** Search Input with a leading icon and a clear (X) button (M03). */
import { SearchIcon, XIcon } from "lucide-react";
import { useId } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export function SearchField({
  value,
  onChange,
  label,
  placeholder,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  /** Accessible label (visually hidden; the placeholder repeats it). */
  label: string;
  placeholder: string;
  className?: string;
}) {
  const id = useId();
  return (
    <div className={cn("relative w-full md:max-w-xl", className)} role="search">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <SearchIcon aria-hidden className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2" />
      <Input
        id={id}
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        autoComplete="off"
        className="h-14 pr-14 pl-12 text-lg [&::-webkit-search-cancel-button]:appearance-none"
      />
      {value ? (
        <button
          type="button"
          onClick={() => onChange("")}
          className="absolute top-1/2 right-1 flex size-target -translate-y-1/2 items-center justify-center rounded-md hover:bg-muted"
        >
          <XIcon aria-hidden className="size-5" />
          <span className="sr-only">Clear search</span>
        </button>
      ) : null}
    </div>
  );
}

/** Case-insensitive "contains" over a few fields. Empty query matches everything. */
export function matchesQuery(query: string, ...fields: (string | null | undefined)[]): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return fields.some((field) => (field ?? "").toLowerCase().includes(q));
}
