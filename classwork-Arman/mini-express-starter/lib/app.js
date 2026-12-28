import http from 'node:http';
import {match} from './router.js'

export function createApplication(){
    const stack = [];

    function app(req, res) {
        if(!extendRequest(req, app)){
            res.statusCode = 400;
            res.end("Bad Request!");
            return;
        }
        let index = 0;
        function next(err){
            if(res.writableEnded) return;
            
            req.baseUrl = '';
            req.params = {};
            const layer = stack[index++];
            
            if(!layer){
                if(err){
                    res.statusCode = err.statusCode || 500;
                    return res.end(res.statusCode === 400 ? 'Bad Request!' : 'Internal Server Error!');
                }
                res.statusCode = 404;
                return res.end('Not Found!');
            }

            if(err && !layer.isError) return next(err);
            if(!err && layer.isError) return next();
            if(layer.method && layer.method !== req.method) return next();
            if(layer.path){
                const option = layer.method? {end: true}: {end: false};
                let matched;
                try{
                    matched = match(layer.path, req.path, option);
                }catch(e){
                    e.statusCode = 400;
                    return next(e);
                }
                if(!matched) return next();
                req.baseUrl += matched.matched;
                req.params = matched.params;
            }      

            const fail = (err) => {
                next(err || new Error("Unknown Error"));
            }

            try{
                const resOfHandler = err?
                    layer.handler(err, req, res, next) :
                    layer.handler(req, res, next);
                    
                Promise.resolve(resOfHandler).catch(fail);
            }catch(e){
                fail(e);
            }
        }

        next();
   }



// ?search=hello&limit=10
//[?search=hello, limit=10];
//[search=hello, limit=10]
function extendRequest(req, app){
    let url = undefined;
    try{
        url = new URL(req.url, "http://localhost");
    }catch(err){
       return false;
    }
    req.path = url.pathname;
    req.app = app;
    req.baseUrl = '';
    req.query = () => {
        const query = {};
        for(const [key, value] of url.searchParams){
            if(query[key] !== undefined){
                if(!Array.isArray(query[key])){
                    query[key] = [query[key]];
                }

                query[key].push(value);
            }
         
            else{
                query[key] = value;
            }
        }

        return query;
    }

    return true;
}

    app.use = (path, fn) => {
        if(typeof path === 'function') {
            fn = path;
            path = null;
        }

        let p;
        if(path === null) p = null;
        else if(path === '/') p ='';
        else if(path[path.length - 1] === '/'){
            const tmp = path.slice(0, -1);
            p = tmp.split('/');
        }
        else p = path.split('/');

        stack.push({method: null, path: p, handler: fn, isError: fn.length === 4});
        return app;
    }
    
    app.get = (path, fn) => {
        stack.push({method:'GET', path: path.split('/'), handler: fn, isError: false});
        return app;
    }
    
    app.post = (path, fn) => {
        stack.push({method:'POST', path: path.split('/'), handler: fn, isError: false});
        return app;
    }
    app.put = (path, fn) => {
        stack.push({method: 'PUT', path: path.split('/'), handler: fn, isError: false});
        return app;
    }
    
    app.delete = (path, fn) => {
        stack.push({method: 'DELETE', path: path.split('/'), handler: fn, isError: false});
        return app;
    }
    
    app.patch = (path, fn) => {
        stack.push({method: 'PATCH', path: path.split('/'), handler: fn, isError: false});
        return app;
    }
    
    app.listen = (...args) => {
        return http.createServer(app).listen(...args);
    }

    return app;
    }