import {normalizeEmail} from './normalizeEmail.js';

export const userValidate = (body) => {
    const {password, email, fname, lname, phoneNumber} = body ?? {};
    const normEmail = normalizeEmail(email);
    const normPassword = (typeof password === 'string')? password.trim():null;
    const normFName = (typeof fname === "string")? fname.trim(): null;
    const normLName = (typeof lname === "string")? lname.trim(): null;
    const phoneRegax = /^\+374\d{8}$/;

    return (    
        normEmail &&
        normPassword &&
        normFName &&
        normLName &&
        phoneRegax.test(phoneNumber)
    )   
}