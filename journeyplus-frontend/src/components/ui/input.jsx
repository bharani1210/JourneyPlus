import * as React from "react"
import { cn } from "../../lib/utils"

const Input = React.forwardRef(({ className, type, ...props }, ref) => {
  return (
    <input
      type={type}
      className={cn(
        // Base
        "flex h-9 w-full rounded-lg border bg-background px-3 py-1 text-sm",
        // Border & colors
        "border-border/80 text-foreground placeholder:text-muted-foreground/60",
        // Transition
        "transition-all duration-150 ease-out",
        // Focus
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25 focus-visible:border-primary",
        // File input
        "file:border-0 file:bg-transparent file:text-sm file:font-medium",
        // Disabled
        "disabled:cursor-not-allowed disabled:opacity-50 disabled:bg-muted",
        // Dark mode
        "dark:bg-card dark:border-border dark:placeholder:text-muted-foreground/50",
        className
      )}
      ref={ref}
      {...props}
    />
  )
})
Input.displayName = "Input"

export { Input }
export default Input
