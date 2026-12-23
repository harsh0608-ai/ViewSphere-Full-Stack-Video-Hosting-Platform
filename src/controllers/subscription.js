import mongoose from "mongoose";
import {asyncHandler} from "../utils/asyncHandler.js";
import {ApiError} from "../utils/ApiError.js";
import {ApiResponse} from "../utils/ApiResponse.js";
import {Subscription} from "../models/subscription.js";
import {User} from "../models/user.js";

const toggleSubscription = asyncHandler(async (req, res) => {
    // Delete an existing relationship to unsubscribe or create it to subscribe.
    const {channelId} = req.params;
    if (!mongoose.isValidObjectId(channelId)) throw new ApiError(400, "Invalid channel id");
    if (channelId === req.user._id.toString()) throw new ApiError(400, "You cannot subscribe to yourself");
    if (!await User.exists({_id: channelId})) throw new ApiError(404, "Channel does not exist");

    const existingSubscription = await Subscription.findOne({
        subscriber: req.user._id,
        channel: channelId
    });
    if (existingSubscription) {
        await Subscription.findByIdAndDelete(existingSubscription._id);
        return res.status(200).json(new ApiResponse(200, {subscribed: false}, "Channel unsubscribed successfully"));
    }

    await Subscription.create({subscriber: req.user._id, channel: channelId});
    return res.status(200).json(new ApiResponse(200, {subscribed: true}, "Channel subscribed successfully"));
});

const getUserChannelSubscribers = asyncHandler(async (req, res) => {
    // Populate subscriber user details from each subscription row.
    const {channelId} = req.params;
    if (!mongoose.isValidObjectId(channelId)) throw new ApiError(400, "Invalid channel id");
    const subscribers = await Subscription.find({channel: channelId})
        .populate("subscriber", "username fullName avatar")
        .sort({createdAt: -1});
    return res.status(200).json(new ApiResponse(200, subscribers, "Subscribers fetched successfully"));
});

const getSubscribedChannels = asyncHandler(async (req, res) => {
    // Get channels linked to the requested subscriber id.
    const {subscriberId} = req.params;
    if (!mongoose.isValidObjectId(subscriberId)) throw new ApiError(400, "Invalid subscriber id");
    if (subscriberId !== req.user._id.toString() && req.user.role !== "admin") {
        throw new ApiError(403, "You can only view your own subscriptions");
    }
    const channels = await Subscription.find({subscriber: subscriberId})
        .populate("channel", "username fullName avatar")
        .sort({createdAt: -1});
    return res.status(200).json(new ApiResponse(200, channels, "Subscribed channels fetched successfully"));
});

export {toggleSubscription, getUserChannelSubscribers, getSubscribedChannels};
