import {asyncHandler} from "../utils/asyncHandler.js";
import {ApiResponse} from "../utils/ApiResponse.js";

const healthcheck = asyncHandler(async (req, res) => {
    // This public endpoint confirms that the API process is responding.
    return res.status(200).json(new ApiResponse(200, {status: "OK"}, "Healthcheck successful"));
});

export {healthcheck};
