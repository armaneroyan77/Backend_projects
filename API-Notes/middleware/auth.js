import jwt from 'jsonwebtoken';

export const authentication = (req, res, next) => {
    const authHeader = req.headers.authorization;
    if(!authHeader || !authHeader.startsWith('Bearer ')){
        return res.status(401).json({
            error: 'MISSING_TOKEN',
            message: 'Authentication token is missing.'
        })
    }
    const token = authHeader.split(' ')[1];
    try{
        const payload = jwt.verify(token, process.env.SECRET_KEY, {
            algorithms: ['HS256'],
            issuer: 'my-api',
            audience: 'my-client',
        });
        const {userId, role} = payload;
        req.user = {userId, role};
    }catch(error){
        console.log(error.name, error.message);
        if(error.name === 'TokenExpiredError'){
            return res.status(401).json({
                error: 'TOKEN_EXPIRED',
                message: '!token has expired'
            })
        }
        return res.status(401).json({
            error:'INVALID_TOKEN',
            message:'invalid token'
        })
    };

    next();
}