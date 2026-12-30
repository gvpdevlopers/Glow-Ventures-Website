// Deliveries on an order, from the order itself and from each of its services.
export const deliverablesOf = (order) => [order?.serviceProgress, ...(order?.items || []).map((item) => item.serviceProgress)]
  .flatMap((progress) => progress?.deliverables || []);

/** Deliveries the team has finished that the client hasn't answered yet. */
export const waitingReview = (order) => deliverablesOf(order).filter((deliverable) => deliverable.status === "completed" && !deliverable.review).length;

/** Deliveries the client sent back with changes: work waiting on the team. */
export const changesAsked = (order) => deliverablesOf(order).filter((deliverable) => deliverable.review?.status === "changes_requested").length;
