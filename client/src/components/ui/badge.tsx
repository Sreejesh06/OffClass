import { mergeProps } from "@base-ui/react/merge-props"
import { useRender } from "@base-ui/react/use-render"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

const badgeVariants = cva(
  "group/badge inline-flex h-5.5 w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-full border border-transparent px-2.5 py-0.5 text-xs font-medium whitespace-nowrap transition-[background-color,color,border-color,box-shadow] duration-150 ease-[var(--ease-out)] focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/35 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&>svg]:pointer-events-none [&>svg]:size-3!",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground [a]:hover-fine:hover:bg-[#E64B00]",
        secondary:
          "border-border bg-secondary text-secondary-foreground [a]:hover-fine:hover:bg-alabaster",
        destructive:
          "border-destructive/25 bg-destructive/10 text-destructive focus-visible:ring-destructive/25 dark:bg-destructive/15 [a]:hover-fine:hover:bg-destructive/20",
        outline:
          "border-border bg-card text-foreground [a]:hover-fine:hover:bg-secondary",
        ghost:
          "text-muted-foreground hover-fine:hover:bg-secondary hover-fine:hover:text-foreground",
        link: "text-primary underline-offset-4 hover-fine:hover:underline",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Badge({
  className,
  variant = "default",
  render,
  ...props
}: useRender.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return useRender({
    defaultTagName: "span",
    props: mergeProps<"span">(
      {
        className: cn(badgeVariants({ variant }), className),
      },
      props
    ),
    render,
    state: {
      slot: "badge",
      variant,
    },
  })
}

export { Badge, badgeVariants }
