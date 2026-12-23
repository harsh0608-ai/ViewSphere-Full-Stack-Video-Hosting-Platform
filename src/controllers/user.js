import {asyncHandler} from "../utils/asyncHandler.js";
import {ApiError} from "../utils/ApiError.js";
import {User} from "../models/user.js";
import { uploadOnCloudinary, deleteFromCloudinary } from "../utils/cloudinary.js";
import {ApiResponse} from "../utils/ApiResponse.js";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";


const generateAccessAndRefreshTokens =async (userId) => {
    try{
        // Find the user so the access and refresh token methods can use its data.
        const user = await User.findById(userId);
        const accessToken = user.generateAccessToken();
        const refreshToken = user.generateRefreshToken();
        // Store refresh token in MongoDB so logout and refresh can revoke it.
        user.refreshToken = refreshToken;
        await user.save();
        return { accessToken, refreshToken };

    }catch(error){
        throw new ApiError(500, "Failed to generate tokens", error.message);
    }    
}

const registerUser = asyncHandler(async (req, res) => {

    // Read account details submitted by the frontend.
    const { username, email, password, fullName } = req.body;
    // Never log passwords or other credential fields.

    //Validate required fields
    if (!username || !email || !password || !fullName) {
        throw new ApiError(400, "All fields are required");
    }

    //check if user with the same email or username already exists
    const existingUser = await User.findOne({
        $or: [{ username }, { email }]
    });

    if (existingUser) {
        throw new ApiError(409, "User with email or username already exists");
    }

    // check for avatar and cover image files in the request
    const avatarFile = req.files?.avatar[0]?.path;
    // const coverImageFile = req.files?.coverImage[0] ?.path ;

    let coverImageFile ;
    if(req.files?.coverImage && req.files.coverImage.length > 0 && Array.isArray(req.files.coverImage)) {
        coverImageFile = req.files.coverImage[0].path;
    }

    if(!avatarFile) {
        throw new ApiError(400, "Avatar image is required");
    }

    //Upload avatar and cover image to cloudinary
    const avatar= await uploadOnCloudinary(avatarFile);
    const coverImage= await uploadOnCloudinary(coverImageFile);

    if (!avatar) {
        throw new ApiError(500, "Failed to upload avatar image");
    }

    // Create new user
    const user = await User.create({
        fullName,
        username:username.toLowerCase(),
        email,
        password,
        avatar: avatar.url,
        coverImage: coverImage?.url || ""
    });

    // Fetch the created user without password and refreshToken fields
    const createdUser = await User.findById(user._id).select(
        "-password -refreshToken"
    );

    if (!createdUser) {
        throw new ApiError(500, "Failed to create user");
    }

    // Return the created user in the response
    return res.status(201).json(new ApiResponse(200,createdUser,"User registered successfully"));
});

const loginUser = asyncHandler(async (req, res) => {
    // Read login credentials from the request body.
    const { email, username, password } = req.body;
    // Login must provide at least username or email.
    if (!email && !username) {
        throw new ApiError(400, "Email or username is required");
    }
    // Search by either username or email.
    const user= await User.findOne({
        $or: [{ email }, { username }]
    });

    if(!user){
        throw new ApiError(404, "User not found");
    }
    // Compare the submitted password with the bcrypt hash.
    const isPasswordCorrect= await user.isPasswordCorrect(password);
    if(!isPasswordCorrect){
        throw new ApiError(401, "Invalid password");
    }
    // Generate access and refresh tokens after successful login.
    const { accessToken, refreshToken } = await generateAccessAndRefreshTokens(user._id);

    // Send credentials in httpOnly cookies and also in the response for API clients.

    const loggedInUser = await User.findById(user._id).select("-password -refreshToken");
    const options={
        httpOnly:true,
        secure:true,
        sameSite:"none"
    }
    return res
    .status(200)
    .cookie("accessToken", accessToken, options)
    .cookie("refreshToken", refreshToken, options)
    .json(new ApiResponse(200, {user: loggedInUser, accessToken, refreshToken}, "User logged in successfully"));
});

