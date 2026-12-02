import express from 'express'
import cors from 'cors'
import 'dotenv/config'
import connectDB from './src/config/mongodb.js';
import connectCloudinary from './src/config/cloudinary.js';
import adminRouter from './src/routes/admin.routes.js';
import cookieParser from 'cookie-parser';
import doctorRouter from './src/routes/doctor.routes.js';
import userRouter from './src/routes/user.routes.js';

import { fileURLToPath } from 'node:url'
import { getSession, signOut } from './src/middleware/session.js'

//app config
const app=express();
const port=process.env.PORT|| 4000
connectDB()
connectCloudinary();

//middleware
app.use(express.json())
app.use(cookieParser())
app.use(cors())

//api end point
app.get('/api/session',getSession)
app.post('/api/logout',signOut)
app.use('/api/admin',adminRouter)

app.use('/api/doctor',doctorRouter)

app.use('/api/user',userRouter)

app.use(express.static(fileURLToPath(new URL('../Frontend/dist/', import.meta.url))))

app.get('/api/health',(req,res)=>{
    res.send('API is working')
})

const server=app.listen(Number(port),process.env.HOST || undefined,()=>{
    console.log("Server is running on port",server.address().port)
})