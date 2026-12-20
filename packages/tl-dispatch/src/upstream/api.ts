// Upstream's API client and its query client.

export { NO_ROUTE_ROLLING_RELEASE_MESSAGE } from "@legion/contracts/dispatch-api-constants";
export type { WriteBounds } from "@upstream-dispatch/api/client";
export {
  ApiError,
  api,
  apiErrorCodeIn,
  apiErrorMessage,
  isNoIdentity,
  isUnauthorized,
  NetworkError,
  RequestTimeoutError,
} from "@upstream-dispatch/api/client";
export { oneTaskNotifications } from "@upstream-dispatch/api/notify-scheduler";
export {
  APP_QUERY_DEFAULTS,
  askSignInAgain,
  DispatchQueryClient,
  replaceQueryData,
} from "@upstream-dispatch/api/query-client";
