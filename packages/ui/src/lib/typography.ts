import { cva, type VariantProps } from "class-variance-authority";

// The one type scale: headings and running text take their sizes from these recipes, not from raw
// text classes. A control (a button, a field) sizes its own label.

const TONE = {
  default: "",
  muted: "text-muted-foreground",
  // A failure said in words: a refused send, a read that failed.
  danger: "text-danger",
} as const;

export type Tone = keyof typeof TONE;

export const headingVariants = cva("", {
  variants: {
    size: {
      // A record's title wraps, and breaks a long word rather than overflow.
      page: "text-xl font-semibold tracking-tight wrap-anywhere",
      section: "text-base font-semibold tracking-tight",
      group: "text-sm font-semibold tracking-tight",
      label: "text-xs font-medium",
    },
    tone: TONE,
  },
});

export type HeadingSize = NonNullable<VariantProps<typeof headingVariants>["size"]>;

export const textVariants = cva("", {
  variants: {
    size: {
      body: "text-sm",
      caption: "text-xs",
      // A large number, such as a metric's value: its weight and figures are part of its size.
      figure: "text-base font-semibold tabular-nums",
      // Reading text (TY9): a description, a spec, a document, an ask's question. Its headings are
      // 20, 18 and 16 px, so a section's stands above the text and none is larger than its
      // record's title; the column sets its measure.
      reading: "text-base leading-relaxed",
    },
    tone: TONE,
    weight: {
      medium: "font-medium",
    },
  },
  defaultVariants: { size: "body" },
});

export type TextVariantProps = VariantProps<typeof textVariants>;

/** The one text box (IV2): its blocks at most 720 px wide (`max-w-180`) and 24 px apart, from its
 *  left edge, as in a pane; a record's main column adds `textBoxCentred`. A list inside a block
 *  takes `listOutset`. */
export const textBoxClass = "flex min-w-0 flex-col gap-6 *:w-full *:max-w-180";

/** A list inside the text box (IV2): pulled out by the gutter on each side, so its rows' fill
 *  starts `row-pad` before the text's edge and its glyphs sit on that edge. In a pane, narrower
 *  than the measure, that is the pane's full width. */
export const listOutset = "-mx-gutter";

/** A record's main column centres each block of its text box. */
export const textBoxCentred = "*:mx-auto";
