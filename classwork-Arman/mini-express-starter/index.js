import {createApplication} from './lib/app.js';

// default export const miniExpress = createApplication();


// const app = createApplication();
// app.listen(3000, () => console.log('http://localhost:3000'));

const app = createApplication();
// app.use((req, res, next) => { console.log('mw 1'); next(); });
// app.use((req, res, next) => { console.log('mw 2'); next(); });
// app.use((req, res) => { res.end('done'); });
// app.listen(3000, () => console.log('http://localhost:3000'));

// app.get('/about', (req, res) => res.end('about'));
// app.post('/users', (req, res) => res.end('created'));
// app.use((req, res, next) => next());   // use-ը դեռ պետք է աշխատի ամեն ինչի համար

app.use((req, res, next) => {
    console.log('Global middleware');
    return res.end("only global");
    next();
});

app.use('/api', (req, res, next) => {
    console.log('API middleware');
    next();
});

app.get('/api/users/:id', (req, res) => {
    console.log('Route handler');
    res.end('OK');
});

app.listen(3000, () => {
    console.log(`server running at localhost:3000`);
})