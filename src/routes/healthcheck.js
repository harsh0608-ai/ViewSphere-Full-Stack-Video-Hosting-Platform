import {Router} from "express";
import {healthcheck} from "../controllers/healthcheck.js";

const router = Router();
// Public route: it does not require a JWT.
router.route("/").get(healthcheck);
export default router;
