import mongoose, {Schema} from "mongoose";

const likeSchema = new Schema({
    // One like record identifies an authenticated user and an optional target.
    video: {
        type: Schema.Types.ObjectId,
        ref: "Video"
    },
    comment: {
        type: Schema.Types.ObjectId,
        ref: "Comment"
    },
    tweet: {
        type: Schema.Types.ObjectId,
        ref: "Tweet"
    },
    likedBy: {
        type: Schema.Types.ObjectId,
        ref: "User",
        required: true
    },
}, {timestamps: true});

likeSchema.index({likedBy: 1, video: 1}, {unique: true, sparse: true});
likeSchema.index({likedBy: 1, comment: 1}, {unique: true, sparse: true});
likeSchema.index({likedBy: 1, tweet: 1}, {unique: true, sparse: true});

export const Like = mongoose.model("Like", likeSchema);
