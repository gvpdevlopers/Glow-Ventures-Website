// Ranking keeps its own Mongoose instance, so its models live on the Ranking
// database (MONGODB_URI_RANKING) and never on the hub's core connection.
import mongoose from 'mongoose'

const rankingMongoose = new mongoose.Mongoose()
rankingMongoose.set('strictQuery', true)

export default rankingMongoose
