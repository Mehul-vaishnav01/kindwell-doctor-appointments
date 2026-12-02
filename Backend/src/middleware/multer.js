import {v2 as cloudinary} from 'cloudinary'
import multer from "multer";

const storage=multer.diskStorage({
    filename:function(req,file,callback){
        callback(null,file.originalname)
    }
})

const demo = process.env.KINDWELL_DEMO === 'true'
const upload = multer({storage:demo ? multer.memoryStorage() : storage, limits:{fileSize:4*1024*1024}})

export async function uploadProfileImage(file) {
    if (demo) return {secure_url:'data:'+file.mimetype+';base64,'+file.buffer.toString('base64')}
    return cloudinary.uploader.upload(file.path,{resource_type:'image'})
}
export default upload