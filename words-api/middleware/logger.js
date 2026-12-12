// GET /words 200 - 2ms
exports.logger = (req, res, next) => {
    const start = new Date();
    res.on("finish", () => {
        console.log(`${req.method} ${req.path} ${res.statusCode} - ${new Date() - start}ms`);
    })
    next();
}