import {Router} from 'express';
import {requireRole} from '../middleware/requireRole.js';
import {users} from '../dataBase/store.js';
import {authentication} from '../middleware/auth.js';

const router = Router();
router.use(authentication);
router.use(requireRole);

router.get('/', );
router.post('/', );
router.patch('/', );
router.get('/', );
router.put('/', );


export default router;