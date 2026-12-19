import mongoose from './db/mongoose.js';

// Relay's own role for people who work requests at edit level: "team" or
// "senior". It only changes how their actions are labelled. Admin is not
// stored here: whoever has Relay Desk at manage in Glow Hub is an admin.
const profileSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  role: { type: String, enum: ['team', 'senior'], default: 'team' },
}, { timestamps: true, versionKey: false });
export const RelayProfile = mongoose.model('RelayProfile', profileSchema);
