import { User } from "../models/user.js";
import { ApiError } from "../utils/ApiError.js";
import {asyncHandler} from "../utils/asyncHandler.js";
import jwt from "jsonwebtoken";

export const verifyJWT = asyncHandler(async(req, res, next) => {
    try {
        // Check the cookie first, otherwise read a Bearer token from the header.
        const authorization = req.header("Authorization");
        const bearerToken = authorization?.startsWith("Bearer ")
            ? authorization.slice(7).trim()
            : null;
        const accessToken = req.cookies?.accessToken || bearerToken;
    
        if(!accessToken){
            throw new ApiError(401,"Unauthorized request")
        }
        const decodedToken=jwt.verify(accessToken,process.env.ACCESS_TOKEN_SECRET)
        // Load the user again from MongoDB and remove password/token fields.
        const user=await User.findById(decodedToken?._id).select("-password -refreshToken");
        if(!user){
            throw new ApiError(401,"Invalid access token ")
        }
        req.user=user;
        next()
    } catch (error) {
        throw new ApiError(401,error?.message || "Invalid token");
    }
})

// Attach req.user when a valid token is present, but do not block public routes.
export const optionalVerifyJWT = async (req, res, next) => {
    try {
        const authorization = req.header("Authorization");
        const bearerToken = authorization?.startsWith("Bearer ")
            ? authorization.slice(7).trim()
            : null;
        const accessToken = req.cookies?.accessToken || bearerToken;
        if (!accessToken) return next();
        const decodedToken = jwt.verify(accessToken, process.env.ACCESS_TOKEN_SECRET);
        const user = await User.findById(decodedToken?._id).select("-password -refreshToken");
        if (user) req.user = user;
        next();
    } catch (error) {
        next();
    }
};
