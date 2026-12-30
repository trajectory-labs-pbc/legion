import type { RecordWrite } from "@/data/write";

/** One field of an issue as its picker draws it. */
export interface IssueField<Value> {
  /** The value to draw: a pick shows from its press. */
  readonly value: Value;
  readonly set: (value: Value) => void;
}

/** A write whose failure the page itself reports. Upstream's pending-writes indicator speaks for
 *  the others. */
export type ReportedWrite = Pick<RecordWrite<unknown>, "failure">;

/** A field that reports its own refused pick. */
export type ReportedField<Value> = IssueField<Value> & ReportedWrite;
