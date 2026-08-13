import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva } from "class-variance-authority"
import { cn } from "../../lib/utils"

const buttonVariants = cva(
  [
    "inline-flex items-center justify-center whitespace-nowrap rounded-lg text-sm font-semibold",
    "transition-all duration-200 ease-out",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1",
    "disabled:pointer-events-none disabled:opacity-50",
    "active:scale-[0.97]",
    "gap-1.5",
  ].join(" "),
  {
    variants: {
      variant: {
        // MMT-style deep blue primary
        default:
          "bg-primary text-primary-foreground shadow-md shadow-primary/25 hover:bg-primary/90 hover:shadow-lg hover:shadow-primary/30",
        // Warm orange — for key CTAs like "Book Now" / "Submit Claim"
        orange:
          "bg-[hsl(25,100%,56%)] text-white shadow-md shadow-orange-500/25 hover:bg-[hsl(25,100%,50%)] hover:shadow-lg hover:shadow-orange-500/30",
        destructive:
          "bg-destructive text-destructive-foreground shadow-sm shadow-destructive/20 hover:bg-destructive/90",
        outline:
          "border-2 border-primary/30 bg-background text-primary shadow-sm hover:border-primary hover:bg-primary/5 dark:border-primary/40 dark:hover:bg-primary/10",
        secondary:
          "bg-secondary text-secondary-foreground shadow-sm hover:bg-secondary/80",
        ghost:
          "hover:bg-primary/8 hover:text-primary dark:hover:bg-primary/12",
        link:
          "text-primary underline-offset-4 hover:underline p-0 h-auto",
        success:
          "bg-green-600 text-white shadow-sm shadow-green-600/20 hover:bg-green-700",
      },
      size: {
        default: "h-9 px-5 py-2",
        sm:      "h-8 rounded-md px-3 text-xs",
        lg:      "h-11 rounded-lg px-8 text-base",
        xl:      "h-13 rounded-xl px-10 text-base font-bold",
        icon:    "h-9 w-9 rounded-lg",
        "icon-sm": "h-7 w-7 rounded-md",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

const Button = React.forwardRef(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }
export default Button
