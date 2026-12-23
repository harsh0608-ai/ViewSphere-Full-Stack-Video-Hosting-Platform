import {Router} from "express";
import {verifyJWT} from "../middlewares/auth.js";
import {createTweet, deleteTweet, getUserTweets, updateTweet} from "../controllers/tweet.js";

const router = Router();
// Tweet changes require authentication.
router.use(verifyJWT);
// Create tweets, read a user's tweets, update, or delete one tweet.
router.route("/").post(createTweet);
router.route("/user/:userId").get(getUserTweets);
router.route("/:tweetId").patch(updateTweet).delete(deleteTweet);
export default router;
