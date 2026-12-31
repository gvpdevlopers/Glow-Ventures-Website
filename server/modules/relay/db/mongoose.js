// SMM Support's own mongoose instance, so its models live in its own database
// (MONGODB_URI_RELAY) and never on the hub's core connection.
import mongoose from 'mongoose';
const relayMongoose = new mongoose.Mongoose();
relayMongoose.set('strictQuery', true);
export default relayMongoose;
