import { ApiError } from "../utils/ApiError.js";

// Resource authorization middleware. It checks broad role permissions after verifyJWT.
export const requireRole = (...allowedRoles) => {
    return (req, res, next) => {
        // req.user.role is added to the request by verifyJWT.
        if (!req.user || !allowedRoles.includes(req.user.role)) {
            throw new ApiError(403, "You do not have permission to perform this action");
        }
        next();
    };
};
