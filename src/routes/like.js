import {Router} from "express";
import {verifyJWT} from "../middlewares/auth.js";
import {toggleVideoLike, toggleCommentLike, toggleTweetLike, getLikedVideos} from "../controllers/like.js";

const router = Router();
// All like actions require the logged-in user id.
router.use(verifyJWT);
// The toggle endpoints add or remove the authenticated user's reaction.
router.route("/toggle/v/:videoId").post(toggleVideoLike);
router.route("/toggle/c/:commentId").post(toggleCommentLike);
router.route("/toggle/t/:tweetId").post(toggleTweetLike);
router.route("/videos").get(getLikedVideos);
export default router;
