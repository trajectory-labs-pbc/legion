// Upstream's reference picker rules: what a pick writes into a plain text box, which keys are an
// input method's, the words of the list's states, and the line a box shows under it.
export { dispatchWritingBox } from "@legion/contracts";
export {
  applyInsertion,
  isCompositionKey,
  REF_PICKER_PARTS_WORDS,
  REF_PICKER_PARTY_WORDS,
  REF_PICKER_WORDS,
  type RefPickerInsertion,
} from "@upstream-dispatch/features/refs/ref-picker";
// The words of a stored text's tree, as the server matches a quote against them.
export { wordsOf } from "@upstream-dispatch/features/refs/tree-fragment";
