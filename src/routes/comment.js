import {Router} from "express";
import {verifyJWT} from "../middlewares/auth.js";
import {getVideoComments, addComment, updateComment, deleteComment} from "../controllers/comment.js";

const router = Router();
// Comments require authentication for reading and writing in this route structure.
router.use(verifyJWT);
// Comment list/add and comment update/delete use separate route patterns.
router.route("/:videoId").get(getVideoComments).post(addComment);
router.route("/c/:commentId").patch(updateComment).delete(deleteComment);
export default router;
