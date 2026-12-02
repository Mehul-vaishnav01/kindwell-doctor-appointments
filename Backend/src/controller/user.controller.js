import validator from 'validator'
import bcrypt from 'bcrypt'
import userModel from '../models/user.model.js'
import jwt from 'jsonwebtoken'
import {uploadProfileImage} from '../middleware/multer.js'
import {cookieOptions} from '../middleware/session.js'
import {createHmac, timingSafeEqual} from 'node:crypto'
import {normalizeBooking, slotAliases} from '../../../shared/booking.mjs'
import doctorModel from '../models/doctor.model.js'
import appointmentModel from '../models/appointment.model.js'
import razorpay from 'razorpay'


async function registerUser(req,res) {

    try {

        const { name,email,password}=req.body

        if(!email||!name||!password)
        {
            return res.status(401).json({
                message:"missing details"
            })
        }
        if(!validator.isEmail(email))
        {
             return res.status(401).json({
                message:"Enter a valid email"
            })
        }
        if(password.length<8){
             return res.status(401).json({
                message:"password must be the len of 8"
            })
        }

        //hashing user password

        const salt=await bcrypt.genSalt(10)
        const hashedPassword= await bcrypt.hash(password,salt);

        const userData={
            name,email,password:hashedPassword
        }

        const newUser= new userModel(userData)
        const user=await newUser.save()

        const token=jwt.sign({id:user._id,role:'user'},process.env.JWT_SECRET,{expiresIn:'1d'})

        res.cookie('token',token,cookieOptions)
        return res.status(201).json({
            message:"User registered sucessfully"
        })


        
    } catch (error) {
        console.log(error);

        return res.status(500).json({
            message: error.message
        });
    }
    
}


async function loginUser(req,res) {
    try {
        const {email,password}=req.body;

        const user=await userModel.findOne({email})

        if(!user){
            return res.status(401).json({
                message:"User doesn't exist"
            })
        }

        const isMatch=await bcrypt.compare(password,user.password)

        if(isMatch)
        {
            const token=jwt.sign({id:user._id,role:'user'},process.env.JWT_SECRET,{expiresIn:'1d'});
            res.cookie("token", token, cookieOptions)
            return res.status(200).json({
                message:"Logged in sucessfully"
            })
        }
        else{
            return res.status(401).json({
                message:"Invalid credentials"
            })
        }
        
    } catch (error) {
        console.log(error);

        return res.status(500).json({
            message: error.message
        });
    }
}

async function getProfile(req,res) {
    try {
        const userData=await userModel.findById(req.userId).select('-password');
        return res.status(200).json({
            userData
        })
    } catch (error) {
        console.log(error);

        return res.status(500).json({
            message: error.message
        });
    }
}


async function updateProfile(req,res) {
    try {
        const userId = req.userId
        const {name,phone,address,dob,gender}=req.body
        const imageFile=req.file
        if(!name || !phone || !dob || !gender)
        {
            return res.status(400).json({
                message:"Data is missing"
            })
        }

        await userModel.findByIdAndUpdate(userId,{name,phone,address: JSON.parse(address),dob: new Date(dob),gender})

        if(imageFile)
        {
            const imageUpload=await uploadProfileImage(imageFile)
            const imageURL=imageUpload.secure_url

            await userModel.findByIdAndUpdate(userId,{image:imageURL})
        }
        return res.status(200).json({
            message:"Profilr sucessfully updated"
        })
        
    } catch (error) {
        console.log(error);

        return res.status(500).json({
            message: error.message
        });
    }
}


async function bookAppointment(req,res) {
    try {
        const userId = req.userId
        const {docId}=req.body
        const selected=normalizeBooking(req.body.slotDate,req.body.slotTime)
        if (!selected) return res.status(400).json({message:"Invalid slot"})
        const {date:slotDate,time:slotTime}=selected

        const docData=await doctorModel.findById(docId).select('name image speciality degree experience fees address available')

        if (!docData) {
            return res.status(404).json({
                message: "Doctor not found"
            });
        }

        if(!docData.available)
        {
            return res.status(409).json({
                message:"Doctor not available"
            })
        }

        const userData=await userModel.findById(userId).select('name email phone')
        if (!userData) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        const slotPath='slots_booked.'+slotDate
        const aliases=slotAliases(slotDate,slotTime)
        const free=Object.fromEntries(aliases.dates.map(date=>['slots_booked.'+date,{$nin:aliases.times}]))

        const appointmentData={
            userId,
            docId,
            userData,
            docData,
            amount:docData.fees,
            slotDate,
            slotTime
        }

        const newAppointment=new appointmentModel(appointmentData)
        const reservation=await doctorModel.updateOne({_id:docId,available:true,...free},{$addToSet:{[slotPath]:slotTime}})
        if (!reservation.modifiedCount) return res.status(409).json({message:"Slot is not available"})
        try {
            await newAppointment.save()
        } catch (error) {
            await doctorModel.updateOne({_id:docId},{$pull:{[slotPath]:slotTime}})
            throw error
        }

        return res.status(201).json({
            message:"Appointment Booked"
        })

    } catch (error) {
        console.log(error);

        return res.status(500).json({
            message: error.message
        });
    }
}

