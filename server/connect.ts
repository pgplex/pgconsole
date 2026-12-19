import { expressConnectMiddleware } from "@connectrpc/connect-express";
import { createContextKey, createContextValues, type ContextValues } from "@connectrpc/connect";
import { ConnectionService } from "../src/gen/connection_connect";
import { QueryService } from "../src/gen/query_connect";
import { AIService } from "../src/gen/ai_connect";
import { connectionServiceHandlers } from "./services/connection-service";
import { queryServiceHandlers } from "./services/query-service";
import { aiServiceHandlers } from "./services/ai-service";
import { getCurrentUser, type User } from "./lib/auth";
import { isAuthEnabled } from "./lib/config";

const userKey = createContextKey<Promise<User | null>>(Promise.resolve(null));

export function getUserFromContext(values: ContextValues) {
  return values.get(userKey);
}

// Guest user when auth is disabled
const GUEST_USER: User = { email: 'guest', name: 'Guest' }

/**
 * ConnectRPC router - registers all RPC services
 * Integrated into Express via middleware
 */
export const connectRouter = expressConnectMiddleware({
  routes: (router) => {
    router.service(ConnectionService, connectionServiceHandlers);
    router.service(QueryService, queryServiceHandlers);
    router.service(AIService, aiServiceHandlers);
  },
  // Set max message size to ~4GB for large query results
  readMaxBytes: 0xffffffff,
  writeMaxBytes: 0xffffffff,
  contextValues: (req) => createContextValues().set(
    userKey, isAuthEnabled() ? getCurrentUser(req) : Promise.resolve(GUEST_USER)
  ),
});
