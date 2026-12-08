import mongoose,{Schema , Document} from "mongoose";
import bcrypt from "bcrypt"

export interface IUser extends Document{
    name : string,
    email:string,
    password:string,
    role: "user" | "admin",
    plan: "free" | "pro",
    planExpiresAt?: Date | null,
    status: "active" | "suspended",
    heightCm?: number | null,
     comparePassword(candidatePassword: string): Promise<boolean>;
  
}


const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;



const userModelSchema = new Schema <IUser>({

name: {
    type: String,
    required : [true , "userName is required"],
    minlength:[3 , "userName must be atleast of three character"],
    maxlength : [30 , "userName should not be more than 30 character"],
    trim : true
    

},
email : {
        type : String,
    required : [true , "email is required"],
     unique: true,
      lowercase: true,
      trim: true,
        match:[emailRegex , "please enter a valid email"]
},

password : {
    type:String,
    required : [true , "password is required"] ,
    minlength : [8 , "password must be atleast of 8 character"],
    select : false
},

role: { type: String, enum: ["user", "admin"], default: "user" },

plan: { type: String, enum: ["free", "pro"], default: "free" },

// Premium only counts while this is in the future (see utils/entitlements.ts).
planExpiresAt: { type: Date, default: null },

// Suspended accounts cannot log in or use existing tokens. Records without the field are active.
status: { type: String, enum: ["active", "suspended"], default: "active" },
// Optional, for the BMI card in Fitness. Accounts without it simply have no BMI.
heightCm: { type: Number, min: 50, max: 272, default: null },

},{timestamps:true})

userModelSchema.pre("save" , async function  (){
    if(!this.isModified("password")) return


    const salt  = await bcrypt.genSalt(12)
    this.password = await bcrypt.hash(this.password ,salt)




})

userModelSchema.methods.comparePassword = async function (
  candidatePassword: string
): Promise<boolean> {
  return bcrypt.compare(candidatePassword, this.password);
};



export const User = mongoose.model("User" , userModelSchema)
