import mongoose from "mongoose";
import {asyncHandler} from "../utils/asyncHandler.js";
import {ApiError} from "../utils/ApiError.js";
import {ApiResponse} from "../utils/ApiResponse.js";
import {Video} from "../models/video.js";
import {User} from "../models/user.js";
import {uploadOnCloudinary, deleteFromCloudinary} from "../utils/cloudinary.js";
import {Comment} from "../models/comment.js";
import {Like} from "../models/like.js";
import {Playlist} from "../models/playlist.js";

const publishAVideo = asyncHandler(async (req, res) => {
    // Read video details and validate the two required uploaded files.
    const {title, description} = req.body;
    if (!title?.trim()) throw new ApiError(400, "Title is required");

    const videoLocalPath = req.files?.videoFile?.[0]?.path;
    const thumbnailLocalPath = req.files?.thumbnail?.[0]?.path;
    if (!videoLocalPath) throw new ApiError(400, "Video file is required");
    if (!thumbnailLocalPath) throw new ApiError(400, "Thumbnail is required");

    const videoUpload = await uploadOnCloudinary(videoLocalPath);
    if (!videoUpload?.url) throw new ApiError(500, "Failed to upload video");

    const thumbnailUpload = await uploadOnCloudinary(thumbnailLocalPath);
    if (!thumbnailUpload?.url) {
        await deleteFromCloudinary(videoUpload.url, "video");
        throw new ApiError(500, "Failed to upload thumbnail");
    }

    try {
        // Save only Cloudinary URLs and media metadata in MongoDB.
        const video = await Video.create({
            videoFile: videoUpload.url,
            thumbnail: thumbnailUpload.url,
            title: title.trim(),
            description: description?.trim() || "",
            duration: videoUpload.duration || 0,
            owner: req.user._id,
            isPublished: true
        });
        return res.status(201).json(new ApiResponse(201, video, "Video published successfully"));
    } catch (error) {
        await deleteFromCloudinary(videoUpload.url, "video");
        await deleteFromCloudinary(thumbnailUpload.url, "image");
        throw new ApiError(500, "Failed to create video record");
    }
});

const getAllVideos = asyncHandler(async (req, res) => {
    // Build filters for published videos, owner, search text, sorting, and pagination.
    const page = Math.max(parseInt(req.query.page || "1"), 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit || "10"), 1), 50);
    const query = {isPublished: true};
    if (req.query.userId) {
        if (!mongoose.isValidObjectId(req.query.userId)) throw new ApiError(400, "Invalid user id");
        query.owner = req.query.userId;
    }
    if (req.query.query?.trim()) {
        query.$text = {$search: req.query.query.trim()};
    }

    const sort = req.query.sortBy
        ? {[req.query.sortBy]: req.query.sortType === "asc" ? 1 : -1}
        : {createdAt: -1};

    const aggregate = Video.aggregate([
        {$match: query},
        {$lookup: {from: "users", localField: "owner", foreignField: "_id", as: "owner", pipeline: [{$project: {username: 1, fullName: 1, avatar: 1}}]}},
        {$addFields: {owner: {$first: "$owner"}}},
        {$sort: sort}
    ]);
    const options = {page, limit};
    const videos = await Video.aggregatePaginate(aggregate, options);
    return res.status(200).json(new ApiResponse(200, videos, "Videos fetched successfully"));
});

const getVideoById = asyncHandler(async (req, res) => {
    // Validate the id, load the video, and increase its view count.
    const {videoId} = req.params;
    if (!mongoose.isValidObjectId(videoId)) throw new ApiError(400, "Invalid video id");

    const video = await Video.findOne({_id: videoId, isPublished: true})
        .populate("owner", "username fullName avatar");
    if (!video) throw new ApiError(404, "Video does not exist");

    await Video.findByIdAndUpdate(videoId, {$inc: {views: 1}});
    if (req.user?._id) {
        // $addToSet prevents duplicate video ids in the user's watch history.
        await User.findByIdAndUpdate(req.user._id, {$addToSet: {watchHistory: videoId}});
    }
    return res.status(200).json(new ApiResponse(200, video, "Video fetched successfully"));
});

