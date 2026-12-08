/**
 * Cliente VANTS AI Gateway para VANTS PC (PR-4 · Preview / Staging).
 * -----------------------------------------------------------------------------
 * - Envía siempre `sourceApp: "desktop"` y `Idempotency-Key`.
 * - Jamás expone secretos ni incluye `userRole`, `tenantId`, `organizationId`
 *   o `permissions` en el payload del cliente.
 */

export type DesktopGatewayAgentId =
  | "scout"
  | "tactics"
  | "sponsor"
  | "community"
  | "platform_ops"
  | "intel"
  | "growth"
  | "tournament"
  | "creator"
  | "support";

export interface DesktopMissionInput {
  prompt: string;
  targetAgent?: DesktopGatewayAgentId;
  game?: string;
  language?: "es" | "en";
  context?: Record<string, unknown>;
  idempotencyKey?: string;
}

export interface DesktopMissionAccepted {
  missionId: string;
  status: "queued";
  traceId: string;
  statusUrl?: string;
}

export interface DesktopMissionStatus {
  missionId: string;
  status: string;
  summary?: string;
  selectedAgents?: string[];
  approvalsPending?: number;
  traceId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DesktopGatewayClientOptions {
  baseUrl: string;
  getToken: () => Promise<string | null> | string | null;
  fetchImpl?: typeof fetch;
}

function makeIdempotencyKey(): string {
  const c = globalThis.crypto;
  if (c && typeof c.randomUUID === "function") return `pc_${c.randomUUID()}`;
  return `pc_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
}

export function buildDesktopMissionPayload(input: DesktopMissionInput): Record<string, unknown> {
  const prompt = String(input.prompt || "").trim().slice(0, 4000);
  const body: Record<string, unknown> = {
    prompt,
    sourceApp: "desktop",
    language: input.language === "en" ? "en" : "es",
  };
  if (input.targetAgent) body.targetAgent = input.targetAgent;
  if (input.game) body.game = String(input.game).trim().slice(0, 64);
  if (input.context && typeof input.context === "object" && !Array.isArray(input.context)) {
    body.context = Object.fromEntries(Object.entries(input.context).slice(0, 30));
  }
  return body;
}

export function createDesktopGatewayClient(opts: DesktopGatewayClientOptions) {
  const baseUrl = String(opts.baseUrl || "").replace(/\/$/, "");
  const fetchImpl = opts.fetchImpl ?? fetch;

  async function call<T>(
    path: string,
    init: { method?: string; body?: unknown; headers?: Record<string, string>; auth?: boolean } = {},
  ): Promise<T> {
    if (!baseUrl) throw new Error("GATEWAY_BASE_URL_MISSING");
    const headers: Record<string, string> = {
      Accept: "application/json",
      ...(init.headers || {}),
    };
    if (init.body !== undefined) headers["Content-Type"] = "application/json";
    if (init.auth !== false) {
      const token = await opts.getToken();
      if (!token) throw new Error("UNAUTHORIZED_NO_SESSION");
      headers.Authorization = `Bearer ${token}`;
    }
    const res = await fetchImpl(`${baseUrl}${path}`, {
      method: init.method || "GET",
      headers,
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = (data as { message?: string; code?: string }).message
        || (data as { code?: string }).code
        || `gateway_http_${res.status}`;
      throw new Error(msg);
    }
    return data as T;
  }

  return {
    health: () => call<{ ok: boolean; env: string; dryRun: boolean }>("/healthz", { auth: false }),
    agents: () => call<{ agents: Array<{ id: DesktopGatewayAgentId; label: string; status: string }> }>("/api/v1/agents"),
    createMission: (input: DesktopMissionInput) =>
      call<DesktopMissionAccepted>("/api/v1/missions", {
        method: "POST",
        body: buildDesktopMissionPayload(input),
        headers: { "Idempotency-Key": input.idempotencyKey || makeIdempotencyKey() },
      }),
    getMission: (missionId: string) => call<DesktopMissionStatus>(`/api/v1/missions/${encodeURIComponent(missionId)}`),
    cancelMission: (missionId: string) =>
      call<{ missionId: string; status: string }>(`/api/v1/missions/${encodeURIComponent(missionId)}/cancel`, {
        method: "POST",
      }),
  };
}
