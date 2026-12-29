import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap font-heading text-sm font-extrabold transition-all disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-']):not([class*='h-'])]:size-4 shrink-0 [&_svg]:shrink-0 outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive",
  {
    variants: {
      variant: {
        default:
          "border-[2.5px] border-[color:var(--ink)] bg-[color:var(--blue)] text-[color:var(--secondary-foreground)] shadow-[3px_3px_0_var(--ink)] hover:brightness-105",
        destructive:
          "border-[2.5px] border-[color:var(--ink)] bg-[color:var(--red)] text-[color:var(--primary-foreground)] shadow-[3px_3px_0_var(--ink)] hover:brightness-105 focus-visible:ring-destructive/20 dark:focus-visible:ring-destructive/40",
        outline:
          "border-[2.5px] border-[color:var(--ink)] bg-[color:var(--paper)] text-[color:var(--ink)] shadow-[3px_3px_0_var(--ink)] hover:bg-[color:var(--gold-soft)]",
        secondary:
          "border-[2.5px] border-[color:var(--ink)] bg-[color:var(--gold)] text-[color:var(--on-gold)] shadow-[3px_3px_0_var(--ink)] hover:brightness-105",
        ghost:
          "border-[2.5px] border-transparent bg-transparent text-[color:var(--ink)] shadow-none hover:bg-[color:var(--gold-soft)]",
        link: "border-0 bg-transparent text-[color:var(--red-deep)] shadow-none underline-offset-4 hover:underline",
        blue: "border-[2.5px] border-[color:var(--ink)] bg-[color:var(--blue)] text-[color:var(--secondary-foreground)] shadow-[3px_3px_0_var(--ink)] hover:brightness-105",
        red: "border-[2.5px] border-[color:var(--ink)] bg-[color:var(--red)] text-[color:var(--primary-foreground)] shadow-[3px_3px_0_var(--ink)] hover:brightness-105",
      },
      size: {
        default: "h-10 px-4 py-2 has-[>svg]:px-3 rounded-[16px_14px_18px_14px]",
        sm: "h-8 gap-1.5 px-3 has-[>svg]:px-2.5 rounded-[14px_12px_16px_12px] text-xs shadow-[2px_2px_0_var(--ink)]",
        lg: "h-11 px-6 has-[>svg]:px-4 rounded-[16px_14px_18px_14px] text-base",
        icon: "size-10 rounded-full",
        "icon-sm": "size-8 rounded-full",
        "icon-lg": "size-11 rounded-full",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  }) {
  const Comp = asChild ? Slot : "button";

  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
