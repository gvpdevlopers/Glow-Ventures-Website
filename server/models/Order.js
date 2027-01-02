const mongoose = require("mongoose");

/*
|--------------------------------------------------------------------------
| Pricing Option Snapshot Schema
|--------------------------------------------------------------------------
|
| Stores the exact pricing option configuration used when the order
| was created. This prevents future admin pricing changes from
| modifying historical orders.
|
*/

const selectedOptionSnapshotSchema = new mongoose.Schema(
  {
    id: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },

    name: {
      type: String,
      required: true,
      trim: true,
    },

    description: {
      type: String,
      default: "",
      trim: true,
    },

    price: {
      type: Number,
      required: true,
      min: 0,
    },

    unit: {
      type: String,
      default: "",
      trim: true,
    },

    group: {
      type: String,
      default: "",
      trim: true,
    },

    quantity: {
      type: Number,
      required: true,
      min: 1,
    },

    minQuantity: {
      type: Number,
      default: 1,
      min: 1,
    },

    maxQuantity: {
      type: Number,
      default: undefined,
      min: 1,
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    _id: false,
  }
);

/*
|--------------------------------------------------------------------------
| Repeatable Pricing Snapshot Schema
|--------------------------------------------------------------------------
|
| Stores the selected pricing configuration for one repeatable item.
|
| Example:
|
| pricingSnapshots: {
|   shoot: {
|     id: "...",
|     name: "Camera",
|     price: 5000,
|     quantity: 1
|   },
|   host: {
|     id: "...",
|     name: "Local Host",
|     price: 2000,
|     quantity: 1
|   }
| }
|
*/

const repeatablePricingSnapshotSchema = new mongoose.Schema(
  {
    id: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },

    name: {
      type: String,
      required: true,
      trim: true,
    },

    description: {
      type: String,
      default: "",
      trim: true,
    },

    price: {
      type: Number,
      required: true,
      min: 0,
    },

    unit: {
      type: String,
      default: "",
      trim: true,
    },

    group: {
      type: String,
      default: "",
      trim: true,
    },

    quantity: {
      type: Number,
      required: true,
      min: 1,
    },

    minQuantity: {
      type: Number,
      default: 1,
      min: 1,
    },

    maxQuantity: {
      type: Number,
      default: undefined,
      min: 1,
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    _id: false,
  }
);

/*
|--------------------------------------------------------------------------
| Repeatable Group Item Snapshot Schema
|--------------------------------------------------------------------------
|
| Stores one repeated configuration.
|
| Example:
|
| {
|   pricingOptions: {
|     shoot: "optionId",
|     drone: "optionId",
|     host: "optionId"
|   },
|
|   pricingQuantities: {
|     shoot: 1,
|     drone: 1,
|     host: 1
|   },
|
|   pricingSnapshots: {
|     shoot: {...},
|     drone: {...},
|     host: {...}
|   },
|
|   fields: {
|     url: "...",
|     requirements: "..."
|   }
| }
|
*/

