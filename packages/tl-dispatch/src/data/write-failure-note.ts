import { SendStoppedError, stoppedWriteNote } from "@/upstream/writes";

export interface WriteFailureText {
  what: string;
  anew: string;
  refused: (error: unknown) => string;
}

export function writeFailureNote(
  error: unknown,
  { what, anew, refused }: WriteFailureText
): string {
  return error instanceof SendStoppedError
    ? stoppedWriteNote(what, "made", { anew })
    : refused(error);
}
