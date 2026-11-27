import {
  forwardRef,
  useId,
  type ComponentPropsWithoutRef,
  type CSSProperties,
  type ReactNode,
} from "react";

import { cn } from "@/lib/cn";

type DecorationSvgProps = Readonly<{
  className?: string;
  style?: CSSProperties;
  roughId: string;
  roughSoftId: string;
}>;

function RoughFilters({
  roughId,
  roughSoftId,
}: Readonly<{ roughId: string; roughSoftId: string }>) {
  return (
    <svg
      className="pointer-events-none absolute size-0 overflow-hidden"
      aria-hidden="true"
    >
      <defs>
        <filter id={roughId} x="-30%" y="-30%" width="160%" height="160%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency={0.045}
            numOctaves={2}
            seed={4}
            result="n"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="n"
            scale={2.4}
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
        <filter id={roughSoftId} x="-30%" y="-30%" width="160%" height="160%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency={0.035}
            numOctaves={2}
            seed={11}
            result="n2"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="n2"
            scale={1.4}
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </defs>
    </svg>
  );
}

function WavyDecoration({
  className,
  style,
  roughSoftId,
}: DecorationSvgProps) {
  return (
    <svg
      className={className}
      style={style}
      viewBox="0 0 140 14"
      fill="none"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path
        d="M2,7 Q5.5,3 9,7 T17,7 T25,7 T33,7 T41,7 T49,7 T57,7 T65,7 T73,7 T81,7 T89,7 T97,7 T105,7 T113,7 T121,7 T129,7 T137,7"
        stroke="currentColor"
        strokeWidth={2.3}
        strokeLinecap="round"
        fill="none"
        filter={`url(#${roughSoftId})`}
      />
    </svg>
  );
}

function UnderlineDecoration({
  className,
  style,
  roughSoftId,
}: DecorationSvgProps) {
  return (
    <svg
      className={className}
      style={style}
      viewBox="0 0 140 12"
      fill="none"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path
        d="M3,7 C40,3 100,3 137,6"
        stroke="currentColor"
        strokeWidth={2.6}
        strokeLinecap="round"
        fill="none"
        filter={`url(#${roughSoftId})`}
      />
    </svg>
  );
}

function DoubleUnderlineDecoration({
  className,
  style,
  roughSoftId,
}: DecorationSvgProps) {
  return (
    <svg
      className={className}
      style={style}
      viewBox="0 0 140 16"
      fill="none"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path
        d="M3,5 C40,2 100,2 137,4"
        stroke="currentColor"
        strokeWidth={2.2}
        strokeLinecap="round"
        fill="none"
        filter={`url(#${roughSoftId})`}
      />
      <path
        d="M5,12 C42,9 98,10 135,11"
        stroke="currentColor"
        strokeWidth={1.8}
        strokeLinecap="round"
        fill="none"
        opacity={0.75}
        filter={`url(#${roughSoftId})`}
      />
    </svg>
  );
}

function CircleDecoration({
  className,
  style,
  roughId,
  roughSoftId,
}: DecorationSvgProps) {
  return (
    <svg
      className={className}
      style={style}
      viewBox="0 0 220 64"
      fill="none"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path
        d="M40,40 C20,23 53,7 102,5 C153,3 207,11 211,29 C215,47 167,60 109,60 C59,60 15,53 19,35 C21,27 27,22 37,20"
        stroke="currentColor"
        strokeWidth={2.8}
        strokeLinecap="round"
        fill="none"
        filter={`url(#${roughId})`}
      />
      <path
        d="M43,37 C28,25 58,9 105,7 C151,6 199,14 206,29 C212,45 167,57 110,58"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
        fill="none"
        opacity={0.55}
        filter={`url(#${roughSoftId})`}
      />
    </svg>
  );
}

function HighlightDecoration({
  className,
  style,
  roughSoftId,
}: DecorationSvgProps) {
  return (
    <svg
      className={className}
      style={style}
      viewBox="0 0 170 26"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path
        d="M4,17 C2,11 5,7 12,6 C45,2 95,2 138,4 C152,5 164,7 166,13 C167,18 163,21 155,22 C112,24 60,24 16,22 C8,21.5 4,20 4,17 Z"
        fill="currentColor"
        opacity={0.22}
        filter={`url(#${roughSoftId})`}
      />
    </svg>
  );
}

function BoxDecoration({ className, style, roughId }: DecorationSvgProps) {
  return (
    <svg
      className={className}
      style={style}
      viewBox="0 0 200 64"
      fill="none"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path
        d="M12,10 C60,6 140,6 188,10 C193,26 193,40 188,54 C140,58 60,58 12,54 C7,40 7,26 12,10 Z"
        stroke="currentColor"
        strokeWidth={2.6}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
        filter={`url(#${roughId})`}
      />
    </svg>
  );
}

