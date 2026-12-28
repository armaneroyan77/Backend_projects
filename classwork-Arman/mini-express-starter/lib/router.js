export function Router() {
    const stack = [];

    function router(req, res, done) {
        let index = 0;

        function next(err) {
            if (res.writableEnded) return;

            req.baseUrl = '';
            req.params = {};
            const layer = stack[index++];

            // ցուցակը վերջացավ → շարունակում է app-ը
            if (!layer) return done(err);

            if (err && !layer.isError) return next(err);
            if (!err && layer.isError) return next();
            if (layer.method && layer.method !== req.method) return next();

            if (layer.path) {
                const option = layer.method ? { end: true } : { end: false };
                let matched;
                try {
                    matched = match(layer.path, req.path, option);
                } catch (e) {
                    e.statusCode = 400;
                    return next(e);
                }
                if (!matched) return next();
                req.baseUrl += matched.matched;
                req.params = matched.params;
            }

            const fail = (e) => {
                next(e || new Error('Unknown Error'));
            };

            try {
                const resOfHandler = err
                    ? layer.handler(err, req, res, next)
                    : layer.handler(req, res, next);

                Promise.resolve(resOfHandler).catch(fail);
            } catch (e) {
                fail(e);
            }
        }

        next();
    }

    router.use = (path, fn) => {
        if (typeof path === 'function') {
            fn = path;
            path = null;
        }

        let p;
        if (path === null || path === '/') p = null;
        else if (path[path.length - 1] === '/') p = path.slice(0, -1).split('/');
        else p = path.split('/');

        stack.push({ method: null, path: p, handler: fn, isError: fn.length === 4 });
        return router;
    };

    router.get = (path, fn) => {
        stack.push({ method: 'GET', path: path.split('/'), handler: fn, isError: false });
        return router;
    };

    router.post = (path, fn) => {
        stack.push({ method: 'POST', path: path.split('/'), handler: fn, isError: false });
        return router;
    };

    router.put = (path, fn) => {
        stack.push({ method: 'PUT', path: path.split('/'), handler: fn, isError: false });
        return router;
    };

    router.delete = (path, fn) => {
        stack.push({ method: 'DELETE', path: path.split('/'), handler: fn, isError: false });
        return router;
    };

    router.patch = (path, fn) => {
        stack.push({ method: 'PATCH', path: path.split('/'), handler: fn, isError: false });
        return router;
    };

    return router;
}

export function match(routePath, url, option) {
    const res = { params: {}, matched: '' };
    const urlParts = url.split('/');

    if (option.end && routePath.length !== urlParts.length) return null;
    if (!option.end && routePath.length > urlParts.length) return null;

    for (let i = 0; i < routePath.length; ++i) {
        const r = routePath[i];
        const u = urlParts[i];
        if (r[0] === ':') res.params[r.slice(1)] = decodeURIComponent(u);
        else if (r !== u) return null;
        res.matched += u;
        if (i < routePath.length - 1) res.matched += '/';
    }

    return res;
}