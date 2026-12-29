import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center justify-center rounded-[10px] border-0 bg-transparent px-0 py-0 text-[13px] font-sans font-semibold text-[color:var(--ink-soft)] w-fit whitespace-nowrap shrink-0 [&>svg]:size-3 gap-1 [&>svg]:pointer-events-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--blue)] overflow-hidden",
  {
    variants: {
      variant: {
        default:
          "bg-transparent text-[color:var(--ink-soft)]",
        secondary:
          "bg-transparent text-[color:var(--ink-soft)]",
        destructive:
          "bg-transparent text-[color:var(--red-deep)]",
        outline:
          "bg-transparent text-[color:var(--ink-soft)]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

function Badge({
  className,
  variant,
  asChild = false,
  ...props
}: React.ComponentProps<"span"> &
  VariantProps<typeof badgeVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : "span";

  return (
    <Comp
      data-slot="badge"
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  );
}

export { Badge, badgeVariants };
