import doctorModel from "../models/doctor.model.js";
import bcrypt from 'bcrypt'
import {cookieOptions} from '../middleware/session.js'
import jwt from 'jsonwebtoken';
import appointmentModel from "../models/appointment.model.js";

async function changeAvalablity(req,res) {
    try {
        const {docId}=req.body

        const docData=await doctorModel.findById(docId)
        await doctorModel.findByIdAndUpdate(docId,{available:!docData.available})

        res.status(201).json({
            message:"Avaliblity Changed"
        })
    } catch (error) {
        console.log(error);

        return res.status(500).json({
            message: error.message
        });
    }
    
}


async function doctorList(req,res) {
    try {
        const doctors=await doctorModel.find({}).select(['-password','-email'])
        res.status(200).json({
            doctors
        })
        
    } catch (error) {
        console.log(error);

        return res.status(500).json({
            message: error.message
        });
    }    
}

async function loginDoctor(req,res) {
    try {
        const {email,password}=req.body
        const doctor=await doctorModel.findOne({email})

        if(!doctor)
        {
            return res.status(401).json({
                message:"Invalid Credentials"
            })
        }

        const isMatch=await bcrypt.compare(password,doctor.password);
        if(isMatch)
        {
            const token=jwt.sign({id:doctor._id,role:'doctor'},process.env.JWT_SECRET,{expiresIn:'1d'})
            res.cookie('token',token,cookieOptions)
            return res.status(200).json({
                message:"Login sucessfully"
            })
        }
        else
        {
            return res.status(401).json({
                message:"Invalid Credential"
            })
        }

    } catch (error) {
         console.log(error);

        return res.status(500).json({
            message: error.message
        })
    }
}
//api to get doctor appointment for doctor pannel
async function appointmentsDoctor(req,res) {
    try {
        
        const docId=req.docId
        const appointments=await appointmentModel.find({docId})

        return res.status(200).json({
            appointments
        })

    } catch (error) {
        console.log(error);

        return res.status(500).json({
            message: error.message
        })
    }    
}

//Api to mark appointment completed

async function appointmentCompleted(req,res) {
    try {
        const docId=req.docId
        const {appointmentId}=req.body

        const appointmentData=await appointmentModel.findById(appointmentId)

        if(appointmentData &&appointmentData.docId===docId)
        {
            const updated=await appointmentModel.updateOne({_id:appointmentId,docId,cancelled:false,isCompleted:false},{isCompleted:true})
            if (!updated.modifiedCount) return res.status(409).json({message:"Appointment already closed"})
            return res.status(201).json({
                message:"Appointmented Completed"
            })
        }
        else
        {
            return res.status(400).json({
                message:"Make Completed Failed"
            })

        }
        
    } catch (error) {
        console.log(error);

        return res.status(500).json({
            message: error.message
        })
    }    
}

//Api to mark appointment cancel
async function appointmentCancel(req,res) {
    try {
        const docId=req.docId
        const {appointmentId}=req.body

        const appointmentData=await appointmentModel.findById(appointmentId)

        if(appointmentData &&appointmentData.docId===docId)
        {
            const updated=await appointmentModel.updateOne({_id:appointmentId,docId,cancelled:false,isCompleted:false},{cancelled:true})
            if (!updated.modifiedCount) return res.status(409).json({message:"Appointment already closed"})
            const {slotDate,slotTime}=appointmentData
            await doctorModel.updateOne({_id:docId},{$pull:{['slots_booked.'+slotDate]:slotTime}})
            return res.status(201).json({
                message:"Appointmented Cancelled"
            })
        }
        else
        {
            return res.status(400).json({
                message:"Make cancellation Failed"
            })

        }
        
    } catch (error) {
        console.log(error);

        return res.status(500).json({
            message: error.message
        })
    }    
}

async function doctorDashboard(req,res) {
    try {
        const docId=req.docId
        const appointments=await appointmentModel.find({docId})

        let earnings=0;
        appointments.map((item)=>{
            if(item.isCompleted||item.payment)
            {
                earnings+=item.amount
            }
        })

        let patients=[];
        appointments.map((item)=>{
            if(!patients.includes(item.userId)){
                patients.push(item.userId)
            }
        })

        const dashData={
            earnings,
            appointments:appointments.length,
            patients:patients.length,
            latestAppointmets:appointments.reverse().slice(0,5)
        }
        return res.status(201).json({
            dashData
        })
    } catch (error) {
        console.log(error);

        return res.status(500).json({
            message: error.message
        })
    }
}

//api to get doctor profile for doctor pannel
async function doctorProfile(req,res) {
    try {
        const docId=req.docId;
        const profileData=await doctorModel.findById(docId).select('-password')

        return res.status(200).json({
            profileData
        })
        
    } catch (error) {
        console.log(error);

        return res.status(500).json({
            message: error.message
        })
    }    
}


//api to update doctor profile data from doctor pannel

async function updateDoctorProfile(req,res) {
    try {
        const docId=req.docId
        const {fees,address,available}=req.body
        await doctorModel.findByIdAndUpdate(docId,{fees,address,available})
        return res.status(201).json({
            message:"profile updated"
        })
    } catch (error) {
        console.log(error);

        return res.status(500).json({
            message: error.message
        })
    }
    
}


export {changeAvalablity,doctorList,loginDoctor,appointmentsDoctor,appointmentCompleted,doctorDashboard,appointmentCancel,doctorProfile,
    updateDoctorProfile}