const logoutUser = asyncHandler(async (req, res) => {
    // Remove the refresh token from MongoDB to revoke future refresh attempts.
    await User.findByIdAndUpdate(
        req.user._id,
        {
            $unset: {
                refreshToken:1 // this removes the field from document
            }
        },
        {
            new: true
        }
    )

    const options = {
        httpOnly: true,
        secure: true,
        sameSite:"none"
    }

    return res
    .status(200)
    .clearCookie("accessToken", options)
    .clearCookie("refreshToken", options)
    .json(new ApiResponse(200, {}, "User logged Out"))
});

const refreshAccessToken = asyncHandler(async (req, res) => {
    // Read the refresh token from a cookie or from the request body.
    const incomingRefreshToken = req.cookies.refreshToken || req.body.refreshToken

    if (!incomingRefreshToken) {
        throw new ApiError(401, "unauthorized request")
    }

    try {
        // Verify the signed refresh token and obtain the user id.
        const decodedToken = jwt.verify(
            incomingRefreshToken,
            process.env.REFRESH_TOKEN_SECRET
        )
    
        const user = await User.findById(decodedToken?._id)
    
        if (!user) {
            throw new ApiError(401, "Invalid refresh token")
        }
    
        if (incomingRefreshToken !== user?.refreshToken) {
            throw new ApiError(401, "Refresh token is expired or used")
            
        }
    
        const options = {
            httpOnly: true,
            secure: true,
            sameSite:"none"
        }
    
        const {accessToken, refreshToken: newRefreshToken} = await generateAccessAndRefreshTokens(user._id)
    
        return res
        .status(200)
        .cookie("accessToken", accessToken, options)
        .cookie("refreshToken", newRefreshToken, options)
        .json(
            new ApiResponse(
                200, 
                {accessToken, refreshToken: newRefreshToken},
                "Access token refreshed"
            )
        )
    } catch (error) {
        throw new ApiError(401, error?.message || "Invalid refresh token")
    }

});

const changeCurrentPassword = asyncHandler(async(req, res) => {
    // Read both passwords and verify the old password before changing it.
    const {oldPassword, newPassword} = req.body
    const user = await User.findById(req.user?._id)
    const isPasswordCorrect = await user.isPasswordCorrect(oldPassword)

    if (!isPasswordCorrect) {
        throw new ApiError(400, "Invalid old password")
    }

    user.password = newPassword
    // Password changes should invalidate the existing refresh token.
    user.refreshToken = undefined
    await user.save()

    return res
    .status(200)
    .json(new ApiResponse(200, {}, "Password changed successfully"))
});

const getCurrentUser = asyncHandler(async(req, res) => {
    // req.user was already loaded safely by verifyJWT.
    return res
    .status(200)
    .json(new ApiResponse(
        200,
        req.user,
        "User fetched successfully"
    ));
});

const updateAccountDetails = asyncHandler(async(req, res) => {
    // Update only profile fields allowed by this endpoint.
    const {fullName, email} = req.body
    if (!fullName || !email) {
        throw new ApiError(400, "All fields are required")
    }

    const user = await User.findByIdAndUpdate(
        req.user?._id,
        {
            $set: {
                fullName,
                email: email
            }
        },
        {new: true}
    ).select("-password")

    return res
    .status(200)
    .json(new ApiResponse(200, user, "Account details updated successfully"))
});

const updateUserAvatar = asyncHandler(async(req, res) => {
    // Multer stores the uploaded avatar temporarily before Cloudinary upload.
    const avatarLocalPath = req.file?.path

    if (!avatarLocalPath) {
        throw new ApiError(400, "Avatar file is missing")
    }

    const avatar = await uploadOnCloudinary(avatarLocalPath)

    if (!avatar.url) {
        throw new ApiError(400, "Error while uploading on avatar")
    }

    // Delete the previous Cloudinary image after the replacement upload succeeds.
    const oldUser = await User.findById(req.user?._id).select("avatar");
    await deleteFromCloudinary(oldUser?.avatar, "image");

    const user = await User.findByIdAndUpdate(
        req.user?._id,
        {
            $set:{
                avatar: avatar.url
            }
        },
        {new: true}
    ).select("-password")

    return res
    .status(200)
    .json(
        new ApiResponse(200, user, "Avatar image updated successfully")
    )
})

