import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { CryptidStrobeSpinner } from "@/components/opensourceui/cryptid-loader"

const buttonVariants = cva(
  "group/button inline-flex shrink-0 cursor-pointer items-center justify-center rounded-xl border border-transparent bg-clip-padding text-sm font-semibold whitespace-nowrap transition-[transform,background-color,color,border-color,box-shadow,opacity] duration-150 ease-[var(--ease-out)] outline-none select-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/35 hover-fine:hover:-translate-y-[1px] active:translate-y-[0.5px] active:scale-[0.975] motion-reduce:transition-none motion-reduce:hover:translate-y-0 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/25 dark:aria-invalid:border-destructive/60 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "border-[#D94600]/60 bg-primary text-primary-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.28),inset_0_-1.5px_0_rgba(10,10,10,0.22),0_4px_12px_-3px_rgba(255,84,0,0.32)] hover-fine:hover:bg-[#E64B00] hover-fine:hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.34),inset_0_-1.5px_0_rgba(10,10,10,0.24),0_8px_18px_-4px_rgba(255,84,0,0.38)] active:shadow-[inset_0_1px_2px_rgba(10,10,10,0.24)]",
        outline:
          "border-border bg-card text-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.75),inset_0_-1.5px_0_rgba(13,13,13,0.07),0_2px_6px_-2px_rgba(13,13,13,0.08)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08),inset_0_-1.5px_0_rgba(0,0,0,0.45),0_4px_10px_-2px_rgba(0,0,0,0.38)] hover-fine:hover:bg-secondary hover-fine:hover:border-foreground/22 hover-fine:hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.85),inset_0_-1.5px_0_rgba(13,13,13,0.09),0_6px_14px_-4px_rgba(13,13,13,0.12)] dark:hover-fine:hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.12),inset_0_-1.5px_0_rgba(0,0,0,0.5),0_8px_16px_-4px_rgba(0,0,0,0.5)] active:shadow-[inset_0_1px_2px_rgba(13,13,13,0.10)] aria-expanded:bg-secondary aria-expanded:text-foreground",
        secondary:
          "bg-secondary text-secondary-foreground border-border/70 shadow-[inset_0_1px_0_rgba(255,255,255,0.5),0_1px_3px_rgba(13,13,13,0.05)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_2px_6px_rgba(0,0,0,0.3)] hover-fine:hover:bg-alabaster aria-expanded:bg-secondary aria-expanded:text-secondary-foreground",
        ghost:
          "text-foreground hover-fine:hover:translate-y-0 hover-fine:hover:bg-secondary hover-fine:hover:text-foreground aria-expanded:bg-secondary aria-expanded:text-foreground",
        destructive:
          "border-destructive/30 bg-destructive/10 text-destructive shadow-[inset_0_1px_0_rgba(255,255,255,0.22)] hover-fine:hover:bg-destructive/18 focus-visible:border-destructive focus-visible:ring-destructive/30 dark:bg-destructive/15 dark:hover-fine:hover:bg-destructive/25",
        link: "text-primary underline-offset-4 hover-fine:hover:translate-y-0 hover-fine:hover:underline active:translate-y-0 active:scale-100",
      },
      size: {
        default:
          "h-9 gap-1.5 px-3.5 has-data-[icon=inline-end]:pr-3 has-data-[icon=inline-start]:pl-3",
        xs: "h-7 gap-1 rounded-lg px-2.5 text-xs in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2 [&_svg:not([class*='size-'])]:size-3",
        sm: "h-8 gap-1.5 rounded-lg px-3 text-[0.8125rem] in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-2.5 has-data-[icon=inline-start]:pl-2.5 [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-10 gap-2 rounded-xl px-4 text-sm has-data-[icon=inline-end]:pr-3.5 has-data-[icon=inline-start]:pl-3.5",
        icon: "size-9 rounded-xl",
        "icon-xs":
          "size-7 rounded-lg in-data-[slot=button-group]:rounded-lg [&_svg:not([class*='size-'])]:size-3.5",
        "icon-sm":
          "size-8 rounded-lg in-data-[slot=button-group]:rounded-lg",
        "icon-lg": "size-10 rounded-xl",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export type ButtonProps = ButtonPrimitive.Props &
  VariantProps<typeof buttonVariants> & {
    loading?: boolean
  }

function Button({
  className,
  variant = "default",
  size = "default",
  loading = false,
  disabled,
  children,
  ...props
}: ButtonProps) {
  return (
    <ButtonPrimitive
      data-slot="button"
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    >
      {loading ? (
        <>
          <CryptidStrobeSpinner size={15} aria-hidden />
          {children}
        </>
      ) : (
        children
      )}
    </ButtonPrimitive>
  )
}

export { Button, buttonVariants }
