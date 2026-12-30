import { RecordSection } from "@legion/ui/blocks/record-section";
import { ProgressMeter } from "@legion/ui/components/progress-meter";
import { Text } from "@legion/ui/components/text";
import type { ReactNode } from "react";

import type { Check } from "@/data/issue/progress";
import type { Read } from "@/data/read";
import { SectionRead } from "../states";
import { countIn, StateMark } from "./state-mark";

function CheckRow({ check }: { check: Check }): ReactNode {
  return (
    <li className="flex items-baseline gap-3 border-b border-border py-2 last:border-b-0">
      <span className="flex h-lh items-center self-start">
        <StateMark
          state={check.state}
          {...(check.state === "waiting" ? { label: "Not passed" } : {})}
        />
      </span>
      <Text className="min-w-0 flex-1 wrap-anywhere">{check.text}</Text>
      {check.state === "failed" ? (
        <Text className="shrink-0 text-danger" size="caption">
          Failed
        </Text>
      ) : null}
      {check.note === undefined ? null : (
        <Text className="shrink-0" size="caption" tone="muted">
          {check.note}
        </Text>
      )}
    </li>
  );
}

/** The checks of the verification document, those that failed first. */
export function ChecksSection({ checks }: { checks: Read<readonly Check[]> }): ReactNode {
  const listed = checks.state === "ready" ? checks.data : [];
  return (
    <RecordSection
      id="checks"
      meta={<ProgressMeter done={countIn(listed, "passed")} total={listed.length} word="passed" />}
      title="Checks"
    >
      <SectionRead noun="the checks" read={checks}>
        {(rows) => (
          <ul>
            {rows.map((check) => (
              <CheckRow check={check} key={check.id} />
            ))}
          </ul>
        )}
      </SectionRead>
    </RecordSection>
  );
}