const repeatableGroupItemSnapshotSchema = new mongoose.Schema(
  {
    pricingOptions: {
      type: Map,
      of: mongoose.Schema.Types.Mixed,
      default: {},
    },

    pricingQuantities: {
      type: Map,
      of: Number,
      default: {},
    },

    pricingSnapshots: {
      type: Map,
      of: repeatablePricingSnapshotSchema,
      default: {},
    },

    fields: {
      type: Map,
      of: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    _id: false,
  }
);

/*
|--------------------------------------------------------------------------
| Repeatable Group Snapshot Schema
|--------------------------------------------------------------------------
|
| Stores the configuration of a repeatable group at the time the
| order was created.
|
| Example:
|
| repeatableGroups: [
|   {
|     name: "reels",
|     label: "Reel",
|     minItems: 1,
|     maxItems: 10,
|     pricingGroups: ["shoot", "drone", "host"],
|     requiredPricingGroups: ["shoot"],
|     items: [...]
|   }
| ]
|
*/

const repeatableGroupSnapshotSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    label: {
      type: String,
      required: true,
      trim: true,
    },

    description: {
      type: String,
      default: "",
      trim: true,
    },

    minItems: {
      type: Number,
      default: 1,
      min: 0,
    },

    maxItems: {
      type: Number,
      default: undefined,
      min: 1,
    },

    /*
    |--------------------------------------------------------------------------
    | Available Pricing Groups
    |--------------------------------------------------------------------------
    |
    | Stores all pricing groups that were available for this repeatable
    | group when the order was created.
    |
    | Example:
    |
    | ["shoot", "drone", "host"]
    |
    */

    pricingGroups: {
      type: [String],
      default: [],
    },

    /*
    |--------------------------------------------------------------------------
    | Required Pricing Groups
    |--------------------------------------------------------------------------
    |
    | Stores which pricing groups were mandatory when the order was
    | created.
    |
    | Example:
    |
    | pricingGroups: ["shoot", "drone", "host"]
    | requiredPricingGroups: ["shoot"]
    |
    | This is important for historical accuracy because an admin may
    | later change which pricing groups are required.
    |
    */

    requiredPricingGroups: {
      type: [String],
      default: [],
    },

    isActive: {
      type: Boolean,
      default: true,
    },

    order: {
      type: Number,
      default: 0,
    },

    items: {
      type: [repeatableGroupItemSnapshotSchema],
      default: [],
    },
  },
  {
    _id: false,
  }
);

const selectedPricingModeSnapshotSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      trim: true,
    },
    label: {
      type: String,
      required: true,
      trim: true,
    },
    unitPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    unit: {
      type: String,
      required: true,
      trim: true,
    },
    itemsPerUnit: {
      type: Number,
      required: true,
      min: 1,
    },
  },
  { _id: false },
);

/*
|--------------------------------------------------------------------------
| Service Snapshot Schema
|--------------------------------------------------------------------------
|
| Stores the complete service configuration used for one order item.
|
| This is intentionally embedded so future changes to the Service
| document do not affect historical orders.
|
*/

const serviceSnapshotSchema = new mongoose.Schema(
  {
    serviceId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },

    name: {
      type: String,
      required: true,
      trim: true,
    },

    supportsDelivery: { type: Boolean, default: undefined },

    slug: {
      type: String,
      default: "",
      trim: true,
    },

    category: {
      type: String,
      required: true,
      trim: true,
    },

    description: {
      type: String,
      default: "",
      trim: true,
    },

    pricingType: {
      type: String,
      enum: ["fixed", "per_unit", "starting_from", "custom"],
      default: "fixed",
    },

    basePrice: {
      type: Number,
      required: true,
      min: 0,
    },

    unit: {
      type: String,
      default: "",
      trim: true,
    },

    minQuantity: {
      type: Number,
      default: 1,
      min: 1,
    },

    maxQuantity: {
      type: Number,
      default: undefined,
      min: 1,
    },

    /*
    |--------------------------------------------------------------------------
    | Backward-compatible single selected option
    |--------------------------------------------------------------------------
    |
    | Existing code may expect serviceSnapshot.selectedOption.
    | Keep it while selectedOptions remains the complete source.
    |
    */

    selectedOption: {
      type: selectedOptionSnapshotSchema,
      default: null,
    },

    /*
    |--------------------------------------------------------------------------
    | Complete selected pricing options
    |--------------------------------------------------------------------------
    |
    | Supports:
    |
    | 1. Normal pricing
    | 2. Grouped pricing
    | 3. Multiple selected pricing options
    |
    */

    selectedOptions: {
      type: [selectedOptionSnapshotSchema],
      default: [],
    },

    selectedPricingMode: {
      type: selectedPricingModeSnapshotSchema,
      default: undefined,
    },

    /*
    |--------------------------------------------------------------------------
    | Repeatable Groups
    |--------------------------------------------------------------------------
    |
    | Supports repeatable configurations such as:
    |
    | - Reels
    | - Multiple videos
    | - Multiple creatives
    | - Multiple posts
    | - Future repeatable service configurations
    |
    | Example:
    |
    | repeatableGroups: [
    |   {
    |     name: "reels",
    |     label: "Reel",
    |     pricingGroups: ["shoot", "drone", "host"],
    |     requiredPricingGroups: ["shoot"],
    |     items: [
    |       {...},
    |       {...}
    |     ]
    |   }
    | ]
    |
    */

    repeatableGroups: {
      type: [repeatableGroupSnapshotSchema],
      default: [],
    },
  },
  {
    _id: false,
  }
);

