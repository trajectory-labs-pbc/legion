/** Gives the page a service worker container, which the test browser lacks; the result takes it away. */
export function withServiceWorker(container: object): () => void {
  Object.defineProperty(navigator, "serviceWorker", { configurable: true, value: container });
  return () => {
    Reflect.deleteProperty(navigator, "serviceWorker");
  };
}
