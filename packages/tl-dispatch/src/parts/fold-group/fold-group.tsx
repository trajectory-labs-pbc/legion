import { GroupHeader } from "@legion/ui/blocks/group-header";
import { type ComponentProps, type ReactNode, useState } from "react";

type HeaderProps = Omit<ComponentProps<typeof GroupHeader>, "open" | "onOpenChange">;

/** A group under its header, open until the reader folds it; the fold is not kept. */
export function FoldGroup({ children, ...header }: HeaderProps & { children: ReactNode }) {
  const [open, setOpen] = useState(true);
  return (
    <>
      <GroupHeader {...header} onOpenChange={setOpen} open={open} />
      {open ? children : null}
    </>
  );
}
