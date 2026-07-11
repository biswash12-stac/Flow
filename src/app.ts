import  express  from "express";

const app = express()

// middleware for using json express data
app.use(express.json())


// demo route for test
app.get('/test' , (req,res)=>{
    res.send("flow api is runnig smoothly")
})

app.get('/health' , (req,res)=>{
    res.send("flow api health is good runnig smoothly")
})


export default app