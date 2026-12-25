export const requireRole = (role) => {
    return function(req, res, next){
        if(!req.user){
            return res.status(401).json({
                error:'UNAUTHENTICATED',
                message:'Authentication required'
            })
        }

        if(req.user.role !== role){
            return res.status(403).json({
                error:'FORBIDDEN',
                message: 'you don`t have permision to access this resource'
            })
        }

        next();
    }
}