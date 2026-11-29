import { Component, type ReactNode } from "react";

type DrawBoundaryProps = {
  /** What stands in the item's place while it cannot be drawn. */
  fallback: ReactNode;
  /** The item's data: when it changes, the boundary tries the item again. */
  resetKey: unknown;
  children: ReactNode;
};

/** One item of a list that cannot be drawn costs that item only: `fallback` takes its place, and
 *  the items around it stay. The next change to `resetKey` tries it again. It draws from its props
 *  alone. */
class DrawBoundary extends Component<DrawBoundaryProps, { failed: boolean; key: unknown }> {
  override state = { failed: false, key: this.props.resetKey };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  static getDerivedStateFromProps(
    props: DrawBoundaryProps,
    state: { failed: boolean; key: unknown }
  ): { failed: boolean; key: unknown } | null {
    return Object.is(props.resetKey, state.key) ? null : { failed: false, key: props.resetKey };
  }

  override render(): ReactNode {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export { DrawBoundary };
