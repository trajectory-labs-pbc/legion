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
  REQUEST_DEADLINE_MS,
  RequestTimeoutError,
} from "@upstream-dispatch/api/client";
export { oneTaskNotifications } from "@upstream-dispatch/api/notify-scheduler";
export { exposeQueryActivity, TEST_HOOKS } from "@upstream-dispatch/api/query-activity";
export {
  APP_QUERY_DEFAULTS,
  askSignInAgain,
  DispatchQueryClient,
  invalidateWaitingForPaused,
  replaceQueryData,
} from "@upstream-dispatch/api/query-client";
export { readWithinBound } from "@upstream-dispatch/api/read-bound";
