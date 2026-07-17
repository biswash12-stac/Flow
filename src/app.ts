import  express  from "express";
import router from "./moduels/auth/auth.route.js";
const app = express()

// middleware for using json express data
app.use(express.json())

// for login and register routes
app.use("/api/v1/auth" , router)



// demo route for test
app.get('/test' , (req,res)=>{
    res.send("flow api is runnig smoothly")
})

app.get('/health' , (req,res)=>{
    res.send("flow api health is good runnig smoothly")
})


export default app