import {Router} from 'express';
import {login, register} from '../controllers/authController.js';

const router = Router();
// const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');
//register
router.post('/register', register);

//login
router.post('/login', login);
export default router;