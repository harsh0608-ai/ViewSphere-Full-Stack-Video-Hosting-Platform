import mongoose, {Schema} from "mongoose";

const tweetSchema = new Schema({
    // Tweet content is linked to the user who created it.
    content: {
        type: String,
        required: true,
        trim: true
    },
    owner: {
        type: Schema.Types.ObjectId,
        ref: "User",
        required: true
    }
}, {timestamps: true});

export const Tweet = mongoose.model("Tweet", tweetSchema);
