// Upstream's reference picker rules: what a pick writes into a plain text box, which keys are an
// input method's, the words of the list's states, and the line a box shows under it.
export { dispatchWritingBox } from "@legion/contracts";
export { AGENT_LIST_REFILLING } from "@upstream-dispatch/api/client";
export {
  applyInsertion,
  isCompositionKey,
  REF_PICKER_PARTS_WORDS,
  REF_PICKER_PARTY_WORDS,
  REF_PICKER_WORDS,
} from "@upstream-dispatch/features/refs/ref-picker";
