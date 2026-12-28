import {users} from "./store.js";
import bcrypt from 'bcrypt';
import crypto from 'crypto';
import {normalizeEmail} from '../utils/normalizeEmail.js';

export default function pushAdmin(){
    const email = normalizeEmail(process.env.ADMIN_EMAIL);
    const password = process.env.ADMIN_PASSWORD;
    if(!email || !password){
        console.warn('ADMIN_EMAIL or ADMIN_PASSWORD is not set, skipping admin seed.');
        return;
    }
    const adminExists = users.some(u => u.email === email);
    if(adminExists){
        console.log('Admin user already exists, skipping seed.');
        return;
    }
    const hashedPassword = bcrypt.hashSync(password, 12);
    const admin = {
            userId: crypto.randomUUID(),
            role: 'admin',
            firstName: 'Arman',
            lastName: 'Eroyan',
            phoneNumber: '077090694',
            email,
            passwordHash: hashedPassword
    }
    users.push(admin);
    console.log("admin successfully added!");
}