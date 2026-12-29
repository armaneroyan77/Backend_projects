import {requireRole} from '../middleware/requireRole.js';
import {Router} from 'express';
import {users} from '../dataBase/store.js';
import {authentication} from '../middleware/auth.js';
import notesRouter from './notes.js';

const router = Router();
router.use(authentication);
router.use(requireRole('admin'));
router.use('/notes', notesRouter);

router.get('/users', (req, res) => {
    const allUsers = users.map(u => {
        const {passwordHash, ...userWithoutPassword} = u;
        return userWithoutPassword;
    })
    return res.status(200).json(allUsers);
})

export default router;