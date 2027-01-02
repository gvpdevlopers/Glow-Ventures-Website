// The words SMM Support stores, in one place (the support sheet's columns, cleaned up).
// Issue (the sheet's DESCRIPTION), source (SOURCE), status (STATUS) and the customer flag (FLAG STATUS).
export const TYPES = ['refill', 'speedup', 'cancellation', 'marked_completed_without_done', 'zero_start_count', 'other'];
// "website" is a ticket on the website; kept as the stored word so older requests still read.
export const CHANNELS = ['whatsapp', 'website', 'button'];
export const OPEN = ['pending', 'in_progress', 'sent_to_admin', 'pending_again', 'raised_again'];
export const TERMINAL = ['completed', 'rejected', 'made_partial', 'refunded', 'cancelled', 'processed_manually'];
export const STATUSES = [...OPEN, ...TERMINAL];
// The sheet's FLAG STATUS: after a fix the customer's flag (ticket) still has to be closed or answered.
export const FLAGS = ['', 'to_close', 'informed', 'closed'];
export const FLAG_NAME = { '': 'No flag', to_close: 'Flag to close', informed: 'Customer informed', closed: 'Flag closed' };
export const TYPE_NAME = { refill: 'Refill', speedup: 'Speedup', cancellation: 'Cancellation', marked_completed_without_done: 'Completed, not done', zero_start_count: 'Zero start count', other: 'Other issue' };
export const ACTIONS = { pending: 'Set to pending', in_progress: 'Raised with the provider', sent_to_admin: 'Sent to admin', pending_again: 'Marked pending again', raised_again: 'Raised again', completed: 'Marked completed', rejected: 'Rejected', made_partial: 'Made partial', refunded: 'Refunded', cancelled: 'Cancelled', processed_manually: 'Processed manually' };
