import { LoadingState } from "@legion/ui/blocks/states";
import { Skeleton } from "@legion/ui/components/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@legion/ui/components/table";
import type { ReactNode } from "react";

import { useSkeletonDue } from "./page-skeleton";

// Apart from the page skeletons, so the table's code stays out of the entry.

/** A table's skeleton (ES4): its head and still cells in each row, on the table's own edges, so
 *  the rows land where they drew; after the one wait. An empty heading is a column with none. */
export function TableSkeleton({
  label,
  headings,
  rows = 3,
}: {
  label: string;
  headings: readonly string[];
  rows?: number;
}): ReactNode {
  if (!useSkeletonDue()) return null;
  const columns = headings.map((heading, column) => ({ heading, column }));
  return (
    <LoadingState label={label}>
      <Table aria-hidden="true">
        <TableHeader>
          <TableRow>
            {columns.map(({ heading, column }) => (
              <TableHead key={column}>{heading}</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {Array.from({ length: rows }, (_, row) => (
            <TableRow key={row}>
              {columns.map(({ heading, column }) => (
                <TableCell key={column}>
                  {heading === "" ? null : <Skeleton className="h-3 w-3/5" />}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </LoadingState>
  );
}
