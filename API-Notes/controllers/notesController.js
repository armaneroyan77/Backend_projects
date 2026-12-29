import {randomUUID} from 'crypto';
import {notes} from '../dataBase/store.js';
import {validateNote} from '../utils/validate.js';

export const getNotes = (req, res) => {
    const userId = req.user.userId;
    const userIsNotes = notes.filter(n => n.userId === userId);
    return res.status(200).json(userIsNotes);
}

export const getNotesById = (req, res) => {
    const noteId = req.params.noteId;
    const note = notes.find(n => n.noteId === noteId);
    if(!note){
        return res.status(404).json({
            error: 'NOT_FOUND',
            message: 'Note not found.'
        })
    }

    if (note.userId !== req.user.userId && req.user.role !== 'admin') {
        return res.status(403).json({
            error: 'FORBIDDEN',
            message: 'You do not have access to this note.'
        });
    }

    return res.status(200).json(note);
}

export const createNote = (req, res) => {
    if(!validateNote(req.body, {TITLE_MAX:100, TEXT_MAX:3000})){
        return res.status(400).json({
            error:'VALIDATION_ERROR',
            message: 'Title and text are required and must be non-empty strings (title up to 100 characters, text up to 3000 characters).'
        })
    }
    const {text, title} = req.body;
    const noteId = randomUUID();
    const note = {
        userId:req.user.userId,
        noteId,
        title,
        text
    };

    notes.push(note);
    res.status(201).json(note);
}

export const changeNote = (req, res) => {
    if(!validateNote(req.body, {TITLE_MAX:100, TEXT_MAX:3000})){
        return res.status(400).json({
            error:'VALIDATION_ERROR',
            message: 'Title and text are required and must be non-empty strings (title up to 100 characters, text up to 3000 characters).'
        })
    }

    const noteId = req.params.noteId;
    const searchNoteIndex = notes.findIndex(n => n.noteId === noteId);
    if(searchNoteIndex === -1){
        return res.status(404).json({
            error: 'NOT_FOUND',
            message: 'Note not found.'
        })
    }

    const note = notes[searchNoteIndex];
    if (note.userId !== req.user.userId && req.user.role !== 'admin') {
        return res.status(403).json({
            error: 'FORBIDDEN',
            message: 'You do not have access to this note.'
        });
    }
    const {text, title} = req.body;
    const newNote = {
        userId: note.userId,
        noteId,
        title,
        text
    }
    notes[searchNoteIndex] = newNote;
    res.status(200).json(newNote);
}

export const deleteNoteById = (req, res) => {
    const noteId = req.params.noteId;
    const findNoteIndex = notes.findIndex(note => note.noteId === noteId);
    if(findNoteIndex === -1){
        return res.status(404).json({
            error: 'NOT_FOUND',
            message: 'Note not found.'
        })
    }

    if(notes[findNoteIndex].userId !== req.user.userId && req.user.role !== 'admin'){
        return res.status(403).json({
            error: 'FORBIDDEN',
            message: 'You do not have access to this note.'
        })
    }

    notes.splice(findNoteIndex, 1);
    res.status(204).end();
}