/*
|--------------------------------------------------------------------------
| Order Item Schema
|--------------------------------------------------------------------------
|
| One Order can contain multiple services.
|
| Example:
|
| items: [
|   {
|     service: "...",
|     serviceSnapshot: {...},
|     quantity: 1,
|     formData: {...},
|     amount: 8000
|   },
|   {
|     service: "...",
|     serviceSnapshot: {...},
|     quantity: 2,
|     formData: {...},
|     amount: 5000
|   }
| ]
|
*/

// The stable key identifies an output within its order service. This extends the
// existing progress snapshot rather than duplicating output/status state.
const serviceDeliverableProgressSchema = new mongoose.Schema({
  id: { type: String },
  key: { type: String, required: true },
  name: { type: String, required: true, maxlength: 200 },
  status: { type: String, enum: ["pending", "in_progress", "completed"], default: "pending" },
  links: { type: [new mongoose.Schema({
    label: { type: String, trim: true, maxlength: 120, default: "" },
    url: { type: String, required: true, maxlength: 2048, validate: require("../utils/serviceDeliverables").validDeliveryUrl },
  }, { _id: false })], default: [], validate: value => value.length <= 20 },
  notes: { type: String, maxlength: 4000, default: "" },
  // The client's answer to a completed deliverable. Cleared when the team changes its
  // status or links, so a reworked deliverable can be reviewed again.
  review: {
    type: new mongoose.Schema({
      status: { type: String, enum: ["approved", "changes_requested"], required: true },
      note: { type: String, trim: true, maxlength: 2000, default: "" },
      at: { type: Date, required: true },
      by: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    }, { _id: false }),
    default: undefined,
  },
  createdAt: { type: Date, default: null },
  updatedAt: { type: Date, default: null },
  completedAt: { type: Date, default: null },
}, { _id: false });

const serviceProgressSchema = new mongoose.Schema(
  {
    deliveryVersion: { type: Number, default: undefined },
    type: {
      type: String,
      enum: ["time_based", "quantity_based"],
      required: true,
    },

    status: {
      type: String,
      enum: ["pending_start", "in_progress", "completed"],
      default: "pending_start",
    },

    startAt: {
      type: Date,
      default: null,
    },

    scheduledStartAt: {
      type: Date,
      default: null,
    },

    durationDays: {
      type: Number,
      default: null,
      min: 1,
    },

    deliverables: {
      type: [serviceDeliverableProgressSchema],
      default: [],
    },
  },
  {
    _id: false,
  }
);

const couponDiscountSnapshotSchema = new mongoose.Schema(
  {
    scope: { type: String, enum: ["all", "service", "options"], default: "service" },
    discountType: { type: String, enum: ["percentage", "fixed", "combined"], default: "percentage" },
    discountValue: { type: Number, min: 0 },
    optionBreakdown: { type: [new mongoose.Schema({
      key: { type: String, required: true },
      label: { type: String, required: true },
      amount: { type: Number, min: 0, required: true },
      discountAmount: { type: Number, min: 0, required: true },
    }, { _id: false })], default: [] },
    serviceId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },

    serviceName: {
      type: String,
      required: true,
      trim: true,
    },

    discountPercent: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },

    originalAmount: {
      type: Number,
      required: true,
      min: 0,
    },

    eligibleAmount: {
      type: Number,
      required: true,
      min: 0,
    },

    discountAmount: {
      type: Number,
      required: true,
      min: 0,
    },

    discountedAmount: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  { _id: false },
);

const couponSnapshotSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },

    serviceBreakdown: {
      type: [couponDiscountSnapshotSchema],
      default: [],
    },

    originalSubtotal: {
      type: Number,
      required: true,
      min: 0,
    },

    discountTotal: {
      type: Number,
      required: true,
      min: 0,
    },

    taxableSubtotal: {
      type: Number,
      required: true,
      min: 0,
    },

    gstRate: {
      type: Number,
      required: true,
      min: 0,
    },

    gstAmount: {
      type: Number,
      required: true,
      min: 0,
    },

    finalTotal: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  { _id: false },
);

const orderItemSchema = new mongoose.Schema(
  {
    delivery: {
      type: new mongoose.Schema({
        url: { type: String, trim: true, maxlength: 2048, default: "" },
        updatedAt: { type: Date, required: true },
        updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
      }, { _id: false }),
      default: undefined,
    },
    service: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Service",
      required: true,
    },

    serviceSnapshot: {
      type: serviceSnapshotSchema,
      required: true,
    },

    /*
    |--------------------------------------------------------------------------
    | Quantity
    |--------------------------------------------------------------------------
    |
    | For normal services this is the selected service quantity.
    |
    | For grouped pricing, the controller stores 1 here because
    | each pricing option has its own quantity inside the snapshot.
    |
    */

    quantity: {
      type: Number,
      default: 1,
      min: 1,
    },

    /*
    |--------------------------------------------------------------------------
    | Dynamic service form data
    |--------------------------------------------------------------------------
    |
    | Supports normal fields as well as repeatable groups.
    |
    | Example:
    |
    | formData: {
    |   reels: [
    |     {
    |       url: "...",
    |       requirements: "..."
    |     },
    |     {
    |       url: "...",
    |       requirements: "..."
    |     }
    |   ]
    | }
    |
    */

    formData: {
      type: Map,
      of: mongoose.Schema.Types.Mixed,
      default: {},
    },

    serviceProgress: {
      type: serviceProgressSchema,
      default: undefined,
    },

    /*
    |--------------------------------------------------------------------------
    | Server-calculated amount for this service
    |--------------------------------------------------------------------------
    */

    amount: {
      type: Number,
      required: true,
      min: 0,
    },

    originalAmount: {
      type: Number,
      default: undefined,
      min: 0,
    },

    discountAmount: {
      type: Number,
      default: 0,
      min: 0,
    },

    couponDiscountPercent: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
  },
  {
    _id: true,
  }
);

/*
|--------------------------------------------------------------------------
| Main Order Schema
|--------------------------------------------------------------------------
*/

