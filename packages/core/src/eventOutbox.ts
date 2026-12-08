/**
 * EventOutbox para VANTS PC (PR-4 · gateway-event-v1).
 * -----------------------------------------------------------------------------
 * Cola local acotada y deduplicada para eventos de escritorio:
 *   game.session_started, game.session_ended, anticheat.passed, clip.highlights_ready
 * Soporta desconexiones sin perder eventos y reintenta al reconectar.
 */

export type DesktopEventName =
  | "game.session_started"
  | "game.session_ended"
  | "anticheat.passed"
  | "clip.highlights_ready";

export interface DesktopGatewayEventV1 {
  event_id: string;
  event_name: DesktopEventName;
  schema_version: 1;
  occurred_at: string;
  producer: "vants-desktop";
  tenant_id: string;
  entity: { type: string; id: string };
  trace_id: string;
  idempotency_key: string;
  payload: Record<string, unknown>;
}

export interface OutboxStorage {
  load(): DesktopGatewayEventV1[];
  save(items: DesktopGatewayEventV1[]): void;
}

export class MemoryOutboxStorage implements OutboxStorage {
  private items: DesktopGatewayEventV1[] = [];
  load(): DesktopGatewayEventV1[] {
    return this.items.map((x) => ({ ...x }));
  }
  save(items: DesktopGatewayEventV1[]): void {
    this.items = items.map((x) => ({ ...x }));
  }
}

function makeId(prefix: string): string {
  const c = globalThis.crypto;
  if (c && typeof c.randomUUID === "function") return `${prefix}_${c.randomUUID()}`;
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export class DesktopEventOutbox {
  private readonly storage: OutboxStorage;
  private readonly maxItems: number;

  constructor(storage: OutboxStorage = new MemoryOutboxStorage(), maxItems = 100) {
    this.storage = storage;
    this.maxItems = Math.max(10, maxItems);
  }

  enqueue(params: {
    eventName: DesktopEventName;
    tenantId: string;
    entityType: string;
    entityId: string;
    payload: Record<string, unknown>;
    eventId?: string;
    traceId?: string;
  }): DesktopGatewayEventV1 {
    const existing = this.storage.load();
    const eventId = params.eventId || makeId("evt");
    const dup = existing.find((e) => e.event_id === eventId);
    if (dup) return dup;

    const record: DesktopGatewayEventV1 = {
      event_id: eventId,
      event_name: params.eventName,
      schema_version: 1,
      occurred_at: new Date().toISOString(),
      producer: "vants-desktop",
      tenant_id: params.tenantId.trim().slice(0, 128),
      entity: {
        type: params.entityType.trim().slice(0, 48),
        id: params.entityId.trim().slice(0, 128),
      },
      trace_id: params.traceId || makeId("tr"),
      idempotency_key: `idem_${eventId}`,
      payload: Object.fromEntries(Object.entries(params.payload || {}).slice(0, 50)),
    };

    const next = [...existing, record].slice(-this.maxItems);
    this.storage.save(next);
    return record;
  }

  pending(): DesktopGatewayEventV1[] {
    return this.storage.load();
  }

  async flush(
    deliver: (event: DesktopGatewayEventV1) => Promise<boolean>,
  ): Promise<{ delivered: number; remaining: number }> {
    const queue = this.storage.load();
    const remaining: DesktopGatewayEventV1[] = [];
    let delivered = 0;

    for (const ev of queue) {
      let ok = false;
      try {
        ok = await deliver(ev);
      } catch {
        ok = false;
      }
      if (ok) delivered += 1;
      else remaining.push(ev);
    }

    this.storage.save(remaining);
    return { delivered, remaining: remaining.length };
  }
}
