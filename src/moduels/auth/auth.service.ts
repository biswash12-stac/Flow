import type { registerPayload , JwtPayload, loginPayload } from "./auth.types.js";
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

export const loginUser = async(payload:loginPayload )=>{
    const alreadyRegisteredUser = await User.findOne({email : payload.email}).select("+password")

    if(!alreadyRegisteredUser) {
        throw new Error("invalid credential" )
    }

const passwordComparision = await alreadyRegisteredUser.comparePassword(payload.password)

if(!passwordComparision){
   throw new Error("invalid email or password")
}

  const jwtPayload: JwtPayload = {
    userId: alreadyRegisteredUser.id,
  };

const loginToken = jwt.sign(jwtPayload, env.JWT_SECRET, {
  expiresIn: env.JWT_EXPIRES_IN,
});

    return {

        alreadyRegisteredUser ,
        loginToken
    }
    
}