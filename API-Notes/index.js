import 'dotenv/config';
import express from 'express';
import routerAuth from './routes/auth.js';
import {logger} from './middleware/logger.js';
import seed from './dataBase/seed.js';
import routerAdmin from './routes/admin.js'; 
import routerNotes from './routes/notes.js';

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || 'localhost';
const app = express();

app.use(logger);
app.use(express.json());
app.use('/auth', routerAuth);
app.use('/admin', routerAdmin);
app.use('/notes', routerNotes);

app.use((req, res) => {
    return res.status(404).json({
        error:'Not Found'        
    })
})

app.use((err,req, res, next) => {
    const statusCode = err.code || 500;
    return res.status(statusCode).json({
        error: (statusCode === 500)? 
        'Internal Server Error. ':
        err.message
    })
})

seed();//adding admin

app.listen(PORT, HOST, () => {
    console.log(`Server running at http://${HOST}:${PORT}`);
});