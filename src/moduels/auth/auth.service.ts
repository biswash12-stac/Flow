import type { registerPayload , JwtPayload } from "./auth.types.js";
import { User } from "./auth.model.js";
import jwt from "jsonwebtoken";
import { env } from "../../config/env.js"


export const registerUser = async(payload:registerPayload )=>{
    const existingUser = await User.exists({email : payload.email})

    if(existingUser) {
        throw new Error("user already exist" )
    }

    

    const createUser = await User.create({
        name : payload.name,
        email:payload.email,
        password:payload.password
    })
 const jwtPayload : JwtPayload = {
        userId : createUser.id,
    };
const token = jwt.sign(jwtPayload, env.JWT_SECRET, {
  expiresIn: env.JWT_EXPIRES_IN,
});

    return {

        createUser ,
        token
    }
    
}