import { ChevronDown } from "lucide-react";
import { type ComponentProps, type ReactNode, useId } from "react";

import { cn } from "@/lib/cn";

/** Glass field look shared by Input, Select, and Textarea */
const fieldStyles = cn(
  "glass-strong w-full rounded-control px-3.5 text-sm text-fg shadow-glass placeholder:text-subtle",
  "transition-[box-shadow] duration-300 ease-smooth focus:shadow-glass-hover focus:ring-2 focus:ring-accent/25 focus:outline-none",
  "disabled:opacity-50 aria-invalid:ring-2 aria-invalid:ring-danger/40",
);

type FieldProps = {
  label: string;
  /** Small text under the field */
  hint?: ReactNode;
};

function Field({ id, label, hint, children }: FieldProps & { id: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[13px] font-medium text-fg-secondary">
        {label}
      </label>
      {children}
      {hint && <p className="mt-1.5 text-xs text-muted">{hint}</p>}
    </div>
  );
}

type InputProps = ComponentProps<"input"> &
  FieldProps & {
    /** Control inside the right edge, e.g. a show-password button */
    trailing?: ReactNode;
  };

export function Input({ label, hint, trailing, className, id, ...props }: InputProps) {
  const fallbackId = useId();
  const inputId = id ?? fallbackId;
  return (
    <Field id={inputId} label={label} hint={hint}>
      {/* The glass input is its own layer, so anything over it needs z-10 */}
      <div className="relative">
        <input id={inputId} className={cn(fieldStyles, "h-11", trailing && "pr-11", className)} {...props} />
        {trailing && <div className="absolute inset-y-0 right-1.5 z-10 flex items-center">{trailing}</div>}
      </div>
    </Field>
  );
}

export function Select({ label, hint, className, id, children, ...props }: ComponentProps<"select"> & FieldProps) {
  const fallbackId = useId();
  const selectId = id ?? fallbackId;
  return (
    <Field id={selectId} label={label} hint={hint}>
      <div className="relative">
        <select id={selectId} className={cn(fieldStyles, "h-11 cursor-pointer appearance-none pr-10", className)} {...props}>
          {children}
        </select>
        <ChevronDown
          aria-hidden
          size={16}
          strokeWidth={1.75}
          className="pointer-events-none absolute top-1/2 right-3.5 z-10 -translate-y-1/2 text-muted"
        />
      </div>
    </Field>
  );
}

export function Textarea({ label, hint, className, id, ...props }: ComponentProps<"textarea"> & FieldProps) {
  const fallbackId = useId();
  const textareaId = id ?? fallbackId;
  return (
    <Field id={textareaId} label={label} hint={hint}>
      <textarea id={textareaId} className={cn(fieldStyles, "min-h-28 resize-y py-2.5", className)} {...props} />
    </Field>
  );
}
