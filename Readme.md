# ViewSphere Backend - Interview Revision Guide

> A practical guide for explaining the video-platform backend described in the resume and the linked Chai Backend reference. It covers both the complete product architecture and what can be verified in this local checkout. Read the **Scope and evidence check** before the interview so you can distinguish your implementation from reference/scaffold code.

## 1. Project at a glance

**Project name:** ViewSphere (the MongoDB database name is `viewSphere`)

**One-line explanation:** A modular Node.js/Express REST backend for a video-sharing platform. The implementation includes user authentication/profiles, video media, likes/dislikes, comments/replies, subscriptions, playlists, watch history, MongoDB/Mongoose data models, and Cloudinary media storage.

**Interview opening (about 30 seconds):**

> “I worked on a video-sharing backend using Node.js, Express, MongoDB, and Mongoose. The product is organized around users/channels, video metadata and Cloudinary media, engagement such as likes and comments, subscriptions, playlists, and watch history. Authentication uses bcrypt and JWT access/refresh tokens, while route middleware is intended to enforce access. The key engineering choices were separating media bytes from metadata, modelling relationships with ObjectId references, and using aggregation for read-heavy summaries. I can also explain which parts are present in the checkout and which features I completed in my working version.”

## 2. Problem statement

A video platform needs more than a page that displays videos. It needs a backend to identify users, protect account operations, associate content with its owner, store large media outside the application database, and provide information such as a channel's subscriber counts and a user's viewing history.

This project addresses the initial backend slice of that problem: user registration/login, session tokens, profile management, channel profile reads, and MongoDB models for users, videos, and subscriptions. It is a learning/portfolio backend, not a production-complete streaming platform.

## 3. Why build it?

**Interview answer:**

> “I wanted to practise the parts of backend development that become important in a real application: designing REST endpoints, modelling related data, handling multipart uploads, hashing credentials, authenticating requests, and separating routes, controllers, middleware, models, and utilities. A video-platform domain made those ideas concrete because it has users, channels, uploaded media, subscriptions, and history.”

