import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap font-sans text-[15px] font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-']):not([class*='h-'])]:size-4 shrink-0 [&_svg]:shrink-0 outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--blue)] aria-invalid:border-destructive",
  {
    variants: {
      variant: {
        default:
          "border border-transparent bg-[color:var(--primary)] text-white shadow-none hover:brightness-105",
        destructive:
          "border border-transparent bg-[color:var(--red-deep)] text-white dark:text-[color:var(--bg)] shadow-none hover:brightness-105",
        outline:
          "border border-[color:var(--line-soft)] bg-[color:var(--paper)] text-[color:var(--ink)] shadow-none hover:bg-[color:var(--bg)]",
        secondary:
          "border border-transparent bg-[color:var(--gold)] text-[color:var(--on-gold)] shadow-none hover:brightness-105",
        ghost:
          "border border-transparent bg-transparent text-[color:var(--ink)] shadow-none hover:bg-[color:var(--bg)]",
        link: "border-0 bg-transparent text-[color:var(--blue)] shadow-none underline-offset-4 hover:underline",
        blue: "border border-transparent bg-[color:var(--primary)] text-white shadow-none hover:brightness-105",
        red: "border border-transparent bg-[color:var(--red-deep)] text-white dark:text-[color:var(--bg)] shadow-none hover:brightness-105",
      },
      size: {
        default: "h-10 px-4 py-2 has-[>svg]:px-3 rounded-[10px]",
        sm: "h-8 gap-1.5 px-3 has-[>svg]:px-2.5 rounded-[10px] text-[14px]",
        lg: "h-11 px-6 has-[>svg]:px-4 rounded-[10px] text-[15px]",
        icon: "size-10 rounded-[10px]",
        "icon-sm": "size-8 rounded-[10px]",
        "icon-lg": "size-11 rounded-[10px]",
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
