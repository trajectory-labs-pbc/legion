// Upstream's API client and its query client.

export type { WriteBounds } from "@upstream-dispatch/api/client";
export {
  ApiError,
  api,
  apiErrorCodeIn,
  apiErrorMessage,
  isNoIdentity,
  isUnauthorized,
  NetworkError,
} from "@upstream-dispatch/api/client";
export {
  APP_QUERY_DEFAULTS,
  askSignInAgain,
  DispatchQueryClient,
  replaceQueryData,
} from "@upstream-dispatch/api/query-client";
