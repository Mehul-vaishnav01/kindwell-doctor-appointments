import mongoose from "mongoose";


const appointmentSchema=new mongoose.Schema({
    userId:{
        type:String,
        required:true
    },
    docId:{
        type:String,
        requried:true
    },
    slotDate:{
        type:String,
        requried:true
    },
    slotTime:{
        type:String,
        requried:true
    },
    userData:{
        type:mongoose.Schema.Types.Mixed,
        requried:true
    },
    docData:{
        type:mongoose.Schema.Types.Mixed,
        requried:true
    },
    amount:{
        type:Number,
        requried:true
    },
    date:{
        type:Date,
        default:Date.now
    },
    cancelled:{
        type:Boolean,
        default:false
    },
    paymentOrderId:String,
    payment:{
        type:Boolean,
        default:false
    },
    isCompleted:{
        type:Boolean,
        default:false
    }
})

const appointmentModel=mongoose.models.appointment||mongoose.model('appointment',appointmentSchema)

export default appointmentModel;