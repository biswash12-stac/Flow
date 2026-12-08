import  express  from "express";
import cors from "cors";
import router from "./moduels/auth/auth.route.js";
import { globalErrorHandler } from "./middleware/errorHandler.js";
import testRouter from "./moduels/test/test.route.js";
import expenseRouter from "./moduels/expense/expense.route.js";
import workoutRouter, { weightRouter } from "./moduels/fitness/fitness.route.js";
import assignmentRouter from "./moduels/assignment/assignment.route.js";
import subjectRouter from "./moduels/subject/subject.route.js";
import goalRouter from "./moduels/goal/goal.route.js";
import dashboardRouter from "./moduels/dashboard/dashboard.route.js";
import analyticsRouter from "./moduels/analytics/analytics.route.js";
import paymentRouter from "./moduels/payment/payment.route.js";
import adminRouter from "./moduels/admin/admin.route.js";
import labReportRouter from "./moduels/labReport/labReport.route.js";
import { env } from "./config/env.js";
const app = express()

// Middleware setup
app.use(express.json({ limit: "100kb" }))
app.use(cors({ origin: env.CLIENT_URL }))

// Basic request log: method, path, status, latency
app.use((req, res, next) => {
    const start = Date.now()
    res.on("finish", () => console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now() - start}ms`))
    next()
})

// Routes
app.use("/api/v1/auth" , router)
app.use("/api/v1/expenses", expenseRouter)
app.use("/api/v1/workouts", workoutRouter)
app.use("/api/v1/weights", weightRouter)
app.use("/api/v1/assignments", assignmentRouter)
app.use("/api/v1/subjects", subjectRouter)
app.use("/api/v1/lab-reports", labReportRouter)
app.use("/api/v1/goals", goalRouter)
app.use("/api/v1/dashboard", dashboardRouter)
app.use("/api/v1/analytics", analyticsRouter)
app.use("/api/v1/payments", paymentRouter)
app.use("/api/v1/admin", adminRouter)
if (process.env.NODE_ENV === "development") app.use("/api/v1/test", testRouter);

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
    res.status(404).json({ error: { message: "Route not found", code: 404 } })
})

// Global error handler (must be last)
app.use(globalErrorHandler)

export default app