const updateVideo = asyncHandler(async (req, res) => {
    // Verify ownership before allowing title or description changes.
    const {videoId} = req.params;
    if (!mongoose.isValidObjectId(videoId)) throw new ApiError(400, "Invalid video id");
    const video = await Video.findById(videoId);
    if (!video) throw new ApiError(404, "Video does not exist");
    if (video.owner.toString() !== req.user._id.toString() && req.user.role !== "admin") {
        throw new ApiError(403, "You can only update your own videos");
    }

    const {title, description} = req.body;
    if (title !== undefined) video.title = title.trim();
    if (description !== undefined) video.description = description.trim();
    if (req.file?.path) {
        const thumbnailUpload = await uploadOnCloudinary(req.file.path);
        if (!thumbnailUpload?.url) throw new ApiError(500, "Failed to upload thumbnail");
        await deleteFromCloudinary(video.thumbnail, "image");
        video.thumbnail = thumbnailUpload.url;
    }
    await video.save();
    return res.status(200).json(new ApiResponse(200, video, "Video updated successfully"));
});

const updateVideoThumbnail = asyncHandler(async (req, res) => {
    // Replace a thumbnail only if the authenticated user owns the video or is an admin.
    const {videoId} = req.params;
    if (!mongoose.isValidObjectId(videoId)) throw new ApiError(400, "Invalid video id");
    const video = await Video.findById(videoId);
    if (!video) throw new ApiError(404, "Video does not exist");
    if (video.owner.toString() !== req.user._id.toString() && req.user.role !== "admin") {
        throw new ApiError(403, "You can only update your own videos");
    }
    const thumbnailLocalPath = req.file?.path;
    if (!thumbnailLocalPath) throw new ApiError(400, "Thumbnail is required");
    const thumbnailUpload = await uploadOnCloudinary(thumbnailLocalPath);
    if (!thumbnailUpload?.url) throw new ApiError(500, "Failed to upload thumbnail");
    await deleteFromCloudinary(video.thumbnail, "image");
    video.thumbnail = thumbnailUpload.url;
    await video.save();
    return res.status(200).json(new ApiResponse(200, video, "Thumbnail updated successfully"));
});

const deleteVideo = asyncHandler(async (req, res) => {
    // Delete Cloudinary media and remove references stored in MongoDB.
    const {videoId} = req.params;
    if (!mongoose.isValidObjectId(videoId)) throw new ApiError(400, "Invalid video id");
    const video = await Video.findById(videoId);
    if (!video) throw new ApiError(404, "Video does not exist");
    if (video.owner.toString() !== req.user._id.toString() && req.user.role !== "admin") {
        throw new ApiError(403, "You can only delete your own videos");
    }
    await deleteFromCloudinary(video.videoFile, "video");
    await deleteFromCloudinary(video.thumbnail, "image");
    await Video.findByIdAndDelete(videoId);
    await User.updateMany({}, {$pull: {watchHistory: videoId}});
    await Comment.deleteMany({video: videoId});
    await Like.deleteMany({video: videoId});
    await Playlist.updateMany({}, {$pull: {videos: videoId}});
    return res.status(200).json(new ApiResponse(200, {}, "Video deleted successfully"));
});

const togglePublishStatus = asyncHandler(async (req, res) => {
    // Switch published status while preserving ownership authorization.
    const {videoId} = req.params;
    if (!mongoose.isValidObjectId(videoId)) throw new ApiError(400, "Invalid video id");
    const video = await Video.findById(videoId);
    if (!video) throw new ApiError(404, "Video does not exist");
    if (video.owner.toString() !== req.user._id.toString() && req.user.role !== "admin") {
        throw new ApiError(403, "You can only change publish status for your own videos");
    }
    video.isPublished = !video.isPublished;
    await video.save();
    return res.status(200).json(new ApiResponse(200, video, "Publish status updated successfully"));
});

export {publishAVideo, getAllVideos, getVideoById, updateVideo, updateVideoThumbnail, deleteVideo, togglePublishStatus};
