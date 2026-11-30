import { Alert, AlertDescription, AlertTitle } from "@legion/ui/components/alert";
import { Button } from "@legion/ui/components/button";
import { Text } from "@legion/ui/components/text";
import type { ReactNode } from "react";

/**
 * The reader's own texts of a description another person changed while they wrote, for a
 * priority whose editor is not drawn, as upstream's notice (`ChangedMeanwhile`) says it: each
 * text, newest first, with Use, and Keep their text, which lets every one go. Nothing is dropped
 * until the reader picks.
 */
export function KeptNotice({
  label,
  mine,
  onUse,
  onKeepTheirs,
}: {
  /** The field's name: "Description of #3". */
  label: string;
  mine: readonly string[];
  onUse: (text: string) => void;
  onKeepTheirs: () => void;
}): ReactNode {
  const one = mine.length === 1;
  return (
    <Alert aria-label={`${label}, changed by another person`} role="alert" size="compact">
      <AlertTitle>
        {one
          ? "Another person changed this while you wrote. Your text:"
          : "Another person changed this while you wrote. Your texts, newest first:"}
      </AlertTitle>
      <AlertDescription>
        {mine.map((text) => (
          <span className="grid justify-items-start gap-1" key={text}>
            <Text className="whitespace-pre-wrap pl-4" render={<p />}>
              {text}
            </Text>
            <Button onClick={() => onUse(text)} size="xs" variant="outline">
              {one ? "Use my text" : "Use this text"}
            </Button>
          </span>
        ))}
        <Button onClick={onKeepTheirs} size="xs" variant="ghost">
          Keep their text
        </Button>
      </AlertDescription>
    </Alert>
  );
}
