import type { ApiScope } from "@/domain/access/api-scope";
import type { RateLimitDecision } from "@/domain/access/rate-limit";

export type StoredApiKey = {
  id: string;
  organizationId: string;
  createdById: string;
  scopes: string;
  name: string;
  prefix: string;
  revokedAt: Date | null;
};

export type RateSlot = {
  /** Requests already stored before this one was reserved. */
  recent: number;
  allowed: boolean;
  reservationId: string | null;
};

export type ApiAccessStore = {
  findByHash(hash: string): Promise<StoredApiKey | null>;
  touch(apiKeyId: string, at: Date): Promise<void>;
  /**
   * Counts the window and either reserves one slot or records a 429.
   * The count and the insert happen in one transaction so overlapping calls cannot all pass.
   */
  consume(input: {
    apiKeyId: string;
    method: string;
    path: string;
    at: Date;
    limit: number;
    windowMs: number;
  }): Promise<RateSlot>;
  complete(reservationId: string, status: number): Promise<void>;
};

export type ApiKeyView = {
  id: string;
  organizationId: string;
  createdById: string;
  scopes: string;
  name: string;
  prefix: string;
};

export type ApiAccessDecision =
  | { outcome: "unauthorized" }
  | { outcome: "rate_limited"; rate: RateLimitDecision }
  | { outcome: "forbidden"; rate: RateLimitDecision }
  | { outcome: "allowed"; key: ApiKeyView; rate: RateLimitDecision; reservationId: string };

export type ApiAccessRequest = {
  authorizationHeader: string | null;
  scope?: ApiScope;
  method: string;
  path: string;
  now: Date;
};
