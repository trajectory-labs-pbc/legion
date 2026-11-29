import { ListRow } from "@legion/ui/blocks/list-row";
import { ListView } from "@legion/ui/blocks/list-view";
import { Heading } from "@legion/ui/components/heading";
import { Text } from "@legion/ui/components/text";
import { Time } from "@legion/ui/components/time";
import { KeyRoundIcon } from "lucide-react";
import type { ReactNode } from "react";

import { useMachineLogins } from "@/data/machines";
import { ReadView } from "@/parts/read-view";

/**
 * The reader's machine logins of this machine, a titled list (IV2): each one's name, who approved
 * it (from 768 px), and when it expires or that it has. A login is revoked from the settings
 * page, which lists every machine's.
 */
export function MachineLogins({ host, now }: { host: string; now: Date }): ReactNode {
  const read = useMachineLogins(host);
  return (
    <section aria-label="Machine logins" className="flex flex-col gap-3">
      <Heading size="group">Machine logins</Heading>
      <ReadView
        empty={
          <Text render={<p />} tone="muted">
            None of your machine logins is for this machine.
          </Text>
        }
        isEmpty={(logins) => logins.length === 0}
        kind="section"
        noun="the machine logins"
        read={read}
      >
        {(logins) => (
          <ListView
            aria-label="Machine logins"
            groups={[
              {
                key: "logins",
                rows: logins.map((login) => ({
                  key: login.credentialId,
                  node: (
                    <ListRow
                      end={
                        <>
                          {login.approvedBy === "" ? null : (
                            <Text
                              className="max-w-48 truncate max-md:hidden"
                              size="caption"
                              tone="muted"
                            >
                              Approved by {login.approvedBy}
                            </Text>
                          )}
                          {login.expired ? (
                            <Text size="caption" tone="muted">
                              Expired
                            </Text>
                          ) : (
                            <Text className="flex items-center gap-1" size="caption" tone="muted">
                              Expires <Time now={now} value={login.expiresAt} />
                            </Text>
                          )}
                        </>
                      }
                      leading={
                        <KeyRoundIcon aria-hidden className="size-4 text-muted-foreground" />
                      }
                      title={login.name}
                    />
                  ),
                })),
              },
            ]}
          />
        )}
      </ReadView>
    </section>
  );
}
