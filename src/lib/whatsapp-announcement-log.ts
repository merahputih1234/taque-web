export type DeliveryStatus = "sent" | "failed" | "skipped";

export type DeliveryItem = { status: DeliveryStatus };

export type DeliverySummary = {
  recipientCount: number;
  sentCount: number;
  failedCount: number;
};

/** Anything that is not "sent" counts as failed, for the response and the saved log alike. */
export function summarizeDelivery(results: readonly DeliveryItem[]): DeliverySummary {
  const sentCount = results.filter((item) => item.status === "sent").length;
  return {
    recipientCount: results.length,
    sentCount,
    failedCount: results.length - sentCount,
  };
}