const orderSchema = new mongoose.Schema(
  {

    archivedAt: { type: Date, default: null, index: true },
    archivedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    archiveHistory: { type: [new mongoose.Schema({
      action: { type: String, enum: ["archive", "restore"], required: true },
      actor: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
      at: { type: Date, required: true },
      snapshot: { type: mongoose.Schema.Types.Mixed, required: true },
    }, { _id: false })], default: [], select: false },
    orderNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    client: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    /*
    |--------------------------------------------------------------------------
    | MULTI-SERVICE ORDER ITEMS
    |--------------------------------------------------------------------------
    |
    | New orders use this field.
    |
    */

    items: {
      type: [orderItemSchema],
      default: [],
    },

    /*
    |--------------------------------------------------------------------------
    | LEGACY SINGLE-SERVICE FIELDS
    |--------------------------------------------------------------------------
    |
    | These are intentionally retained.
    |
    | Existing orders already stored:
    |
    | - service
    | - serviceSnapshot
    | - quantity
    | - formData
    |
    | Keeping them prevents existing historical orders from breaking.
    |
    | For new multi-service orders these fields contain the first
    | selected service for backward compatibility with existing
    | payment/COD/admin code.
    |
    */

    service: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Service",
      required: true,
    },

    serviceSnapshot: {
      type: serviceSnapshotSchema,
      required: true,
    },

    quantity: {
      type: Number,
      default: 1,
      min: 1,
    },

    formData: {
      type: Map,
      of: mongoose.Schema.Types.Mixed,
      default: {},
    },

    serviceProgress: {
      type: serviceProgressSchema,
      default: undefined,
    },

    /*
    |--------------------------------------------------------------------------
    | Additional requirements
    |--------------------------------------------------------------------------
    */

    additionalRequirements: {
      type: String,
      default: "",
      trim: true,
    },

    /*
    |--------------------------------------------------------------------------
    | Pricing
    |--------------------------------------------------------------------------
    |
    | subtotal = sum of all selected service item amounts
    |
    | gstRate = 18 for online and cheque-with-GST orders
    | other rates come from server payment pricing configuration
    |
    | gstAmount = calculated GST
    |
    | amount = final payable amount
    |
    */

    subtotal: {
      type: Number,
      required: true,
      min: 0,
    },

    originalSubtotal: {
      type: Number,
      default: undefined,
      min: 0,
    },

    discountTotal: {
      type: Number,
      default: 0,
      min: 0,
    },

    couponSnapshots: { type: [couponSnapshotSchema], default: [] },
    couponSnapshot: {
      type: couponSnapshotSchema,
      default: undefined,
    },

    packageSnapshot: {
      type: mongoose.Schema.Types.Mixed,
      default: undefined,
    },

    gstRate: {
      type: Number,
      default: 0,
      min: 0,
    },

    gstAmount: {
      type: Number,
      default: 0,
      min: 0,
    },

    /*
    |--------------------------------------------------------------------------
    | Final server-calculated amount
    |--------------------------------------------------------------------------
    |
    | This remains the final payable amount.
    |
    | Razorpay and COD code can continue using:
    |
    | order.amount
    |
    */

    amount: {
      type: Number,
      required: true,
      min: 0,
    },

    /*
    |--------------------------------------------------------------------------
    | Payment information
    |--------------------------------------------------------------------------
    */

    paymentMethod: {
      type: String,
      enum: ["cod", "online", "cheque", "month_end"],
      required: true,
    },

    chequeType: {
      type: String,
      enum: ["with_gst", "direct_collection"],
      required: function () {
        return this.paymentMethod === "cheque";
      },
      default: undefined,
    },

    monthEndPaymentHistory: {
      type: [{
        from: { type: String, required: true },
        to: { type: String, required: true },
        changedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
        changedAt: { type: Date, required: true },
      }],
      default: undefined,
    },

    paymentStatus: {
      type: String,
      enum: ["pending", "processing", "paid", "failed", "collected"],
      default: "pending",
    },

    /*
    |--------------------------------------------------------------------------
    | Razorpay information
    |--------------------------------------------------------------------------
    */

    razorpayOrderId: {
      type: String,
      default: null,
    },

    submissionKey: { type: String },
    submissionHash: { type: String },
    adCreditApplied: { type: Map, of: Number, default: undefined },
    adCreditIssued: { type: Map, of: Number, default: undefined },
    adCreditTotal: { type: Number, min: 0, default: undefined },
    subtotalBeforeAdCredit: { type: Number, min: 0, default: undefined },
    adCreditReleased: { type: Boolean, default: undefined },

    razorpayPaymentId: {
      type: String,
      default: null,
    },

    razorpaySignature: {
      type: String,
      default: null,
    },

    /*
    |--------------------------------------------------------------------------
    | COD information
    |--------------------------------------------------------------------------
    */

    codPin: {
      type: String,
      default: null,
    },

    codPinEmployee: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },

    codPinStatus: {
      type: String,
      enum: [
        "not_generated",
        "active",
        "verified",
        "used",
        "expired",
        "disabled",
        "locked",
      ],
      default: "not_generated",
    },

    /*
    |--------------------------------------------------------------------------
    | When the admin generated the COD PIN
    |--------------------------------------------------------------------------
    */

    codPinGeneratedAt: {
      type: Date,
      default: null,
    },

    codPinAttempts: { type: Number, default: 0, min: 0 },

    /*
    |--------------------------------------------------------------------------
    | When the client successfully verified the COD PIN
    |--------------------------------------------------------------------------
    */

    codPinVerifiedAt: {
      type: Date,
      default: null,
    },
    codPinVerifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },

    /*
    |--------------------------------------------------------------------------
    | When COD payment was successfully collected
    |--------------------------------------------------------------------------
    */

    codCollectedAt: {
      type: Date,
      default: null,
    },

    /*
    |--------------------------------------------------------------------------
    | Order workflow status
    |--------------------------------------------------------------------------
    */

    fulfillmentHistory: {
      type: [new mongoose.Schema({
        actor: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
        at: { type: Date, required: true },
        itemId: String, deliverableKey: String,
        review: { type: String, enum: ["approved", "changes_requested"], default: undefined },
        fromStatus: String, toStatus: String,
        orderStatusBefore: String, orderStatusAfter: String,
        changedFields: [String],
      }, { _id: false })], default: [], select: false,
    },

    statusHistory: { type: [new mongoose.Schema({
      previousStatus: { type: String, required: true },
      newStatus: { type: String, required: true },
      changedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
      changedAt: { type: Date, required: true },
      source: { type: String, enum: ["manual", "deliverable"], default: "manual" },
    }, { _id: false })], default: [] },

    orderStatus: {
      type: String,
      enum: [
        "pending",
        "processing",
        "in_progress",
        "on_hold",
        "completed",
        "cancelled",
      ],
      default: "pending",
    },

    deliveryLink: {
      type: String,
      trim: true,
      default: "",
      validate: {
        validator: (value) => !value || /^https?:\/\/\S+$/i.test(value),
        message: "Delivery link must be a valid HTTP or HTTPS URL.",
      },
    },

    invoice: {
      url: {
        type: String,
        trim: true,
        default: "",
        validate: {
          validator: (value) => !value || /^https?:\/\/\S+$/i.test(value),
          message: "Invoice URL must be a valid HTTP or HTTPS URL.",
        },
      },
      type: {
        type: String,
        enum: ["link"],
        default: "link",
      },
      name: {
        type: String,
        trim: true,
        default: "",
      },
      uploadedAt: {
        type: Date,
        default: null,
      },
    },

    /*
    |--------------------------------------------------------------------------
    | Admin notes
    |--------------------------------------------------------------------------
    */

    notes: {
      type: String,
      default: "",
      trim: true,
    },

    /*
    |--------------------------------------------------------------------------
    | Team workspace: who is on the order, when it is due, and what changed
    |--------------------------------------------------------------------------
    | Staff-only. The client order endpoints never return these fields.
    */

    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true },
    // The admin who placed the order for the client, when the client didn't place it themselves.
    placedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    dueDate: { type: Date, default: null },
    // Changes the status and payment histories don't already record. Appended with $push
    // (utils/orderActivity.js) and capped, so it never needs loading to write.
    activity: {
      type: [new mongoose.Schema({
        type: { type: String, required: true, enum: ["payment_status", "delivery_link", "invoice", "notes", "assigned", "due_date"] },
        actor: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
        at: { type: Date, required: true },
        details: { type: mongoose.Schema.Types.Mixed, default: undefined },
      }, { _id: false })],
      default: [],
      select: false,
    },
  },
  {
    timestamps: true,
  }
);

orderSchema.index({ submissionKey: 1 }, { unique: true, sparse: true });
// A client's own orders, newest first: their dashboard and order list ask for this on every visit.
orderSchema.index({ client: 1, createdAt: -1 });
// The team's live list and the figures, newest first, without archived orders.
orderSchema.index({ archivedAt: 1, createdAt: -1 });
module.exports = mongoose.model("Order", orderSchema);
