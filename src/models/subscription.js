import mongoose,{Schema} from "mongoose";

const subscriptionSchema=new Schema({
    // subscriber follows channel; both fields are directed relationship references.
        subscriber:{
            type:Schema.Types.ObjectId,
            ref:"User"
        },
        channel:{
            type:Schema.Types.ObjectId,
            ref:"User"
        }
},
{timestamps:true});

subscriptionSchema.index({subscriber: 1, channel: 1}, {unique: true});
// The channel index helps count and list subscribers efficiently.
subscriptionSchema.index({channel: 1});

export const Subscription= mongoose.model("Subscription",subscriptionSchema);