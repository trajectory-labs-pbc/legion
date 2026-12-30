import { describe, expect, test } from "bun:test";

import { statusWrite } from "./status";

const write = (status: string, pendingStatus?: string) => {
  const picked: string[] = [];
  const header: Parameters<typeof statusWrite>[0] = {
    pendingStatus,
    pickStatus: (next) => picked.push(next),
    statusMove: { question: undefined, refusal: undefined },
  };
  return { picked, status: statusWrite(header, { status }) };
};

describe("statusWrite", () => {
  test("closes an open issue and reopens a done one", () => {
    const open = write("in_progress");
    expect([open.status.close.enabled, open.status.reopen.enabled]).toEqual([true, false]);
    open.status.close.run();
    expect(open.picked).toEqual(["done"]);

    const done = write("done");
    expect([done.status.close.enabled, done.status.reopen.enabled]).toEqual([false, true]);
    done.status.reopen.run();
    expect(done.picked).toEqual(["backlog"]);
  });

  test("goes by the pick still being saved, so a second press sends nothing", () => {
    const { status } = write("in_progress", "done");
    expect(status.value).toBe("done");
    expect(status.close.enabled).toBe(false);
  });
});
