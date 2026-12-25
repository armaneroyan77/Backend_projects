exports.validateWord =  (req, res, next) => {
    const {w, tr} = req.body;

    if(
        typeof w !== 'string' ||
        typeof tr !== 'string' ||
        !w.trim() ||
        !tr.trim() ||
        w.trim().length > 100
    ){
        return res.status(400).json({
            error: "Invalit Data!"
        })
    }
    next();
} 