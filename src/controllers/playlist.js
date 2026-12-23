import mongoose from "mongoose";
import {asyncHandler} from "../utils/asyncHandler.js";
import {ApiError} from "../utils/ApiError.js";
import {ApiResponse} from "../utils/ApiResponse.js";
import {Playlist} from "../models/playlist.js";
import {Video} from "../models/video.js";

const createPlaylist = asyncHandler(async (req, res) => {
    // The authenticated user becomes the playlist owner.
    const {name, description} = req.body;
    if (!name?.trim()) throw new ApiError(400, "Playlist name is required");
    const playlist = await Playlist.create({
        name: name.trim(),
        description: description?.trim() || "",
        owner: req.user._id
    });
    return res.status(201).json(new ApiResponse(201, playlist, "Playlist created successfully"));
});

const getUserPlaylists = asyncHandler(async (req, res) => {
    // Find every playlist owned by the requested user.
    const {userId} = req.params;
    if (!mongoose.isValidObjectId(userId)) throw new ApiError(400, "Invalid user id");
    const playlists = await Playlist.find({owner: userId}).populate("owner", "username fullName avatar").sort({createdAt: -1});
    return res.status(200).json(new ApiResponse(200, playlists, "Playlists fetched successfully"));
});

const getPlaylistById = asyncHandler(async (req, res) => {
    // Populate owner and video details for a complete playlist response.
    const {playlistId} = req.params;
    if (!mongoose.isValidObjectId(playlistId)) throw new ApiError(400, "Invalid playlist id");
    const playlist = await Playlist.findById(playlistId)
        .populate("owner", "username fullName avatar")
        .populate("videos");
    if (!playlist) throw new ApiError(404, "Playlist does not exist");
    return res.status(200).json(new ApiResponse(200, playlist, "Playlist fetched successfully"));
});

const updatePlaylist = asyncHandler(async (req, res) => {
    // Update only name and description after verifying ownership.
    const {playlistId} = req.params;
    if (!mongoose.isValidObjectId(playlistId)) throw new ApiError(400, "Invalid playlist id");
    const playlist = await Playlist.findById(playlistId);
    if (!playlist) throw new ApiError(404, "Playlist does not exist");
    if (playlist.owner.toString() !== req.user._id.toString() && req.user.role !== "admin") {
        throw new ApiError(403, "You can only update your own playlists");
    }
    const {name, description} = req.body;
    if (name !== undefined) playlist.name = name.trim();
    if (description !== undefined) playlist.description = description.trim();
    await playlist.save();
    return res.status(200).json(new ApiResponse(200, playlist, "Playlist updated successfully"));
});

const deletePlaylist = asyncHandler(async (req, res) => {
    // Delete the playlist document after verifying ownership.
    const {playlistId} = req.params;
    if (!mongoose.isValidObjectId(playlistId)) throw new ApiError(400, "Invalid playlist id");
    const playlist = await Playlist.findById(playlistId);
    if (!playlist) throw new ApiError(404, "Playlist does not exist");
    if (playlist.owner.toString() !== req.user._id.toString() && req.user.role !== "admin") {
        throw new ApiError(403, "You can only delete your own playlists");
    }
    await Playlist.findByIdAndDelete(playlistId);
    return res.status(200).json(new ApiResponse(200, {}, "Playlist deleted successfully"));
});

const addVideoToPlaylist = asyncHandler(async (req, res) => {
    // $addToSet prevents the same video id from appearing twice.
    const {playlistId, videoId} = req.params;
    if (!mongoose.isValidObjectId(playlistId) || !mongoose.isValidObjectId(videoId)) {
        throw new ApiError(400, "Invalid playlist or video id");
    }
    const playlist = await Playlist.findById(playlistId);
    if (!playlist) throw new ApiError(404, "Playlist does not exist");
    if (playlist.owner.toString() !== req.user._id.toString() && req.user.role !== "admin") {
        throw new ApiError(403, "You can only modify your own playlists");
    }
    if (!await Video.exists({_id: videoId})) throw new ApiError(404, "Video does not exist");
    await Playlist.findByIdAndUpdate(playlistId, {$addToSet: {videos: videoId}});
    return res.status(200).json(new ApiResponse(200, {}, "Video added to playlist"));
});

const removeVideoFromPlaylist = asyncHandler(async (req, res) => {
    // $pull removes matching video ids from the playlist.
    const {playlistId, videoId} = req.params;
    if (!mongoose.isValidObjectId(playlistId) || !mongoose.isValidObjectId(videoId)) {
        throw new ApiError(400, "Invalid playlist or video id");
    }
    const playlist = await Playlist.findById(playlistId);
    if (!playlist) throw new ApiError(404, "Playlist does not exist");
    if (playlist.owner.toString() !== req.user._id.toString() && req.user.role !== "admin") {
        throw new ApiError(403, "You can only modify your own playlists");
    }
    await Playlist.findByIdAndUpdate(playlistId, {$pull: {videos: videoId}});
    return res.status(200).json(new ApiResponse(200, {}, "Video removed from playlist"));
});

export {createPlaylist, getUserPlaylists, getPlaylistById, updatePlaylist, deletePlaylist, addVideoToPlaylist, removeVideoFromPlaylist};
