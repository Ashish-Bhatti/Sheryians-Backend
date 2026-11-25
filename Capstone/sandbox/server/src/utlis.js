import jwt from 'jsonwebtoken';

export function verifyToken(token) {

    try{
        return jwt.verify(token, process.env.JWT_SECRET)
    }
    catch(err){
        throw new Error("Invalid token");
        return null;
    }

}