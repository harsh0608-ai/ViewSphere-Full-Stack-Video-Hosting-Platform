import mongoose from "mongoose";
import {asyncHandler} from "../utils/asyncHandler.js";
import {ApiError} from "../utils/ApiError.js";
import {ApiResponse} from "../utils/ApiResponse.js";
import {Comment} from "../models/comment.js";
import {Video} from "../models/video.js";
import {Like} from "../models/like.js";

const getVideoComments = asyncHandler(async (req, res) => {
    // Validate the video id and calculate a paginated comment list.
    const {videoId} = req.params;
    if (!mongoose.isValidObjectId(videoId)) throw new ApiError(400, "Invalid video id");
    const page = Math.max(parseInt(req.query.page || "1"), 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit || "10"), 1), 50);
    const comments = await Comment.find({video: videoId})
        .populate("owner", "username fullName avatar")
        .sort({createdAt: -1})
        .skip((page - 1) * limit)
        .limit(limit);
    const totalComments = await Comment.countDocuments({video: videoId});
    return res.status(200).json(new ApiResponse(200, {
        comments,
        totalComments,
        page,
        totalPages: Math.ceil(totalComments / limit)
    }, "Comments fetched successfully"));
});

const addComment = asyncHandler(async (req, res) => {
    // Store the comment with the authenticated user as owner.
    const {videoId} = req.params;
    const {content} = req.body;
    if (!mongoose.isValidObjectId(videoId)) throw new ApiError(400, "Invalid video id");
    if (!content?.trim()) throw new ApiError(400, "Comment content is required");
    if (!await Video.exists({_id: videoId})) throw new ApiError(404, "Video does not exist");
    const comment = await Comment.create({content: content.trim(), video: videoId, owner: req.user._id});
    await comment.populate("owner", "username fullName avatar");
    return res.status(201).json(new ApiResponse(201, comment, "Comment added successfully"));
});

const updateComment = asyncHandler(async (req, res) => {
    // Only the comment owner or an admin may edit it.
    const {commentId} = req.params;
    const {content} = req.body;
    if (!mongoose.isValidObjectId(commentId)) throw new ApiError(400, "Invalid comment id");
    if (!content?.trim()) throw new ApiError(400, "Comment content is required");
    const comment = await Comment.findById(commentId);
    if (!comment) throw new ApiError(404, "Comment does not exist");
    if (comment.owner.toString() !== req.user._id.toString() && req.user.role !== "admin") {
        throw new ApiError(403, "You can only update your own comments");
    }
    comment.content = content.trim();
    await comment.save();
    return res.status(200).json(new ApiResponse(200, comment, "Comment updated successfully"));
});

const deleteComment = asyncHandler(async (req, res) => {
    // Remove the comment and its reaction records.
    const {commentId} = req.params;
    if (!mongoose.isValidObjectId(commentId)) throw new ApiError(400, "Invalid comment id");
    const comment = await Comment.findById(commentId);
    if (!comment) throw new ApiError(404, "Comment does not exist");
    if (comment.owner.toString() !== req.user._id.toString() && req.user.role !== "admin") {
        throw new ApiError(403, "You can only delete your own comments");
    }
    await Like.deleteMany({comment: commentId});
    await Comment.findByIdAndDelete(commentId);
    return res.status(200).json(new ApiResponse(200, {}, "Comment deleted successfully"));
});

export {getVideoComments, addComment, updateComment, deleteComment};
