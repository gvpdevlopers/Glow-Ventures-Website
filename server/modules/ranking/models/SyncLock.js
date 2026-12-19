import mongoose from '../db/mongoose.js'
const schema=new mongoose.Schema({_id:{type:String,required:true},owner:{type:String,required:true},expiresAt:{type:Date,required:true}},{versionKey:false})
export default mongoose.model('SyncLock',schema)
