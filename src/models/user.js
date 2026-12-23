import mongoose,{Schema} from 'mongoose';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';

const userSchema=new Schema({
    // Core public profile fields.
    username:{
        type:String,
        required:true,
        unique:true,
        lowercase:true,
        trim:true,
        index:true
    },
    email:{
        type:String,
        required:true,
        unique:true,
        lowercase:true,
        trim:true,
    },
    fullName:{
        type:String,
        required:true,
        trim:true,
        index:true
    },
    avatar:{
        type:String,
        required:true,    //cloudinary url
    },
    coverImage:{
        type:String,    //cloudinary url
    },
    watchHistory:[
        {
            type:Schema.Types.ObjectId,
            ref:'Video'
        }
    ],
    password:{
        type:String,
        required:[true,'Password is required'],
    },    
    refreshToken:{
        type:String,
    },
    role:{
        type:String,
        enum:["user","creator","admin"],
        default:"user",
    }
}
,{timestamps:true}
);

userSchema.pre('save', async function() {
    // Hash only when password is new or changed; do not rehash existing passwords.
    if (!this.isModified('password')) return;
    this.password = await bcrypt.hash(this.password, 10);
});

userSchema.methods.isPasswordCorrect=async function(password){
    // Compare a submitted plaintext password with the stored bcrypt hash.
    return await bcrypt.compare(password,this.password);
}

userSchema.methods.generateAccessToken=function(){
    // Access tokens contain public identity claims and expire quickly.
    return jwt.sign(
        {
            _id: this._id,
            username: this.username,
            email: this.email,
            fullName: this.fullName,
        },
        process.env.ACCESS_TOKEN_SECRET,
        {
            expiresIn:process.env.ACCESS_TOKEN_EXPIRY || process.env.ACCESS_TOKEN_EXPIRATION,
        }
    )
}

userSchema.methods.generateRefreshToken=function(){
    // Refresh tokens contain only the user id and use a separate secret.
    return jwt.sign(
        {
            _id: this._id,
        },
        process.env.REFRESH_TOKEN_SECRET,
        {
            expiresIn:process.env.REFRESH_TOKEN_EXPIRY || process.env.REFRESH_TOKEN_EXPIRATION,
        }
    )
}

export const User=mongoose.model('User',userSchema);
