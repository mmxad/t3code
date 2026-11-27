import * as DateTime from "effect/DateTime";
import type { OrchestrationV2Run, OrchestrationV2ThreadProjection } from "@t3tools/contracts";

export function isAutomaticCompletionRun(
  projection: Pick<OrchestrationV2ThreadProjection, "runs" | "messages">,
  run: OrchestrationV2Run,
): boolean {
  return projection.messages.some(
    (message) => message.id === run.userMessageId && message.delegatedCompletion !== undefined,
  );
}

export function queuedRunsInDeliveryOrder(
  projection: Pick<OrchestrationV2ThreadProjection, "runs" | "messages">,
): ReadonlyArray<OrchestrationV2Run> {
  const automaticCompletionMessageIds = new Set(
    projection.messages
      .filter((message) => message.delegatedCompletion !== undefined)
      .map((message) => message.id),
  );
  return projection.runs
    .filter((run) => run.status === "queued")
    .toSorted((left, right) => {
      const deliveryPriority =
        Number(automaticCompletionMessageIds.has(right.userMessageId)) -
        Number(automaticCompletionMessageIds.has(left.userMessageId));
      return (
        deliveryPriority ||
        (left.queuePosition ?? left.ordinal) - (right.queuePosition ?? right.ordinal) ||
        left.ordinal - right.ordinal
      );
    });
}

export function summarizeQueuedRuns(
  runs: ReadonlyArray<Pick<OrchestrationV2Run, "status" | "requestedAt">>,
  nowMs: number,
) {
  let depth = 0;
  let oldest = Infinity;
  for (const run of runs) {
    if (run.status !== "queued") continue;
    depth++;
    oldest = Math.min(oldest, DateTime.toEpochMillis(run.requestedAt));
  }
  return { depth, oldestAgeMs: depth === 0 ? null : Math.max(0, Math.floor(nowMs - oldest)) };
}
