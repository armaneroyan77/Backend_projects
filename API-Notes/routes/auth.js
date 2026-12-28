import {Router} from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import {randomUUID} from 'crypto';
import {users} from '../dataBase/store.js';
import {normalizeEmail} from '../utils/normalizeEmail.js';

const router = Router();
// const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');
const SECRET_KEY = process.env.SECRET_KEY;
//register

router.post('/register', async (req, res) => {
    const user = req.body;
    const email = normalizeEmail(user.email);
    if(
        !email ||
        !user.password ||
        !user.fname ||
        !user.lname ||
        !user.phoneNumber
    ){
        return res.status(400).json({
            error: 'All fields are required'
        })
    }
    const notUniq = users.some(u => u.email === email); // false -> uniq; true -> not uniqe
    if(notUniq){
        return res.status(409).json({
            error: 'Email is already registered'
        })
    }
    const hashedPassword = await bcrypt.hash(user.password, 12);
    const userObject = {
        userId: crypto.randomUUID(),
        role: 'user',
        firstName: user.fname,
        lastName: user.lname,
        phoneNumber: user.phoneNumber,
        email,
        passwordHash: hashedPassword
    }
    users.push(userObject);
    const {passwordHash, ...userWithoutPassword} = userObject;
    res.status(201).json(userWithoutPassword);
})


//login
router.post('/login', async (req, res) => {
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
    const {passwordHash, ...userWithoutPassword} = user;
    res.status(200).json({token, user: userWithoutPassword});
})

export default router;