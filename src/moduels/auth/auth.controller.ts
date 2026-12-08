import type { Request, Response, NextFunction } from "express";
import { registerUser , loginUser } from "./auth.service.js";
import  type{ loginPayload, registerPayload } from "./auth.types.js";
// an umwritten rule biswwash u must remember when u open controller 
// controller must never deal with database thats service works


/**
 * Register a new user.
 *
 * Flow:
 * 1. Receive request body.
 * 2. Validate required fields.
 * 3. Call register service.
 * 4. Return created user and JWT token.
 *
 * @param req - Express request containing registration data.
 * @param res - Express response.
 * @param next - Passes errors to the global error handler.
 */
export const registerController = async (
    req :Request ,
    res : Response ,
    next : NextFunction
)=>{

    try{

        const payload:registerPayload = req.body
        
        if(!payload.name || !payload.email || !payload.password){
            return res.status(422).json({
                success :false,
                message: "invalid credential try again"
            })
        }
        
        // this result is what after service checks the user and create part and send response with created user and jwt
        
        const resultAfterService = await registerUser(payload)


        return res.status(201).json({
            success:true,
            message:"user registered Successfully",
            data : {
                userId : resultAfterService.createUser.id,
                name: resultAfterService.createUser.name,
                email: resultAfterService.createUser.email
            },
            token:resultAfterService.token
        })
    }catch(err){
        next(err)
    }
}




/**
 * Authenticate an existing user.
 *
 * Flow:
 * 1. Receive login credentials.
 * 2. Validate required fields.
 * 3. Call login service.
 * 4. Return authenticated user and JWT token.
 *
 * @param req - Express request containing login credentials.
 * @param res - Express response.
 * @param next - Passes errors to the global error handler.
 */
export const loginController = async (
    req :Request ,
    res : Response ,
    next : NextFunction
)=>{

    try{

        const payload:loginPayload = req.body
        
        if( !payload.email || !payload.password){
            return res.status(422).json({
                success :false,
                message: "invalid credential try again"
            })
        }
        
        // this result is what after service checks the user and create part and send response with created user and jwt
        const resultAfterLoginService = await loginUser(payload)
        
      

        return res.status(200).json({
            success:true,
            message:"user logged in Successfully",
            data : {
                userId:resultAfterLoginService.alreadyRegisteredUser.id,
               email:resultAfterLoginService.alreadyRegisteredUser.email
            },
            token:resultAfterLoginService.loginToken
        })
    }catch(err){
        next(err)
    }
}