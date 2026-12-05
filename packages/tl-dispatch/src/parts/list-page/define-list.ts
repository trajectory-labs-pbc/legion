import type { RoutePath } from "@/navigation/page-route";
import type { List, ListDefinition, ListSearchKey } from "./definition";
import { listRowView } from "./list-page-row";

interface Keys<
  Filter extends string,
  View extends string,
  Grouping extends string,
  Order extends string,
> {
  filter: Filter;
  view: View;
  grouping: Grouping;
  order: Order;
}

type WholeRoute<Search extends string> = RoutePath<string, Search> &
  ([ListSearchKey] extends [Search] ? unknown : never);

export function defineList<Row, Context>() {
  return <
    Search extends string,
    Filter extends string,
    View extends string,
    Grouping extends string,
    Order extends string,
  >(
    definition: ListDefinition<Row, Context, Keys<Filter, View, Grouping, Order>> & {
      route: WholeRoute<Search>;
    }
  ): List<Row, Context, Keys<Filter, View, Grouping, Order>> => ({
    ...definition,
    RowView: listRowView(definition),
  });
}
