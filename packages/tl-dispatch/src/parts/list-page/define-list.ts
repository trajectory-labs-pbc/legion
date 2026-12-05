import type { List, ListDefinition, WideDefinition } from "./definition";
import { listRowView } from "./list-page-row";

export function defineList<Row, Context>() {
  return <Search extends string, View extends string, Grouping extends string>(
    definition: ListDefinition<Row, Context, Search, View, Grouping>
  ): List<Row, Context> => {
    const wide: WideDefinition<Row, Context> = definition;
    return { ...wide, RowView: listRowView(wide) };
  };
}
