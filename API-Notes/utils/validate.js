export const validateNote = (body, rules = {TITLE_MAX:40, TEXT_MAX: 5000}) => {
    return Boolean(
        body &&
        typeof body.title === 'string' &&
        typeof body.text === 'string' &&
        body.title.trim() &&
        body.text.trim() &&
        body.title.trim().length <= rules.TITLE_MAX &&
        body.text.trim().length <= rules.TEXT_MAX 
    )
}