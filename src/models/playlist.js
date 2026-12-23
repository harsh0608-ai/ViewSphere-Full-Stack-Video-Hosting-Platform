import mongoose, {Schema} from "mongoose";

const playlistSchema = new Schema({
    // A playlist groups video references under one authenticated owner.
    name: {
        type: String,
        required: true,
        trim: true
    },
    description: {
        type: String,
        trim: true,
        default: ""
    },
    owner: {
        type: Schema.Types.ObjectId,
        ref: "User",
        required: true
    },
    videos: [{
        type: Schema.Types.ObjectId,
        ref: "Video"
    }],
}, {timestamps: true});

playlistSchema.index({owner: 1, name: 1});
playlistSchema.index({videos: 1});

export const Playlist = mongoose.model("Playlist", playlistSchema);