function BracketDecoration({ className, style, roughId }: DecorationSvgProps) {
  return (
    <svg
      className={className}
      style={style}
      viewBox="0 0 160 60"
      fill="none"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path
        d="M18,6 C9,7 6,12 6,30 C6,48 9,53 18,54"
        stroke="currentColor"
        strokeWidth={2.6}
        strokeLinecap="round"
        fill="none"
        filter={`url(#${roughId})`}
      />
      <path
        d="M142,6 C151,7 154,12 154,30 C154,48 151,53 142,54"
        stroke="currentColor"
        strokeWidth={2.6}
        strokeLinecap="round"
        fill="none"
        filter={`url(#${roughId})`}
      />
    </svg>
  );
}

const ANNOTATION_STYLES = {
  wavy: {
    wrapper: "relative inline-block whitespace-nowrap",
    Decoration: WavyDecoration,
    decorationClassName:
      "pointer-events-none absolute bottom-[-0.36em] left-[-2%] h-[0.62em] w-[104%]",
  },
  underline: {
    wrapper: "relative inline-block whitespace-nowrap",
    Decoration: UnderlineDecoration,
    decorationClassName:
      "pointer-events-none absolute bottom-[-0.28em] left-[-1%] h-[0.48em] w-[102%]",
  },
  doubleUnderline: {
    wrapper: "relative inline-block whitespace-nowrap",
    Decoration: DoubleUnderlineDecoration,
    decorationClassName:
      "pointer-events-none absolute bottom-[-0.44em] left-[-1%] h-[0.65em] w-[102%]",
  },
  circle: {
    wrapper: "relative inline-block px-1.5 whitespace-nowrap",
    Decoration: CircleDecoration,
    decorationClassName:
      "pointer-events-none absolute inset-[-0.48em_-0.45em] h-[calc(100%+0.96em)] w-[calc(100%+0.9em)]",
  },
  highlight: {
    wrapper: "relative inline-block px-1 whitespace-nowrap",
    Decoration: HighlightDecoration,
    decorationClassName:
      "pointer-events-none absolute inset-x-[-3%] bottom-[-0.06em] z-0 h-[1.12em] w-[106%]",
  },
  box: {
    wrapper: "relative inline-block px-[0.38em] whitespace-nowrap",
    Decoration: BoxDecoration,
    decorationClassName:
      "pointer-events-none absolute inset-[-0.34em_-0.34em] h-[calc(100%+0.68em)] w-[calc(100%+0.68em)]",
  },
  bracket: {
    wrapper: "relative inline-block px-[0.35em] whitespace-nowrap",
    Decoration: BracketDecoration,
    decorationClassName:
      "pointer-events-none absolute inset-y-[-0.22em] left-[-0.12em] h-[calc(100%+0.44em)] w-[calc(100%+0.24em)]",
  },
} as const;

export type AnnotationVariant = keyof typeof ANNOTATION_STYLES;

export type AnnotatedTextProps = Readonly<
  {
    children: ReactNode;
    variant?: AnnotationVariant;
    color?: string;
  } & Omit<ComponentPropsWithoutRef<"span">, "color">
>;

function isCssColorValue(val: string): boolean {
  return (
    val.startsWith("#") ||
    val.startsWith("rgb") ||
    val.startsWith("hsl") ||
    val.startsWith("oklch") ||
    val.startsWith("var(") ||
    val.startsWith("color-mix(")
  );
}

export const AnnotatedText = forwardRef<HTMLSpanElement, AnnotatedTextProps>(
  ({ children, variant = "wavy", color = "#FF5400", className, ...props }, ref) => {
    const uid = useId().replace(/:/g, "");
    const roughId = `hd-rough-${uid}`;
    const roughSoftId = `hd-rough-soft-${uid}`;

    const resolvedVariant: AnnotationVariant =
      variant in ANNOTATION_STYLES ? variant : "wavy";
    const config = ANNOTATION_STYLES[resolvedVariant];
    const Decoration = config.Decoration;

    const useInlineColor = isCssColorValue(color);

    return (
      <span
        ref={ref}
        data-slot="annotated-text"
        className={cn(config.wrapper, className)}
        {...props}
      >
        <RoughFilters roughId={roughId} roughSoftId={roughSoftId} />
        <Decoration
          roughId={roughId}
          roughSoftId={roughSoftId}
          style={useInlineColor ? { color } : undefined}
          className={cn(
            config.decorationClassName,
            !useInlineColor && color,
          )}
        />
        <span className="relative z-10">{children}</span>
      </span>
    );
  },
);

AnnotatedText.displayName = "AnnotatedText";
