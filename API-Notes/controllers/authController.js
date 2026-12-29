import {randomUUID} from 'crypto';
import bcrypt from 'bcrypt';
import {users} from '../dataBase/store.js';
import {normalizeEmail} from '../utils/normalizeEmail.js';
import jwt from 'jsonwebtoken';
import {userValidate} from '../utils/validateUser.js';
import {SECRET_KEY} from '../config/env.js';

export const register = async (req, res, next) => {
    try {
        if (!userValidate(req.body)) {
            return res.status(400).json({
                error: 'All fields are required'
            });
        }

        const {fname, lname, email, password, phoneNumber} = req.body;
        const normEmail = normalizeEmail(email);
        const passwordHash = await bcrypt.hash(password, 12);

        if (users.some(u => u.email === normEmail)) {
            return res.status(409).json({
                error: 'Email is already registered'
            });
        }

        const user = {
            userId: randomUUID(),
            role: 'user',
            firstName: fname.trim(),
            lastName: lname.trim(),
            phoneNumber,
            email: normEmail,
            passwordHash
        };

        users.push(user);

        const {passwordHash: _, ...userWithoutPassword} = user;
        return res.status(201).json(userWithoutPassword);
    } catch (err) {
        next(err);
    }
};



export const login = async (req, res, next) => {
    try{
        const credentials = req.body;
        const password = credentials.password;
        const email =  normalizeEmail(credentials.email);
        const user = email? users.find(u => u.email === email): null;

        if(!user || typeof password !== 'string' || !await bcrypt.compare(password, user.passwordHash)){
            return res.status(401).json({
                "error": "INVALID_CREDENTIALS",
                "message": "Invalid email or password."
            })
        }
        const {userId, role} = user;
        const token = jwt.sign(
            {role, userId},
            SECRET_KEY,
            {
                expiresIn: '1h',
                algorithm: 'HS256',
                issuer: 'my-api',
                audience: 'my-client'
            }
        );
        const {passwordHash: _, ...userWithoutPassword} = user;
        res.status(200).json({token, user: userWithoutPassword});

    }catch(err){
        next(err);
    }

}