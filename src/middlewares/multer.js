import multer from "multer";
import path from "path";

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    // Store uploads temporarily until Cloudinary receives them.
    cb(null, "./Public/temp")
  },
  filename: function (req, file, cb) {
    // Generate a unique safe filename instead of trusting the original name.
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${uniqueSuffix}${path.extname(file.originalname).toLowerCase()}`);
  }
})

export const upload = multer({
  storage,
  limits: {
    // Limit each uploaded file to 100 MB.
    fileSize: 100 * 1024 * 1024
  }
})