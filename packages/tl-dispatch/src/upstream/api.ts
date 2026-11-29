// Upstream's API client and its query client.

export type { WriteBounds, WriteMethod } from "@upstream-dispatch/api/client";
export {
  AGENT_LIST_REFILLING,
  ApiError,
  agentMessageRequest,
  api,
  apiErrorMessage,
  isDeliveryNotConfigured,
  isNoIdentity,
  isSourceNotFound,
  isUnauthorized,
  NetworkError,
  removedEvenIfGone,
} from "@upstream-dispatch/api/client";
export {
  askSignInAgain,
  DispatchQueryClient,
  queryRetry,
  queryRetryDelay,
  replaceQueryData,
} from "@upstream-dispatch/api/query-client";
export { isLiveQuery } from "@upstream-dispatch/api/query-refresh";
