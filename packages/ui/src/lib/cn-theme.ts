/** The theme's token classes, by the `cn` group each joins, so that a caller's class of the same
 *  group replaces a part's token class. Its keys are class names, so Tailwind does not scan it. */
export const cnTheme = {
  extend: {
    theme: {
      radius: ["badge"],
      shadow: ["popover", "dialog"],
      spacing: ["row", "control-sm", "list-row-1", "list-row-2"],
    },
    classGroups: {
      z: [{ z: ["raised", "overlay"] }],
      duration: [{ duration: ["popup", "modal"] }],
      opacity: [{ opacity: ["disabled"] }],
    },
  },
};
