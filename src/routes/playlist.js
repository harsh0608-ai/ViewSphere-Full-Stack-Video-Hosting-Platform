import {Router} from "express";
import {verifyJWT} from "../middlewares/auth.js";
import {
    createPlaylist,
    getUserPlaylists,
    getPlaylistById,
    updatePlaylist,
    deletePlaylist,
    addVideoToPlaylist,
    removeVideoFromPlaylist
} from "../controllers/playlist.js";

const router = Router();
// Playlist operations are authenticated.
router.use(verifyJWT);
// Create a playlist or read/update/delete a specific playlist.
router.route("/").post(createPlaylist);
router.route("/:playlistId").get(getPlaylistById).patch(updatePlaylist).delete(deletePlaylist);
router.route("/add/:videoId/:playlistId").patch(addVideoToPlaylist);
router.route("/remove/:videoId/:playlistId").patch(removeVideoFromPlaylist);
router.route("/user/:userId").get(getUserPlaylists);
export default router;
