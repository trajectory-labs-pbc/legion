import { SettingsRow } from "@legion/ui/blocks/settings-section";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@legion/ui/components/dialog";
import { Switch } from "@legion/ui/components/switch";
import { textVariants } from "@legion/ui/lib/typography";

import { FLAG_IDS, FLAGS, type FlagId, useFlag, useFlags } from "@/stores/flags";

/** One flag: its name and what it changes, and the switch that turns it on in this browser. */
function FlagRow({ id }: { id: FlagId }) {
  const on = useFlag(id);
  const turn = useFlags((flags) => flags.turn);
  const { label, description } = FLAGS[id];
  return (
    <SettingsRow description={description} id={`flag-${id}`} label={label}>
      {(control) => (
        <Switch {...control} checked={on} onCheckedChange={(checked) => turn(id, checked)} />
      )}
    </SettingsRow>
  );
}

/** Every flag of the fork's app, each with its switch; the palette's Flags and the account menu
 *  open it. */
export function FlagsDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Flags</DialogTitle>
          <DialogDescription>
            Parts of the app that are still being rebuilt. Each one you turn on shows in this
            browser in place of upstream's.
          </DialogDescription>
        </DialogHeader>
        {FLAG_IDS.length === 0 ? (
          <p className={textVariants({ tone: "muted" })}>Nothing is being rebuilt now.</p>
        ) : (
          <div className="flex flex-col gap-4">
            {FLAG_IDS.map((id) => (
              <FlagRow id={id} key={id} />
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
