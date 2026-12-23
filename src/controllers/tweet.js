import mongoose from "mongoose";
import {asyncHandler} from "../utils/asyncHandler.js";
import {ApiError} from "../utils/ApiError.js";
import {ApiResponse} from "../utils/ApiResponse.js";
import {Tweet} from "../models/tweet.js";
import {Like} from "../models/like.js";

const createTweet = asyncHandler(async (req, res) => {
    // Save the tweet text and authenticated user id.
    const {content} = req.body;
    if (!content?.trim()) throw new ApiError(400, "Tweet content is required");
    const tweet = await Tweet.create({content: content.trim(), owner: req.user._id});
    return res.status(201).json(new ApiResponse(201, tweet, "Tweet created successfully"));
});

const getUserTweets = asyncHandler(async (req, res) => {
    // Read tweets for a user and sort the newest ones first.
    const {userId} = req.params;
    if (!mongoose.isValidObjectId(userId)) throw new ApiError(400, "Invalid user id");
    const tweets = await Tweet.find({owner: userId}).populate("owner", "username fullName avatar").sort({createdAt: -1});
    return res.status(200).json(new ApiResponse(200, tweets, "Tweets fetched successfully"));
});

const updateTweet = asyncHandler(async (req, res) => {
    // Verify ownership before changing tweet content.
    const {tweetId} = req.params;
    const {content} = req.body;
    if (!mongoose.isValidObjectId(tweetId)) throw new ApiError(400, "Invalid tweet id");
    if (!content?.trim()) throw new ApiError(400, "Tweet content is required");
    const tweet = await Tweet.findById(tweetId);
    if (!tweet) throw new ApiError(404, "Tweet does not exist");
    if (tweet.owner.toString() !== req.user._id.toString() && req.user.role !== "admin") {
        throw new ApiError(403, "You can only update your own tweets");
    }
    tweet.content = content.trim();
    await tweet.save();
    return res.status(200).json(new ApiResponse(200, tweet, "Tweet updated successfully"));
});

const deleteTweet = asyncHandler(async (req, res) => {
    // Delete tweet reactions first, then remove the tweet document.
    const {tweetId} = req.params;
    if (!mongoose.isValidObjectId(tweetId)) throw new ApiError(400, "Invalid tweet id");
    const tweet = await Tweet.findById(tweetId);
    if (!tweet) throw new ApiError(404, "Tweet does not exist");
    if (tweet.owner.toString() !== req.user._id.toString() && req.user.role !== "admin") {
        throw new ApiError(403, "You can only delete your own tweets");
    }
    await Like.deleteMany({tweet: tweetId});
    await Tweet.findByIdAndDelete(tweetId);
    return res.status(200).json(new ApiResponse(200, {}, "Tweet deleted successfully"));
});

export {createTweet, getUserTweets, updateTweet, deleteTweet};
