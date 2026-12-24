const mongoose = require("mongoose");
const { validDeliveryUrl } = require("../utils/serviceDeliverables");

// A message on an order between the client and the team. Files are shared as links
// (Google Drive, Dropbox and so on), so nothing is uploaded or stored here.
const orderMessageSchema = new mongoose.Schema({
  order: { type: mongoose.Schema.Types.ObjectId, ref: "Order", required: true },
  // The order's client, kept here so the client's bell can find team replies quickly.
  client: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  author: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  fromTeam: { type: Boolean, required: true },
  body: { type: String, trim: true, maxlength: 4000, default: "" },
  links: {
    type: [new mongoose.Schema({
      label: { type: String, trim: true, maxlength: 120, default: "" },
      url: { type: String, required: true, maxlength: 2048, validate: validDeliveryUrl },
    }, { _id: false })],
    default: [],
    validate: (value) => value.length <= 5,
  },
}, { timestamps: { createdAt: true, updatedAt: false } });

orderMessageSchema.index({ order: 1, createdAt: -1 });
orderMessageSchema.index({ client: 1, fromTeam: 1, createdAt: -1 });
orderMessageSchema.index({ fromTeam: 1, createdAt: -1 });
orderMessageSchema.index({ author: 1, createdAt: -1 });

module.exports = mongoose.model("OrderMessage", orderMessageSchema);
