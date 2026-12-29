import { useRender } from "@base-ui/react/use-render";

import { type TextVariantProps, textVariants } from "#registry/legion/lib/typography";
import { cn } from "#registry/legion/lib/utils";

function Text({
  className,
  size,
  tone,
  weight,
  render,
  ...props
}: useRender.ComponentProps<"span"> & TextVariantProps) {
  return useRender({
    defaultTagName: "span",
    render,
    props: {
      "data-slot": "text",
      className: cn(textVariants({ size, tone, weight }), className),
      ...props,
    },
  });
}

export { Text };
