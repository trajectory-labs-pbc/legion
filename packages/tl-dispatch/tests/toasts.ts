/** Each open toast, oldest first: its line, the tooltip that holds the rest, and its action's
 *  label. A closing one, which still fades out, is left out. */
export const openToasts = () =>
  [...document.querySelectorAll('[data-slot="toast"]:not([data-ending-style])')].map((toast) => {
    const button = toast.querySelector("button");
    return {
      line: (toast.textContent ?? "").replace(button?.textContent ?? "", ""),
      tooltip: toast.getAttribute("title") ?? undefined,
      action: button?.firstChild?.textContent ?? undefined,
    };
  });

/** The line of each open toast, oldest first, without its action. */
export const toastLines = (): string[] => openToasts().map(({ line }) => line);
