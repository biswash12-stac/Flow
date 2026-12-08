
import mongoose from "mongoose";

import { env } from "./env.js";


let cachedConnection: typeof mongoose | null = null;

let connectingPromise: Promise<typeof mongoose> | null = null;

export const connectDatabase = async (): Promise<typeof mongoose> =>{
    // this is mongoose already connected state
 if( cachedConnection){
            return cachedConnection
        }

       // this is mongoose instance  means connection alaready hudai ca ya progress ma xa
if (connectingPromise) {
    return connectingPromise;
}

    try{

        // create connection instance or connection is in progress
        connectingPromise = mongoose.connect(env.MONGODB_URI as  string)

        // waits for connection
        const connection = await connectingPromise


        // cached the connected mongoose instance
        cachedConnection = connection

        console.log(`MongoDB connected: ${connection.connection.host}/${connection.connection.name}`)

        return cachedConnection


    }catch(error) {
        // for retries of mongo db connection if the connection is failed
        connectingPromise = null
        console.log("mongodb connection failed")

        throw error
        }
      

}

export const disconnectDatabase = async (): Promise<void> => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    cachedConnection = null;
    connectingPromise = null;

    console.log("🔌 MongoDB Disconnected");
  }
};