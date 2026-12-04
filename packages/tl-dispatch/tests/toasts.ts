/** The line of each open toast, oldest first, without its action; a closing one, which still
 *  fades out, is left out. */
export const toastLines = (): string[] =>
  [...document.querySelectorAll('[data-slot="toast"]:not([data-ending-style])')].map((toast) =>
    (toast.textContent ?? "").replace(toast.querySelector("button")?.textContent ?? "", "")
  );
