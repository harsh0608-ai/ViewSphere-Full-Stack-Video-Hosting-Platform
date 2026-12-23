import {Router} from "express";
import {verifyJWT} from "../middlewares/auth.js";
import {toggleSubscription, getUserChannelSubscribers, getSubscribedChannels} from "../controllers/subscription.js";

const router = Router();
// Subscription actions require authentication.
router.use(verifyJWT);
// One route handles channel subscription state; the other lists subscribers.
router.route("/c/:channelId").get(getSubscribedChannels).post(toggleSubscription);
router.route("/u/:subscriberId").get(getUserChannelSubscribers);
export default router;
