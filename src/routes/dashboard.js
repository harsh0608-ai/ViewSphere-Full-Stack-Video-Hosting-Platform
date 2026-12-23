import {Router} from "express";
import {verifyJWT} from "../middlewares/auth.js";
import {getChannelStats, getChannelVideos} from "../controllers/dashboard.js";

const router = Router();
// Dashboard metrics are available only to the authenticated channel.
router.use(verifyJWT);
// Dashboard stats aggregate channel data; videos returns that channel's uploads.
router.route("/stats").get(getChannelStats);
router.route("/videos").get(getChannelVideos);
export default router;