//Api to fetch user appointment
async function listAppointment(req,res) {
    try {
        const userId=req.userId
        const appointments=await appointmentModel.find({userId})

        res.status(200).json({
            appointments
        })
    } catch (error) {
        console.log(error);

        return res.status(500).json({
            message: error.message
        });
    }    
}

//api to cancel appointment
async function cancelAppointment(req,res) {
    try {
        const userId=req.userId;
        const {appointmentId}=req.body

        const appointmentData=await appointmentModel.findById(appointmentId)
        if(!appointmentData || appointmentData.userId!=userId)
        {
            return res.status(401).json({
                message:"Unothorized access"
            })
        }        
        const updated=await appointmentModel.updateOne({_id:appointmentId,cancelled:false,isCompleted:false},{cancelled:true})
        if (!updated.modifiedCount) return res.status(409).json({message:"Appointment already closed"})

        //relasing doc slot

        const{docId,slotDate,slotTime}=appointmentData

        await doctorModel.updateOne({_id:docId},{$pull:{['slots_booked.'+slotDate]:slotTime}})
        
        return res.status(200).json({
            message:"Appointment Cancelled"
        })

    } catch (error) {
        console.log(error);

        return res.status(500).json({
            message: error.message
        });
    }    
}


// api to make payment using razorpay

const razorpayInstance=process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET && new razorpay({
    key_id:process.env.RAZORPAY_KEY_ID,
    key_secret:process.env.RAZORPAY_KEY_SECRET
})

async function paymentRazorpay(req,res) {
    try {
        const {appointmentId}=req.body
        const appointmentData=await appointmentModel.findOne({_id:appointmentId,userId:req.userId})
        if (!appointmentData) return res.status(404).json({message:"Appointment not found"})
        if (appointmentData.payment) return res.json({paid:true})
        if (appointmentData.cancelled || !appointmentData.amount) return res.status(409).json({message:"No payment due"})
        if (!razorpayInstance) return res.status(503).json({message:"Online payments are unavailable"})

        //creating options for razorpay payment
        const options={
            amount:Math.round(appointmentData.amount*100),
            currency:process.env.CURRENCY || 'INR',
            receipt:appointmentId
        }

        //creation of an order
        let order
        if (appointmentData.paymentOrderId) {
            order=await razorpayInstance.orders.fetch(appointmentData.paymentOrderId)
        } else {
            order=await razorpayInstance.orders.create(options)
            const saved=await appointmentModel.updateOne({_id:appointmentId,paymentOrderId:null,payment:false,cancelled:false},{paymentOrderId:order.id})
            if (!saved.modifiedCount) return res.status(409).json({message:"Refresh your appointments"})
        }
        if (order.status==='paid') {
            await appointmentModel.findByIdAndUpdate(appointmentId,{payment:true})
            return res.json({paid:true})
        }

        return res.status(201).json({
            order,key:process.env.RAZORPAY_KEY_ID
        })
    } catch (error) {
        console.log(error);

        return res.status(500).json({
            message: error.message
        });
    }
}

async function verifyRazorpay(req,res) {
    try {
        const {razorpay_order_id,razorpay_payment_id,razorpay_signature}=req.body
        const appointment=await appointmentModel.findOne({userId:req.userId,paymentOrderId:String(razorpay_order_id)})
        if (!appointment || !/^[a-f\d]{64}$/i.test(razorpay_signature)) return res.status(400).json({message:"Invalid payment"})
        const expected=createHmac('sha256',process.env.RAZORPAY_KEY_SECRET)
            .update(appointment.paymentOrderId+'|'+razorpay_payment_id).digest()
        if (!timingSafeEqual(expected,Buffer.from(razorpay_signature,'hex'))) return res.status(400).json({message:"Invalid payment"})
        const orderInfo=await razorpayInstance.orders.fetch(appointment.paymentOrderId)
        if(orderInfo.status==='paid')
        {
            await appointmentModel.findByIdAndUpdate(appointment._id,{payment:true})
            return res.status(201).json({
                message:"Payment Sucessful"
            })
        }
        else
        {
            return res.status(401).json({
                message:"Payment Failed"
            })
        }

    } catch (error) {
        console.log(error);

        return res.status(500).json({
            message: error.message
        });
    }    
}


export {registerUser,loginUser,getProfile,updateProfile,bookAppointment,listAppointment,cancelAppointment,paymentRazorpay,verifyRazorpay}