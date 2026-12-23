import {Router} from "express";
import {upload} from "../middlewares/multer.js";
import {verifyJWT} from "../middlewares/auth.js";
import {
    publishAVideo,
    getAllVideos,
    getVideoById,
    updateVideo,
    updateVideoThumbnail,
    deleteVideo,
    togglePublishStatus
} from "../controllers/video.js";

const router = Router();
// Apply authentication to every video route.
router.use(verifyJWT);

router.route("/").get(getAllVideos).post(
    upload.fields([
        {name: "videoFile", maxCount: 1},
        {name: "thumbnail", maxCount: 1}
    ]),
    publishAVideo
);
// Get, update, or delete one video by MongoDB id.
router.route("/:videoId").get(getVideoById).patch(upload.single("thumbnail"), updateVideo).delete(deleteVideo);
// Toggle whether a video is visible to public viewers.
router.route("/toggle/publish/:videoId").patch(togglePublishStatus);

export default router;