const updateUserCoverImage = asyncHandler(async(req, res) => {
    // Multer stores the uploaded cover image temporarily before Cloudinary upload.
    const coverImageLocalPath = req.file?.path

    if (!coverImageLocalPath) {
        throw new ApiError(400, "Cover image file is missing")
    }

    const coverImage = await uploadOnCloudinary(coverImageLocalPath)

    if (!coverImage.url) {
        throw new ApiError(400, "Error while uploading on avatar")
    }

    // Delete the previous cover image after the replacement upload succeeds.
    const oldUser = await User.findById(req.user?._id).select("coverImage");
    await deleteFromCloudinary(oldUser?.coverImage, "image");

    const user = await User.findByIdAndUpdate(
        req.user?._id,
        {
            $set:{
                coverImage: coverImage.url
            }
        },
        {new: true}
    ).select("-password")

    return res
    .status(200)
    .json(
        new ApiResponse(200, user, "Cover image updated successfully")
    )
})

const getUserChannelProfile = asyncHandler(async(req, res) => {
    // MongoDB aggregation joins subscription relationships and calculates channel counts.
    const {username} = req.params

    if (!username?.trim()) {
        throw new ApiError(400, "username is missing")
    }

    const channel = await User.aggregate([
        {
            $match: {
                // Match the requested public channel by username.
                username: username?.toLowerCase()
            }
        },
        {
            $lookup: {
                // Get every subscription where this user is the channel.
                from: "subscriptions",
                localField: "_id",
                foreignField: "channel",
                as: "subscribers"
            }
        },
        {
            $lookup: {
                // Get every channel this user subscribes to.
                from: "subscriptions",
                localField: "_id",
                foreignField: "subscriber",
                as: "subscribedTo"
            }
        },
        {
            $addFields: {
                // Calculate counts and whether the logged-in viewer is subscribed.
                subscribersCount: {
                    $size: "$subscribers"
                },
                channelsSubscribedToCount: {
                    $size: "$subscribedTo"
                },
                isSubscribed: {
                    $cond: {
                        if: {$in: [req.user?._id, "$subscribers.subscriber"]},
                        then: true,
                        else: false
                    }
                }
            }
        },
        {
            $project: {
                fullName: 1,
                username: 1,
                subscribersCount: 1,
                channelsSubscribedToCount: 1,
                isSubscribed: 1,
                avatar: 1,
                coverImage: 1,
                email: 1

            }
        }
    ])

    if (!channel?.length) {
        throw new ApiError(404, "channel does not exists")
    }

    return res
    .status(200)
    .json(
        new ApiResponse(200, channel[0], "User channel fetched successfully")
    )
});

const getWatchHistory = asyncHandler(async(req, res) => {
    // Aggregate the authenticated user's video ids and replace them with video details.
    const user = await User.aggregate([
        {
            $match: {
                _id: new mongoose.Types.ObjectId(req.user._id)
            }
        },
        {
            $lookup: {
                from: "videos",
                localField: "watchHistory",
                foreignField: "_id",
                as: "watchHistory",
                pipeline: [
                    {
                        $lookup: {
                            from: "users",
                            localField: "owner",
                            foreignField: "_id",
                            as: "owner",
                            pipeline: [
                                {
                                    $project: {
                                        fullName: 1,
                                        username: 1,
                                        avatar: 1
                                    }
                                }
                            ]
                        }
                    },
                    {
                        $addFields:{
                            owner:{
                                $first: "$owner"
                            }
                        }
                    }
                ]
            }
        }
    ])

    return res
    .status(200)
    .json(
        new ApiResponse(
            200,
            user[0].watchHistory,
            "Watch history fetched successfully"
        )
    )
});

const clearWatchHistory = asyncHandler(async (req, res) => {
    // Replace the watch-history array with an empty array.
    await User.findByIdAndUpdate(req.user._id, {$set: {watchHistory: []}});
    return res
        .status(200)
        .json(new ApiResponse(200, {}, "Watch history cleared successfully"));
});

export { 
    registerUser,
    loginUser,
    logoutUser ,
    refreshAccessToken,
    changeCurrentPassword,
    getCurrentUser,
    updateAccountDetails,
    updateUserAvatar,
    updateUserCoverImage,
    getUserChannelProfile,
    getWatchHistory,
    clearWatchHistory
};