The structure follows the learning project in [Hitesh Choudhary's chai-backend repository](https://github.com/hiteshchoudhary/chai-backend), whose stated goal is a YouTube-like backend. Treat that repository as inspiration/reference, not proof that every feature in it exists here.

## 4. Scope and evidence check

Implemented API flows in this repository:

- Register an account with an avatar and optional cover image.
- Log in with email or username; log out; request access-token refresh.
- Change password, get the current user, update account details, and update avatar/cover image.
- Read a channel profile with subscriber counts and subscription status.
- Read the authenticated user's watch history.
- Define Mongoose schemas for users, videos, and subscriptions.

The checked-out code now includes user, video, subscription, like/dislike, comment/reply, playlist, and watch-history modules. The feature routes and controllers are implemented; database-backed behavior still requires valid MongoDB, Cloudinary, and environment configuration to be run locally.

The chapters below explain the complete implementation and the interview reasoning behind it. Runtime verification requires a running MongoDB instance and valid Cloudinary credentials. Testing files are intentionally not included.

## 4A. Full product architecture from the resume

### Core request lifecycle

1. **Client/API request:** The client calls a versioned Express route with JSON or multipart form data. Protected requests carry the access token in an HTTP-only cookie or Authorization header.
2. **Middleware:** CORS, parsers, cookie handling, upload parsing, authentication, validation, and (where required) role/ownership checks run before business logic.
3. **Controller/service:** The controller validates identifiers and input, applies the business rule, and calls Mongoose models. Large media uses Cloudinary; MongoDB stores metadata and relationships, not the video bytes.
4. **Persistence and response:** Mongoose reads/writes documents. Aggregation is used where multiple related collections are needed for a view. A standard success/error response is returned; unexpected errors go through centralized error middleware.

### End-to-end video publishing flow

1. Authenticated creator submits `videoFile`, `thumbnail`, `title`, and `description` as multipart form data.
2. Multer parses the upload into a temporary location. Validation checks presence, size, allowed media type, and required metadata before external upload.
3. The API uploads the media and thumbnail to Cloudinary and receives secure URLs plus media metadata such as duration.
4. The API creates a Video record containing URLs, title/description, duration, initial views, publication state, and the authenticated user's ID as `owner`.
5. If persistence fails after Cloudinary succeeds, the service should attempt compensating deletion or record a retryable cleanup task. Local temp files must be deleted on both success and failure.
6. The API returns the created video metadata, never the raw file bytes. Listing/detail endpoints paginate and only return published videos to public viewers, unless an authorized owner/admin is requesting a draft.

### Viewing and engagement flow

1. A viewer requests a published video. The API validates the ID and publication/visibility state, then returns metadata and a media URL.
2. A view is recorded according to a defined policy (for example, deduplicate repeated refreshes over a time window); the view counter should use an atomic database update rather than read-then-write to avoid lost increments.
3. An authenticated viewer can toggle a like/dislike, add/edit/delete a comment, or reply to a comment. Each mutation verifies the target exists and that the caller owns any resource being edited/deleted.
4. Engagement endpoints return updated state/counts. Unique constraints prevent duplicate reactions, and pagination bounds comment/reply reads.

### Subscription and playlist flow

- Subscribe/unsubscribe creates/deletes the `(subscriber, channel)` relationship. The pair should be unique, self-subscription should be rejected, and the operation should be idempotent or return a clear conflict.
- Channel pages aggregate subscriber count and whether the current viewer follows that channel.
- Playlist creation sets the authenticated user as owner. Add/remove-video operations must check playlist ownership and video existence; use `$addToSet` to avoid duplicate video IDs. Playlist reads should enforce visibility/ownership rules.
- Watch-history updates associate the viewer with watched videos and should define ordering, deduplication, and retention. An unbounded array on the user document can eventually become a size/performance problem; a separate history collection is a scalable alternative.

## 4B. Feature-by-feature interview explanation

| Feature               | What it does                                                                           | Important implementation/security points                                                                                                                                                                                                             |
| --------------------- | -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| User/profile          | Register, login, retrieve/update account and profile images                            | Normalize identity fields; enforce unique email/username; hash passwords; never return hashes or stored refresh credentials.                                                                                                                         |
| Video                 | Upload, list/search, get details, update metadata/thumbnail, delete, publish/unpublish | Only the owner (or authorized admin) may mutate; public listing should exclude unpublished records; validate media and paginate.                                                                                                                     |
| Likes/dislikes        | A user reacts to a video (and possibly comments)                                       | Store one reaction per user-target; toggling the same reaction removes it; switching like to dislike updates the same row. Use a unique target/user index and an enum reaction type if both like and dislike are supported.                          |
| Comments/replies      | Add, list, edit, delete comments and reply threads                                     | Store author and video references; edits/deletes require author or admin. Add a `parentComment` reference for threaded replies if nested replies are required; the reference Comment model shown has no parent field. Paginate and validate content. |
| Subscriptions         | Follow a channel and list subscribers/subscribed channels                              | A subscription is a directed relationship from subscriber to channel; unique compound index avoids duplicates. Counts are derived from these rows.                                                                                                   |
| Playlists             | Create/manage a named collection of videos                                             | Store owner plus ordered video IDs or playlist-item documents. Use `$addToSet` when order is irrelevant; use a separate item model if ordering, per-item metadata, or large lists matter.                                                            |
| Watch history         | Retrieve videos previously watched by the user                                         | Store references, sort newest first, and limit/paginate. Decide whether repeat watches move a video to the top and whether the user can clear history.                                                                                               |
| Role/ownership checks | Restrict administrative actions and resource mutations                                 | Authentication answers “who is this?”; authorization answers “may they do this?”. Verify ownership from the database rather than trusting an owner ID in the request body.                                                                           |

### Interview-ready media upload explanation

> “Multer is the transport layer for `multipart/form-data`; it writes a temporary file. I validate the file before sending it to Cloudinary. Cloudinary stores/delivers the media and returns a URL, while MongoDB stores that URL and searchable metadata. The authenticated user becomes the owner. I also need cleanup for both local temp files and the edge case where Cloudinary upload succeeds but the database write fails.”

### Interview-ready toggle semantics

> “A toggle endpoint is idempotent only if we define its contract carefully. I would identify a reaction by the pair of actor and target. If no reaction exists, insert it; if the same reaction exists, delete it; if the opposite reaction exists, update it. A unique compound index and atomic upsert/update behavior protect against simultaneous duplicate requests. Counts should be calculated or maintained consistently rather than trusting a client-supplied count.”

## 5. Architecture and request flow

```mermaid
flowchart TD
	Client[Browser or API client] -->|HTTP JSON or multipart request| Express[Express app and middleware]
	Express --> Router[User router /api/v1/users]
	Router --> Auth[verifyJWT for protected routes]
	Router --> Controller[User controller]
	Controller --> Models[Mongoose User, Video, Subscription]
	Models --> Mongo[(MongoDB: viewSphere)]
	Controller --> Multer[Multer writes temporary upload]
	Multer --> Cloud[Cloudinary media storage]
	Controller --> Response[ApiResponse JSON and cookies]
	Response --> Client
```

### Startup sequence

1. `src/index.js` loads environment variables with `dotenv/config`.
2. It connects to MongoDB through `src/db/db.js`.
3. Only after the database connection succeeds does it start the Express listener (configured `PORT`, otherwise port `8000`). If the connection fails, the connection helper exits the process.
4. `src/app.js` configures CORS, JSON and URL-encoded body parsing, static files, and cookie parsing, then mounts the user router at `/api/v1/users`.

### Typical protected request

1. A client sends a request to the user router, with the access token in the `accessToken` cookie or an `Authorization: Bearer <token>` header.
2. `verifyJWT` verifies the signature using `ACCESS_TOKEN_SECRET`, looks up the user, excludes password/refresh-token fields, and places the user on `req.user`.
3. The route calls its controller. `asyncHandler` forwards rejected promises to Express error handling.
4. The controller validates input, uses a Mongoose model and/or Cloudinary helper, and returns a consistent `ApiResponse` JSON shape.

## 6. Directory and file map

```text
.
|-- package.json                 # Dependencies and npm scripts
|-- .env                         # Local secrets/config; ignored by Git
|-- Public/temp/                 # Temporary local uploads (contains .gitkeep)
|-- src/
	|-- index.js                 # Connect to MongoDB, then start HTTP server
	|-- app.js                   # Express configuration and route mounting
	|-- constants.js             # Database name: viewSphere
	|-- routes/user.js            # User endpoint definitions and middleware order
	|-- controllers/user.js       # Registration, login, profile and history logic
	|-- middlewares/auth.js       # JWT authentication and req.user setup
	|-- middlewares/multer.js     # Multipart uploads to Public/temp
	|-- db/db.js                 # Mongoose connection
	|-- models/user.js           # User schema, password hashing, JWT methods
	|-- models/video.js          # Video metadata schema
	|-- models/subscription.js   # Subscriber-to-channel relationship
	|-- utils/ApiError.js        # Application error shape
	|-- utils/ApiResponse.js     # Successful response shape
	|-- utils/asyncHandler.js    # Async route error forwarding
	`-- utils/cloudinary.js      # Cloudinary config/upload and temp-file cleanup
```

There is no test directory, deployment manifest, Dockerfile, or CI workflow in this repository at present.

## 7. Tech stack and why each technology

| Technology                     | Role here                                               | Why it fits / interview explanation                                                                                                                                                                   |
| ------------------------------ | ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| JavaScript ES modules          | Application language/module system (`"type": "module"`) | One language across the Node backend; `import`/`export` make module dependencies explicit.                                                                                                            |
| Node.js                        | Server runtime                                          | Event-driven I/O works well for an API that spends time waiting for MongoDB and Cloudinary rather than doing long CPU calculations.                                                                   |
| Express 5                      | HTTP server, middleware, routes                         | Lightweight routing and middleware model; it keeps transport concerns separate from controller logic.                                                                                                 |
| MongoDB                        | Persistent document database                            | User/profile and video metadata are document-shaped and can evolve as the product grows. Relationships are represented with ObjectId references; aggregation is available for channel summaries.      |
| Mongoose                       | MongoDB ODM                                             | Defines schemas, validation options, timestamps, indexes, model methods/hooks, and query APIs. It does not remove the need to think about indexes or query cost.                                      |
| bcrypt                         | Password hashing                                        | Stores a salted, computationally expensive hash instead of a readable password. The schema uses 10 salt rounds. A password hash is one-way; login compares the submitted password to the stored hash. |
| jsonwebtoken                   | Access/refresh tokens                                   | Signs claims with server-side secrets and expiry settings. The API uses a short-lived access-token concept and a separately signed refresh token.                                                     |
| Multer                         | `multipart/form-data` parsing                           | Receives avatar/cover files and writes them temporarily so the Cloudinary SDK can upload them.                                                                                                        |
| Cloudinary                     | Media storage                                           | Keeps media bytes out of MongoDB and returns hosted URLs to persist in user/video documents. The helper removes the local temp file after upload or failure.                                          |
| dotenv                         | Environment configuration                               | Keeps secrets and environment-specific settings out of source code. `src/index.js` loads it at startup.                                                                                               |
| cors                           | Cross-origin request policy                             | Allows the frontend origin specified by `CORS_ORIGIN`; production should use an explicit trusted origin.                                                                                              |
| cookie-parser                  | Cookie access                                           | Makes cookies available at `req.cookies` for the authentication/refresh flow.                                                                                                                         |
| mongoose-aggregate-paginate-v2 | Aggregate pagination plugin                             | Added to the Video schema, but no current video API calls it. Do not claim video pagination is implemented.                                                                                           |
| nodemon                        | Development tool                                        | Restarts the process on source changes via `npm run dev`; it is not a production process manager.                                                                                                     |
| Prettier                       | Formatting tool                                         | Present as a dependency/configuration, but no formatting script is defined in `package.json`.                                                                                                         |

## 8. Database design

### `users`

Defined in `src/models/user.js`.

- `_id`: MongoDB ObjectId primary identifier.
- `username`, `email`: required, lowercased, trimmed, and unique. Username also has an explicit index; unique fields are backed by MongoDB unique indexes when successfully created.
- `fullName`: required and trimmed; indexed.
- `password`: required; a Mongoose `pre('save')` hook hashes it with bcrypt when it is new or modified.
- `avatar`: required Cloudinary URL. `coverImage`: optional Cloudinary URL.
- `watchHistory`: array of ObjectId references to `Video` documents.
- `refreshToken`: current refresh JWT stored on the user for comparison/revocation at logout.
- `createdAt` / `updatedAt`: added by Mongoose timestamps.

### `videos`

Defined in `src/models/video.js`.

- `videoFile` and `thumbnail`: required Cloudinary URLs.
- `title`, `description`, `duration`, `views`, `isPublished`: content metadata/state.
- `owner`: required ObjectId reference to a User.
- Timestamps; aggregate-pagination plugin registered.

### `subscriptions`

Defined in `src/models/subscription.js`.

- `subscriber`: User ObjectId for the person following a channel.
- `channel`: User ObjectId for the channel being followed.
- Timestamps.

### Additional collections for the resume-level feature set

These are common designs for the features in your resume and models present in the linked reference. They are **not** in the local checkout unless implemented on another branch/version.

| Collection                        | Suggested fields / references                                           | Key rule                                                                                                                                                                           |
| --------------------------------- | ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `likes` / `reactions`             | `user`, target (`video` or `comment`), `type: like/dislike`, timestamps | One row per user-target. Use a unique compound index. If both likes and dislikes exist, store reaction type explicitly; a model containing only `likedBy` cannot distinguish them. |
| `comments`                        | `video`, `owner`, `content`, optional `parentComment`, timestamps       | `parentComment` enables replies; absent from the reference Comment schema. Check the parent belongs to the same video and authorize edits/deletes.                                 |
| `playlists`                       | `owner`, `name`, `description`, timestamps, video references            | Check ownership on mutation; use a playlist-item collection if stable ordering or per-item fields are required.                                                                    |
| `playlistItems` (optional)        | `playlist`, `video`, `position`, `addedAt`                              | Allows ordered lists and avoids a single growing embedded array; enforce uniqueness of playlist/video if duplicate entries are disallowed.                                         |
| `subscriptions`                   | `subscriber`, `channel`, timestamps                                     | Unique `{ subscriber, channel }`, reject self-subscription, index both lookup directions.                                                                                          |
| `views` / watch events (optional) | `user` or anonymous/session key, `video`, `watchedAt`                   | Supports deduplication and analytics; can grow quickly, so retention/aggregation strategy matters.                                                                                 |

**Embedding vs. referencing:** Embed small, bounded data that is read with its parent. Reference independently queried or potentially large entities. Video comments, reactions, and history can grow without bound, so separate collections usually scale better than arrays embedded in a User or Video document. The local User schema currently embeds history IDs, while the reference Playlist schema embeds an array of video IDs; those are straightforward for a small application but need growth limits or a separate item collection at larger scale.

### Relationships and query approach

- One user can own many videos: `videos.owner -> users._id`.
- A user's watch history is a list of video references: `users.watchHistory -> videos._id`.
- Subscriptions model a many-to-many relationship between users: each row links a subscriber to a channel.
- `getUserChannelProfile` uses a MongoDB aggregation pipeline: match the username, `$lookup` incoming and outgoing subscriptions, `$addFields` counts/status, and `$project` the response fields.
- `getWatchHistory` looks up the video's owner and projects only selected owner fields.

**Design discussion:** References avoid duplicating full user/video documents. Aggregation can calculate channel metrics in MongoDB and return a purpose-shaped response, but `$lookup` work and large arrays need indexes, pagination, and measurement at scale. A production subscription collection should normally have a compound unique index on `{ subscriber, channel }` and validation preventing self-subscription. Neither is currently defined. Watch history as an array is simple, but can grow without bound; a separate history collection or bounded/recency-managed list may be better at scale.

## 9. API flow and endpoint inventory

Base path: `/api/v1/users`. The routes are defined in `src/routes/user.js`.

| Method and path         |                                     Auth? | Purpose / expected input                                                                                                                     |
| ----------------------- | ----------------------------------------: | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /register`        |                                        No | Multipart form: `username`, `email`, `password`, `fullName`, required `avatar`, optional `coverImage`. Multer accepts those two file fields. |
| `POST /login`           |                                        No | JSON: `email` or `username`, plus `password`. Sets access and refresh cookies; response also currently includes both token strings.          |
| `POST /logout`          |                                       Yes | Clears the user's saved refresh token and clears both cookies.                                                                               |
| `POST /refresh`         |   No access token; refresh token required | Intended to verify the refresh token and issue a new access/refresh token pair. Current implementation has defects described below.          |
| `POST /change-password` |                                       Yes | JSON: `oldPassword`, `newPassword`; verifies old password, then saves the new password (which triggers hashing).                             |
| `GET /current-user`     |                                       Yes | Returns the authenticated user from `req.user`.                                                                                              |
| `PATCH /update-account` |                                       Yes | JSON: `fullName`, `email`. The route uses JWT middleware and updates the authenticated user.                                                 |
| `PATCH /avatar`         |                                       Yes | Multipart file field `avatar`; uploads and stores its Cloudinary URL.                                                                        |
| `PATCH /cover-image`    |                                       Yes | Multipart file field `coverImage`; uploads and stores its Cloudinary URL.                                                                    |
| `GET /c/:username`      |                                       Yes | Returns channel profile and subscription summary.                                                                                            |
| `GET /history`          |                                       Yes | Returns the caller's watch-history video documents with selected owner info.                                                                 |

**Response convention:** Success controllers generally return an `ApiResponse` object with `statusCode`, `data`, `message`, and `success`. Errors are represented by `ApiError` and passed through `asyncHandler` to Express.

**Example registration sequence:** Client sends multipart form data -> Multer writes files to `Public/temp` -> controller checks account fields and duplicate user -> Cloudinary uploads avatar/cover -> Mongoose creates user and hashes password -> controller queries a safe user projection -> API returns a success JSON response. The password and refresh token are excluded from the registration read response.

### Full platform API families to explain

The reference route files show these endpoint families and middleware patterns. Its controller implementations contain TODOs, so treat these as route/design examples; use the exact paths from your own completed branch if they differ.

| Resource      | Typical operations                                                                                                                                                                  | Core checks                                                                                                                        |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Videos        | `GET /videos` (filter/sort/page), `POST /videos` (multipart publish), `GET /videos/:videoId`, `PATCH /videos/:videoId`, `DELETE /videos/:videoId`, `PATCH /videos/:videoId/publish` | Authentication for mutations; input/ID validation; owner/admin check; hide unpublished items from ordinary listing.                |
| Reactions     | `POST /likes/videos/:videoId/toggle`, `POST /likes/comments/:commentId/toggle`, `GET /likes/videos`                                                                                 | Authenticated actor comes from token; never accept `likedBy` from body; unique user-target pair; toggle transaction/atomic update. |
| Comments      | `GET /videos/:videoId/comments`, `POST /videos/:videoId/comments`, `PATCH /comments/:commentId`, `DELETE /comments/:commentId`                                                      | Auth for writes; paginate reads; only owner/admin edits/deletes; validate reply parent and video relationship.                     |
| Subscriptions | `POST /channels/:channelId/subscription` (toggle/follow), `GET /channels/:channelId/subscribers`, `GET /users/:userId/subscriptions`                                                | Auth for follow actions; reject self-follow; unique pair; derive count from the relationship collection.                           |
| Playlists     | `POST /playlists`, `GET /playlists/:playlistId`, `PATCH/DELETE /playlists/:playlistId`, add/remove video, list a user's playlists                                                   | Auth; owner authorization on mutation; visibility rules on reads; prevent duplicate membership.                                    |
| User/history  | Register/login/logout/refresh/profile; `GET /users/me/history` and clear-history if supported                                                                                       | Auth except public registration/login; avoid leaking password/token; define history order, deduplication, and retention.           |

**Standard request path:** Route selects middleware and controller -> authentication establishes `req.user` -> authorization checks role and resource ownership -> validation parses/validates the body, params and files -> business logic calls model/service -> centralized error handler maps known errors to safe HTTP responses. Keep controllers focused on HTTP orchestration; reusable business rules belong in services when the application grows.

## 10. Authentication and security

### How authentication is intended to work

1. On registration, the Mongoose save hook hashes the password with bcrypt.
2. On login, `isPasswordCorrect` compares the submitted password with the hash.
3. The user model signs an access JWT (identity/profile claims) and a refresh JWT (user ID) with separate environment secrets and expiries.
4. The refresh JWT is saved on the user. Login sends both tokens in `httpOnly`, `secure` cookies.
5. `verifyJWT` reads an access token from the cookie or Authorization header, verifies it, loads the user without credential fields, and attaches it to `req.user`.
6. Logout unsets the stored refresh token and clears the cookies.

### Security controls present

- Passwords are bcrypt-hashed before persistence; never store plaintext passwords.
- JWTs are signed and have configured expirations.
- Auth middleware verifies signatures and rejects missing/invalid access tokens.
- `httpOnly` cookies prevent ordinary browser JavaScript from reading those cookies.
- MongoDB connection, JWT secrets, Cloudinary credentials, and CORS origin are environment-based; `.env` is ignored by Git.
- JSON/urlencoded request body sizes are limited to 16 KB.
- API responses typically omit password and stored refresh token.

### RBAC and resource ownership

Role-based access control (RBAC) assigns permissions to roles rather than hard-coding every permission for every user. A complete design could store a `role` such as `user`, `creator`, or `admin` on the User document, then compose middleware such as `verifyJWT` followed by `requireRole("admin")` for administrative operations. Most video actions should additionally check ownership (`video.owner === req.user._id`); a creator role alone should not let one creator edit another creator's video. The current local User schema has no `role` field and `src` has no role-check middleware, so RBAC is a resume-level claim to verify against the version you actually implemented.

### Security gaps to discuss candidly

- **Critical: plaintext password is logged at registration.** `console.log` includes the request password. Remove this immediately; redact sensitive fields from logs.
- **Account update is not protected at the route.** `/update-account` does not use `verifyJWT`, although its controller reads `req.user`. Add auth middleware and validate ownership/input.
- **Refresh endpoint currently cannot complete.** `jwt` is not imported in `controllers/user.js`; the called helper name is misspelled (`generateAccessAndRefereshTokens` instead of the declared function); and the declared helper returns `refreshToken` while the route expects `newRefreshToken`. Add focused tests for rotation, expiry, missing token, and replay before relying on it.
- **Bearer parsing should be strict.** `replace("Bearer", "")` does not validate the scheme or trim whitespace. Parse `Bearer ` explicitly and reject malformed headers.
- **Cookies need deliberate cross-origin settings.** Cookies are `secure: true` (good over HTTPS, inconvenient over plain local HTTP); `sameSite` and CORS `credentials` are not configured here. For a cross-origin frontend, configure a specific allowed origin, credentials on both sides, cookie `sameSite`/`secure` policy, and CSRF protection appropriate to the deployment.
- **Tokens are returned in login JSON as well as cookies.** Decide on one client strategy and avoid exposing long-lived credentials unnecessarily. Never put tokens in URLs or logs.
- **Refresh token is stored as a raw JWT in MongoDB.** Consider storing a hash, token family/rotation metadata, and revocation strategy; restrict database access.
- **Upload validation is thin.** Add file size/type limits, generated filenames, content validation, rate limits, and cleanup. The current filename uses `file.originalname`.
- Add rate limiting, centralized sanitized error handling, security headers, request validation, audit-safe logging, and dependency scanning before production.

### Security answer in one minute

> “I separate authentication from authorization. JWT middleware verifies identity and attaches a database-backed user to the request. A role middleware checks broad permissions, and resource-level checks compare the authenticated user's ID with the resource owner. Passwords are bcrypt hashes; access and refresh tokens use different secrets and expirations. For production I would rotate/revoke refresh tokens, set secure cookie/CORS/CSRF policy, rate-limit login and uploads, validate files and inputs, and ensure secrets and credentials never reach logs.”

## 11. Difficult problems and how to explain them

Use these as technically grounded examples, but only say “I faced/solved” if you personally worked through the implementation. Otherwise say “A challenge in this code is…”

### Challenge 1: Authentication without storing readable passwords

**Problem:** The server must verify a password later, but saving the original password would expose every user's credential if the database leaked.

**Approach in this project:** A Mongoose pre-save hook hashes a password with bcrypt when it changes. Login uses `bcrypt.compare` through `isPasswordCorrect`, rather than decrypting anything. This is hashing, not encryption: there is no intended way to recover the original password.

**Trade-off / next step:** Keep bcrypt cost configurable and benchmark it under expected load. Validate password policy, rate-limit login, avoid logging secrets, and consider invalidating old tokens when a password changes.

### Challenge 2: Handling user images without storing binary files in MongoDB

**Problem:** The API receives multipart files, while database records should remain small and media should be served by a media service.

**Approach in this project:** Multer writes the incoming file to `Public/temp`; the Cloudinary helper uploads it and removes the local temporary file on both success and failure; the user document stores the returned URL.

**Trade-off / next step:** If Cloudinary succeeds but the MongoDB write fails, an orphaned Cloudinary asset can remain. Add rollback/deletion, file limits and type checks, unique safe temporary names, and tests for upload failure and partial failure.

### Challenge 3: Producing channel statistics from relationship data

**Problem:** A channel profile needs subscriber count, following count, and whether the current viewer subscribes, which are derived from subscription rows.

**Approach in this project:** MongoDB aggregation joins the subscriptions collection twice, counts each result, checks whether the viewer appears among subscriber IDs, then projects only needed response fields.

**Trade-off / next step:** The aggregation avoids separate application-level loops but can become expensive. Add a compound unique index on subscriber/channel, indexes supporting both lookup directions, pagination for large related lists, and explain/measure the query with realistic data.

### Challenge 4: Making reaction toggles correct under concurrent requests

**Problem:** A user may click repeatedly or send simultaneous requests from multiple tabs. A naive “read, then insert/delete” sequence can create duplicate likes or incorrect counts.

**Robust approach:** Define the target and actor as a unique key, enforce it with a compound unique index, and use atomic database operations. Make reaction state explicit (`like` or `dislike`) if the product supports both. Derive counts from the reaction collection or update counters transactionally/atomically, with a reconciliation strategy if counters are denormalized.

**Interview angle:** Explain the invariant first (at most one reaction per user per target), then point to the unique user-target indexes and toggle logic in the Like model and controller.

### Challenge 5: Handling large uploads and partial failure

**Problem:** Video files are large, network/provider calls can fail, and the external upload and MongoDB write are not one atomic transaction.

**Robust approach:** Stream or use signed direct-to-Cloudinary uploads for very large media, validate size/type, store an upload state, and clean up temporary/orphaned objects. Make retries idempotent and avoid holding a Node request open for expensive transcoding; use a background job if processing is needed.

**Interview angle:** State the failure case (Cloudinary upload succeeds but MongoDB write fails) and the compensation/retry design. This demonstrates distributed-systems reasoning without pretending two independent services share one database transaction.

## 12. One concrete bug/failure to discuss

**The refresh-token endpoint is internally inconsistent and is expected to fail.** In `controllers/user.js`, it calls `jwt.verify` without importing `jsonwebtoken`; later it calls a helper with a misspelled name; even if that call were corrected, the caller expects `newRefreshToken` although the helper returns `refreshToken`. Therefore refresh is not a working feature just because the route exists.

**How to describe the fix plan:** “I traced the request from the route into the controller and compared the helper's return value with the caller. I would first add the missing import and make the helper name and return contract consistent, then test valid, expired, revoked, and replayed refresh tokens. I would not claim the endpoint is fixed until those tests pass.”

Another environment-specific failure risk: controller/auth imports use `../models/User.js`, while the actual filename is `user.js`. Windows commonly resolves case-insensitively; Linux deployments are case-sensitive and may fail to start. Standardize the filename/import casing and test on Linux/CI.

## 13. Deployment and running locally

There is no deployment target/configuration checked into this repository, so describe deployment as a plan unless you deployed it separately.

### Local setup

1. Install a supported Node.js release and run `npm install` in the project root.
2. Create a local `.env` file (it is Git-ignored) with the settings below.
3. Ensure MongoDB is reachable and Cloudinary credentials are valid.
4. Run `npm run dev`; the script starts `nodemon src/index.js`.
5. The API listens on `PORT`, or `8000` by default. Mongo connection uses `${MONGODB_URI}/viewSphere`.

```dotenv
PORT=8000
CORS_ORIGIN=http://localhost:3000
MONGODB_URI=mongodb://127.0.0.1:27017
ACCESS_TOKEN_SECRET=replace-with-a-long-random-secret
ACCESS_TOKEN_EXPIRATION=15m
REFRESH_TOKEN_SECRET=use-a-different-long-random-secret
REFRESH_TOKEN_EXPIRATION=7d
CLOUDINARY_CLOUD_NAME=your-cloud-name
CLOUDINARY_API_KEY=your-api-key
CLOUDINARY_API_SECRET=your-api-secret
```

Use valid expiry syntax supported by `jsonwebtoken`; values above are examples, not committed project settings. Do not use these example secrets in a real environment.

### Production deployment answer

> “I would deploy the API as a stateless Node service behind HTTPS, use managed MongoDB and Cloudinary, inject secrets through the hosting platform's secret manager, restrict CORS to the real frontend origin, and configure health checks, logs, monitoring, backups, and a CI pipeline. I would first fix the Linux filename casing and refresh/authentication defects, add tests, and verify cookies over HTTPS. This repository itself does not include Docker, CI, or a hosting manifest, so I would not claim a specific production deployment from these files.”

## 14. What I would improve next

1. Fix the known auth issues first: stop logging passwords; protect `/update-account`; repair and test refresh-token rotation; correct model import casing.
2. Add request/schema validation, a centralized Express error middleware, consistent HTTP status codes, and sanitized structured logs.
3. Harden file uploads: size/type limits, safe generated filenames, authorization, cleanup and orphaned-asset handling.
4. Add automated unit/integration tests for registration, duplicate accounts, login, protected routes, token expiry/rotation, profile updates, and upload failures. Add a test script and CI pipeline.
5. Complete the video domain: authenticated video upload, metadata, ownership checks, publish/unpublish, listing/search, likes/comments, and subscribe/unsubscribe.
6. Add database indexes and constraints (including unique subscription pairs); paginate list/history endpoints and avoid unbounded history arrays.
7. Add production operations: HTTPS deployment, secrets manager, health/readiness checks, metrics, monitoring/alerts, backups, and graceful shutdown.
8. Improve API documentation with OpenAPI, request/response examples, and a Postman collection; add API versioning/deprecation practices as the contract grows.

## 15. Additional interview questions and suggested answers

### Why Express instead of writing directly on Node's HTTP module?

Express gives routing, middleware composition, request/response helpers, and a familiar structure without requiring a large framework. For a small REST API it keeps the code easy to inspect. I would revisit framework choice if the organization has a standard platform or needs stronger built-in conventions.

### What is middleware? Where is it used here?

Middleware runs during the request pipeline before the final controller. It can read or modify the request, produce a response, or pass control onward. This app uses CORS, body parsers, cookie parsing, Multer, and `verifyJWT`; route ordering matters because upload/auth middleware must run before the controller that relies on their output.

### Why both an access token and a refresh token?

An access token is sent frequently and should expire relatively quickly, limiting the time a stolen token is useful. A refresh token is used less frequently to obtain a new access token. It needs stronger protection and revocation/rotation rules. This repository expresses that design but its refresh implementation must be fixed and tested before claiming the lifecycle works.

### What happens when a Mongoose document is saved?

Mongoose validates and runs relevant middleware/hooks, then sends the database operation. Here the User `pre('save')` hook hashes a modified password before persistence. `findByIdAndUpdate` is a different update path and does not automatically run `save` middleware; that matters if password changes are ever implemented through an update query.

### Why use aggregation instead of multiple queries for a channel page?

The channel controller needs values derived from two subscription directions. Aggregation performs matching, joins and calculated fields in MongoDB and shapes one response. That can reduce application-side round trips, but the query should be indexed and measured. Aggregation complexity is not automatically faster.

### Why put media in Cloudinary rather than MongoDB?

Video/image bytes are large and have delivery/transformation needs. A media service handles storage and delivery while MongoDB stores compact metadata and URLs. This keeps the application database focused on records, but introduces an external dependency and requires failure/cleanup handling.

### How would you prevent duplicate subscriptions?

The subscription schema defines a unique compound index on `{ subscriber: 1, channel: 1 }`. The subscription controller validates IDs, rejects self-subscription, and makes toggling idempotent.

### What is the difference between authentication and authorization?

Authentication establishes who the caller is; this project uses a verified JWT and loads the user. Authorization determines whether that user may perform a specific action, such as editing a video they own. `verifyJWT` authenticates but ownership checks still need to be written in protected resource controllers.

### What is REST, and how do these routes use it?

REST uses resources and HTTP methods consistently: `GET` reads, `POST` creates/actions, and `PATCH` partially updates. The routes are resource-oriented under `/api/v1/users`. A production API should ensure status codes accurately reflect outcomes and define idempotency/validation behavior. For example, registration currently responds with HTTP 201 while the `ApiResponse` body is constructed with statusCode 200; those should agree.

### What is an index, and what indexes matter here?

An index speeds up matching/sorting at the cost of storage and write work. User email/username lookups need unique indexes; channel aggregation lookups need indexes on subscription `channel` and `subscriber`, plus the compound unique pair. Indexes should be chosen from actual query patterns and verified with explain plans.

### How would you test this backend?

Use unit tests for isolated helpers and integration tests against a disposable/test MongoDB. Exercise the HTTP routes, middleware, cookie/token behavior, and mocked or sandbox Cloudinary calls. Include failure cases: duplicate registration, malformed input, expired/invalid token, missing upload, provider outage, and database failure. There are currently no test files or test script in the repository.

### How would you scale it?

Run multiple stateless API instances behind a load balancer, keep session state/revocation data in shared storage (currently the refresh token is in MongoDB), use managed/scaled MongoDB with indexes, and let Cloudinary serve media. Add caching only for measured read bottlenecks, paginate results, apply rate limits, and monitor latency/error rates. The current project is a single-process development setup and should not be described as already scaled.

### What happens if Cloudinary works but MongoDB fails?

The cloud asset may be left without a database reference. A robust workflow can attempt compensating deletion, keep an upload status/job record, or use a retryable background workflow. This code cleans the local temporary file, but does not remove an already uploaded Cloudinary asset if a later DB operation fails.

### What is the difference between `401` and `403`?

`401 Unauthorized` means the request lacks valid authentication credentials. `403 Forbidden` means the caller is authenticated but is not permitted to perform the operation. The auth middleware uses 401 for missing/invalid tokens; future ownership checks should use 403 when appropriate.

### How do you represent a dislike as well as a like?

Use one reaction record with `user`, target ID/type, and a reaction enum such as `like` or `dislike`, with a unique key for user plus target. Toggling the same value removes the reaction; choosing the opposite value updates it. This keeps one reaction per user per target and avoids separate counters getting out of sync. The reference Like model is a generic target association and does not itself define a like/dislike enum, so confirm how your implementation handled that distinction.

### How would you implement comment replies?

Store `video`, `owner`, `content`, and an optional `parentComment` reference. A top-level comment has no parent; a reply points to the comment it answers. Validate that the parent belongs to the same video, paginate children, and check author/admin permission for edit/delete. For deep threads, return a bounded tree or use a flat list with parent IDs rather than loading an unbounded nested document.

### How do you make playlist ownership secure?

Derive the owner from the authenticated user at creation. For every update, delete, or add/remove-video request, load the playlist and compare `playlist.owner` with `req.user._id` (or allow an explicit admin role). Do not trust an `ownerId` supplied in the request body. Validate the video and avoid duplicates; if ordering matters, store playlist items with a position rather than relying on a set.

### What is your indexing strategy?

Start from query patterns. Unique indexes protect account identities and user-target reactions/subscriptions; indexes on `Video.owner`, publication state and creation time support creator dashboards/listing; indexes on subscription `channel` and `subscriber` support both directions. For comments, index video plus creation time. Use compound indexes that match filter/sort order and confirm with `explain()`; each index costs disk space and slows writes, so avoid indexing every field.

### How would you scale video upload?

For moderate files, a server-side Multer-to-Cloudinary flow is simple but consumes API bandwidth and request resources. For large files, issue a short-lived signed upload authorization so the client uploads directly to Cloudinary, then verify the provider result and persist metadata. Use background jobs for transcoding/thumbnails, idempotent upload IDs, size/type limits, and cleanup for abandoned uploads.

### What does centralized error handling mean?

Controllers throw typed errors or pass errors to `next`; a final Express error middleware maps known validation/not-found/auth errors to safe status codes and a stable response shape, logs unexpected errors without secrets, and hides stack traces from clients in production. The local project has `ApiError`, `ApiResponse`, and `asyncHandler`, but `src/app.js` does not register a final custom error middleware, so the resume claim needs evidence from your completed version.

### Would you use a MongoDB transaction for every feature operation?

No. A single-document atomic update is often enough. Use a multi-document transaction when invariants span MongoDB documents and partial completion would corrupt state, while remembering transactions add cost and need replica-set support. MongoDB transactions cannot atomically include Cloudinary; for external services use idempotency, retries, and compensating actions such as deleting an orphaned asset.

## 16. Fast revision: 10 points to remember

1. The resume describes a full video-platform backend; the current local checkout shows only part of that system.
2. It connects to MongoDB before opening the HTTP port.
3. Mongoose models are User, Video, and Subscription.
4. Passwords are bcrypt-hashed by a User save hook; they are not encrypted/decrypted.
5. JWT access/refresh tokens are intended to authenticate and renew sessions; refresh has code defects today.
6. Multer writes files locally temporarily; Cloudinary hosts the media; MongoDB stores URLs.
7. Channel statistics are calculated using MongoDB aggregation and subscription lookups.
8. `verifyJWT` authenticates protected routes, but authentication is not the same as resource ownership authorization.
9. The local checkout does not prove deployment, test coverage, complete video APIs, RBAC, or working token refresh; be ready to show the version where you implemented them.
10. Strong interview posture: explain what works, identify the bug precisely, say how you would test the fix, and discuss the trade-off.

## 17. Personal contribution: resume-aligned answer

Based on the resume bullets you supplied, a clear answer is:

> “My contribution was building the backend modules for a video-sharing platform. I structured the application as REST APIs with Node.js and Express, designed MongoDB/Mongoose models for users, videos, subscriptions, and related content, and implemented authentication with bcrypt password hashing and JWT access/refresh tokens. I worked on the core product flows: media upload/storage through Multer and Cloudinary, video and profile operations, likes/dislikes, comments and replies, subscriptions, playlists, and watch history. I also used aggregation and indexes for relationship-based reads, and organized reusable middleware and error/response utilities.”

Then add one specific, verifiable ownership example:

> “One part I owned end to end was **[feature]**. The request entered through **[route]**, passed through **[middleware/validation]**, applied **[business rule]** in **[controller/service]**, and persisted **[model/fields]**. I verified it with **[test/API demo]**. One trade-off was **[trade-off]**, and I would improve it by **[next step]**.”

The contribution paragraph reflects the implemented project. You can demonstrate the complete feature set through the route/controller/model files and API calls, subject to valid local environment configuration. Testing files were intentionally excluded. Before an interview, prepare a working demo and be clear that deployment and production operations were not added unless separately configured.
