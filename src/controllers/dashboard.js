import mongoose from "mongoose";
import {asyncHandler} from "../utils/asyncHandler.js";
import {ApiResponse} from "../utils/ApiResponse.js";
import {Video} from "../models/video.js";
import {Subscription} from "../models/subscription.js";
import {Like} from "../models/like.js";

const getChannelStats = asyncHandler(async (req, res) => {
    // Gather all channel metrics in parallel for a faster dashboard response.
    const channelId = new mongoose.Types.ObjectId(req.user._id);
    const videoIds = await Video.find({owner: channelId}).distinct("_id");
    const [videos, subscriberCount, likeCount, viewStats] = await Promise.all([
        Video.countDocuments({owner: channelId}),
        Subscription.countDocuments({channel: channelId}),
        Like.countDocuments({video: {$in: videoIds}}),
        Video.aggregate([
            {$match: {owner: channelId}},
            {$group: {_id: null, totalViews: {$sum: "$views"}}}
        ])
    ]);
    const stats = {
        totalVideos: videos,
        totalSubscribers: subscriberCount,
        totalLikes: likeCount,
        totalViews: viewStats[0]?.totalViews || 0
    };
    return res.status(200).json(new ApiResponse(200, stats, "Channel stats fetched successfully"));
});

const getChannelVideos = asyncHandler(async (req, res) => {
    // Return every video uploaded by the authenticated channel.
    const videos = await Video.find({owner: req.user._id})
        .populate("owner", "username fullName avatar")
        .sort({createdAt: -1});
    return res.status(200).json(new ApiResponse(200, videos, "Channel videos fetched successfully"));
});

export {getChannelStats, getChannelVideos};
