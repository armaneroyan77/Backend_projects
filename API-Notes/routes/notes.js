import {Router} from 'express';
import {authentication} from '../middleware/auth.js';
import {getNotes, getNotesById, createNote, changeNote} from '../controllers/notesControllers.js';

const router = Router();
router.use(authentication);

router.get('/', getNotes);
router.get('/:noteId', getNotesById)
router.post('/', createNote);
router.put('/:noteId', changeNote);


export default router;