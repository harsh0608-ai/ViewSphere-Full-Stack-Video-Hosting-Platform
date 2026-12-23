import {v2 as cloudinary} from 'cloudinary';
import fs from 'fs';

cloudinary.config({ 
        cloud_name: process.env.CLOUDINARY_CLOUD_NAME, 
        api_key: process.env.CLOUDINARY_API_KEY, 
        api_secret: process.env.CLOUDINARY_API_SECRET 
});

const uploadOnCloudinary = async (localFilePath) => {
    try {
        // No path means there was no upload to process.
        if (!localFilePath) return null;
        // upload the file on cloudinary

        const response = await cloudinary.uploader.upload(localFilePath, {
            // Let Cloudinary detect whether this is an image or video.
            resource_type: "auto"
        });

        if (fs.existsSync(localFilePath)) {
            fs.unlinkSync(localFilePath);
        }

        return response;

    } catch (error) {
        console.error("Error uploading to Cloudinary:", error);
        if (localFilePath && fs.existsSync(localFilePath)) {
            fs.unlinkSync(localFilePath);
        }
        return null;
    }
}

const deleteFromCloudinary = async (assetUrl, resourceType = "image") => {
    if (!assetUrl) return null;

    try {
        const parts = assetUrl.split("/");
        const fileName = parts[parts.length - 1];
        const publicId = fileName.substring(0, fileName.lastIndexOf(".")) || fileName;
        return await cloudinary.uploader.destroy(publicId, {resource_type: resourceType});
    } catch (error) {
        console.error("Error deleting Cloudinary asset:", error);
        return null;
    }
}

export {uploadOnCloudinary, deleteFromCloudinary};