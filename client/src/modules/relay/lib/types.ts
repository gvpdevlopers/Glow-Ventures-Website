export const REQUEST_TYPES = [
  "refill",
  "speedup",
  "cancellation",
  "marked_completed_without_done",
  "zero_start_count",
  "other",
] as const;

export type RequestType = (typeof REQUEST_TYPES)[number];

export const CHANNELS = ["whatsapp", "website", "button"] as const;

export type Channel = (typeof CHANNELS)[number];

export const STATUSES = [
  "pending",
  "in_progress",
  "sent_to_admin",
  "pending_again",
  "raised_again",
  "completed",
  "rejected",
  "made_partial",
  "refunded",
  "cancelled",
  "processed_manually",
] as const;

export type Status = (typeof STATUSES)[number];

export type Role = "team" | "senior";

export const TERMINAL_STATUSES: Status[] = [
  "completed",
  "rejected",
  "made_partial",
  "refunded",
  "cancelled",
  "processed_manually",
];

export const OPEN_STATUSES: Status[] = [
  "pending",
  "in_progress",
  "sent_to_admin",
  "pending_again",
  "raised_again",
];

/** The sheet's FLAG STATUS: after a fix the customer's flag still has to be answered and closed. */
export const FLAGS = ["", "to_close", "informed", "closed"] as const;
export type Flag = (typeof FLAGS)[number];
export const FLAG_LABEL: Record<Flag, string> = { "": "No flag", to_close: "To close", informed: "Customer informed", closed: "Closed" };

export interface SmmQualityOrderSnapshot {
  orderId: string;
  charge: number | null;
  startCount: number | null;
  status: string | null;
  remains: number | null;
  currency: string | null;
}

export interface OrderSnapshot {
  orderId: string;
  user: string;
  charge: number;
  link: string;
  startCount: number;
  current: number | null;
  quantity: number;
  finalQuantity: number | null;
  service: string;
  orderStatus: string;
  remains: number;
  createdAt: string;
  mode: string;
}

export interface HistoryEntry {
  at: string;
  action: string;
  by: Role;
  actorId?: string;
  actorName?: string;
  kind?: string;
  note?: string;
}

export interface RequestService { ref: string; serviceId: string; name: string }

export interface EmployeeRef { id: string; name: string }
export interface Employee extends EmployeeRef { role: string }

export interface SupportRequest {
  createdBy?: EmployeeRef | null;
  assignedTo?: EmployeeRef | null;
  service?: RequestService | null;
  id: string;
  orderId: string;
  type: RequestType;
  channel: Channel;
  notes: string;
  status: Status;
  flag?: Flag;
  createdAt: string;
  firstRaisedAt: string | null;
  lastRaisedAt: string | null;
  nextCheckAt: string | null;
  lastCheckedAt: string | null;
  order: OrderSnapshot;
  smmQualityOrder?: SmmQualityOrderSnapshot | null;
  //order: SmmQualityOrderSnapshot;
  history: HistoryEntry[];
  refundAmount: number | null;
}

export type Urgency =
  | "closed"
  | "refund"
  | "overdue"
  | "due_soon"
  | "waiting_senior"
  | "on_track";

export const TYPE_LABEL: Record<RequestType, string> = {
  refill: "Refill",
  speedup: "Speedup",
  cancellation: "Cancellation",
  marked_completed_without_done: "Completed, not done",
  zero_start_count: "Zero start count",
  other: "Other issue",
};

export const STATUS_LABEL: Record<Status, string> = {
  pending: "Pending",
  in_progress: "In progress",
  sent_to_admin: "Sent to admin",
  pending_again: "Pending again",
  raised_again: "Raised again",
  completed: "Completed",
  rejected: "Rejected",
  made_partial: "Made partial",
  refunded: "Refunded",
  cancelled: "Cancelled",
  processed_manually: "Processed manually",
};

export const STATUS_ACTION: Record<Status, string> = {
  pending: "Set to pending",
  in_progress: "Raised with the provider",
  sent_to_admin: "Sent to admin",
  pending_again: "Marked pending again",
  raised_again: "Raised again",
  completed: "Marked completed",
  rejected: "Rejected",
  made_partial: "Made partial",
  refunded: "Refunded",
  cancelled: "Cancelled",
  processed_manually: "Processed manually",
};

export const CHANNEL_LABEL: Record<Channel, string> = {
  whatsapp: "WhatsApp",
  website: "Ticket",
  button: "Refill button",
};