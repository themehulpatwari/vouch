import Image from "next/image";
import type { ComponentProps } from "react";

import { buttonStyles } from "@/components/ui/Button";
import { cn } from "@/lib/cn";

type GoogleButtonProps = Omit<ComponentProps<"button">, "children"> & { pending?: boolean };

/** Full-width "Continue with Google" button. The G mark is Google's own artwork, so it's a file. */
export function GoogleButton({ pending = false, className, type = "button", ...props }: GoogleButtonProps) {
  return (
    <button
      type={type}
      disabled={pending || props.disabled}
      className={buttonStyles({ variant: "outline", size: "lg", className: cn("w-full", className) })}
      {...props}
    >
      <Image src="/brand/google-g.svg" alt="" width={18} height={18} />
      {pending ? "Redirecting to Google…" : "Continue with Google"}
    </button>
  );
}
