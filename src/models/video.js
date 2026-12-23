import mongoose , {Schema} from 'mongoose';
import mongooseAggregatePaginate from 'mongoose-aggregate-paginate-v2';

const videoSchema =new Schema({
    // Cloudinary stores media bytes; MongoDB stores URLs and searchable metadata.
    videoFile:{
        type:String,
        required:true,    //cloudinary url
    },
    thumbnail:{
        type:String,
        required:true,    //cloudinary url
    },
    title:{
        type:String,
        required:true,    
    },
    description:{
        type:String,
        required:true,
    },
    duration:{
        type:Number,  //From cloudinary
        required:true,
    },        
    views:{
        type:Number,
        default:0,
    },
    isPublished:{
        type:Boolean,
        default:true,
    },
    owner:{
        type:Schema.Types.ObjectId,
        ref:'User',
        required:true,
    }
},{timestamps:true}
);

videoSchema.index({owner: 1, createdAt: -1});
// Text indexes support title and description search.
videoSchema.index({title: "text", description: "text"});
videoSchema.index({isPublished: 1, createdAt: -1});

videoSchema.plugin(mongooseAggregatePaginate);

export const Video=mongoose.model('Video',videoSchema);