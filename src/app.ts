import  express  from "express";
import cors from "cors";
import router from "./moduels/auth/auth.route.js";
import { globalErrorHandler } from "./middleware/errorHandler.js";

const app = express()

// Middleware setup
app.use(express.json())
app.use(express.urlencoded({ extended: true }))
app.use(cors())

// Routes
app.use("/api/v1/auth" , router)

// Health check routes
app.get('/', (req,res)=>{
    res.status(200).json({
        success:true,
        message:"Default route is working"
    })
})
app.get('/test' , (req,res)=>{
    res.send("flow api is running smoothly")
})

app.get('/health' , (req,res)=>{
    res.status(200).json({
        status: "healthy",
        timestamp: new Date().toISOString(),
        message: "flow api is running smoothly"
    })
})

// 404 handler
app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: "Route not found"
    })
})

// Global error handler (must be last)
app.use(globalErrorHandler)

export default app