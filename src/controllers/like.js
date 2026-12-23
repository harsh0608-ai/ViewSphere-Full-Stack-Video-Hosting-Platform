import mongoose from "mongoose";
import {asyncHandler} from "../utils/asyncHandler.js";
import {ApiError} from "../utils/ApiError.js";
import {ApiResponse} from "../utils/ApiResponse.js";
import {Like} from "../models/like.js";
import {Video} from "../models/video.js";
import {Comment} from "../models/comment.js";
import {Tweet} from "../models/tweet.js";

const toggleLike = asyncHandler(async (req, res) => {
    // One database row represents the logged-in user's reaction to a video.
    const {videoId} = req.params;
    if (!mongoose.isValidObjectId(videoId)) throw new ApiError(400, "Invalid video id");
    if (!await Video.exists({_id: videoId})) throw new ApiError(404, "Video does not exist");

    const existing = await Like.findOne({video: videoId, likedBy: req.user._id});
    if (existing) {
        await Like.findByIdAndDelete(existing._id);
        return res.status(200).json(new ApiResponse(200, {liked: false}, "Like removed successfully"));
    }
    await Like.create({video: videoId, likedBy: req.user._id});
    return res.status(200).json(new ApiResponse(200, {liked: true}, "Video liked successfully"));
});

const toggleCommentLike = asyncHandler(async (req, res) => {
    // Repeating the comment-like action removes the existing like.
    const {commentId} = req.params;
    if (!mongoose.isValidObjectId(commentId)) throw new ApiError(400, "Invalid comment id");
    if (!await Comment.exists({_id: commentId})) throw new ApiError(404, "Comment does not exist");

    const existing = await Like.findOne({comment: commentId, likedBy: req.user._id});
    if (existing) {
        await Like.findByIdAndDelete(existing._id);
        return res.status(200).json(new ApiResponse(200, {liked: false}, "Comment like removed"));
    }
    await Like.create({comment: commentId, likedBy: req.user._id});
    return res.status(200).json(new ApiResponse(200, {liked: true}, "Comment liked"));
});

const toggleTweetLike = asyncHandler(async (req, res) => {
    // Repeating the tweet-like action removes the existing like.
    const {tweetId} = req.params;
    if (!mongoose.isValidObjectId(tweetId)) throw new ApiError(400, "Invalid tweet id");
    if (!await Tweet.exists({_id: tweetId})) throw new ApiError(404, "Tweet does not exist");
    const existing = await Like.findOne({tweet: tweetId, likedBy: req.user._id});
    if (existing) {
        await Like.findByIdAndDelete(existing._id);
        return res.status(200).json(new ApiResponse(200, {liked: false}, "Tweet like removed"));
    }
    await Like.create({tweet: tweetId, likedBy: req.user._id});
    return res.status(200).json(new ApiResponse(200, {liked: true}, "Tweet liked"));
});

const getLikedVideos = asyncHandler(async (req, res) => {
    // Read only like rows belonging to this user and populate video details.
    const likedVideos = await Like.find({likedBy: req.user._id, video: {$ne: null}})
        .populate("video")
        .sort({createdAt: -1});
    return res.status(200).json(new ApiResponse(200, likedVideos.map(item => item.video).filter(Boolean), "Liked videos fetched successfully"));
});

export {toggleLike as toggleVideoLike, toggleCommentLike, toggleTweetLike, getLikedVideos};
