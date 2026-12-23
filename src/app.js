import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { ApiError } from "./utils/ApiError.js";

const app = express();

// CORS allows the configured frontend to make browser requests and send cookies.
app.use(cors(
    {
        origin: process.env.CORS_ORIGIN,
        credentials: true
    }
));

app.use(express.json({ limit: "16kb" }));    // used to parse incoming JSON requests
// Parse form-style request bodies while limiting payload size.
app.use(express.urlencoded({extended: true, limit: "16kb"}))
// Serve files from the public folder, such as static assets.
app.use(express.static("public"));
// Make cookies available on req.cookies.
app.use(cookieParser());

// Import each feature router and mount it under one API version.
import userRoutes from "./routes/user.js";
import videoRoutes from "./routes/video.js";
import subscriptionRoutes from "./routes/subscription.js";
import likeRoutes from "./routes/like.js";
import commentRoutes from "./routes/comment.js";
import playlistRoutes from "./routes/playlist.js";
import tweetRoutes from "./routes/tweet.js";
import dashboardRoutes from "./routes/dashboard.js";
import healthcheckRoutes from "./routes/healthcheck.js";


// Routes Declaration
app.use("/api/v1/healthcheck", healthcheckRoutes);
app.use("/api/v1/users", userRoutes);
app.use("/api/v1/tweets", tweetRoutes);
app.use("/api/v1/subscriptions", subscriptionRoutes);
app.use("/api/v1/videos", videoRoutes);
app.use("/api/v1/comments", commentRoutes);
app.use("/api/v1/likes", likeRoutes);
app.use("/api/v1/playlist", playlistRoutes);
app.use("/api/v1/dashboard", dashboardRoutes);

// Return a 404 response for routes that do not exist.
app.use((req, res, next) => {
    next(new ApiError(404, `Route ${req.originalUrl} not found`));
});

// Centralized error handler keeps API errors consistent.
app.use((err, req, res, next) => {
    const statusCode = err.statusCode || 500;
    return res.status(statusCode).json({
        statusCode,
        data: null,
        message: err.message || "Something went wrong",
        success: false
    });
});

export default app;