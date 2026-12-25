import {requireRole} from '../middleware/requireRole.js';
import {Router} from 'express';
import {users} from '../dataBase/store.js';
import {authentication} from '../middleware/auth.js';

const router = Router();
router.use(authentication);
router.use(requireRole('admin'));

router.get('/users', (req, res) => {
    const allUsers = users.map(u => {
        const {passwordHash, ...userWithoutPassword} = u;
        return userWithoutPassword;
    })
    return res.status(200).json(allUsers);
})

export default router;