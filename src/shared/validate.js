'use strict';

function formatZodIssues(error) {
    const issues = error && Array.isArray(error.issues) ? error.issues : [];
    return issues.map((issue) => ({
        path: Array.isArray(issue.path) ? issue.path.join('.') : '',
        code: issue.code || 'invalid',
        message: issue.message || 'Valor inválido.'
    }));
}

function sendValidationError(res, error) {
    return res.status(422).json({
        ok: false,
        code: 'VALIDATION_ERROR',
        message: 'Dados de entrada inválidos.',
        details: formatZodIssues(error)
    });
}

function validateBody(schema) {
    return (req, res, next) => {
        const input = req.body === undefined || req.body === null ? {} : req.body;
        const parsed = schema.safeParse(input);
        if (!parsed.success) {
            return sendValidationError(res, parsed.error);
        }
        req.validatedBody = parsed.data;
        next();
    };
}

function validateQuery(schema) {
    return (req, res, next) => {
        const parsed = schema.safeParse(req.query || {});
        if (!parsed.success) {
            return sendValidationError(res, parsed.error);
        }
        // Express 5: req.query é getter somente leitura; nunca reatribuir req.query
        req.validatedQuery = parsed.data;
        next();
    };
}

function validateParams(schema) {
    return (req, res, next) => {
        const parsed = schema.safeParse(req.params || {});
        if (!parsed.success) {
            return sendValidationError(res, parsed.error);
        }
        req.validatedParams = parsed.data;
        next();
    };
}

function jsonSyntaxErrorHandler(err, _req, res, next) {
    if (!err) return next();

    if (err.type === 'entity.too.large' || err.status === 413) {
        return res.status(413).json({
            ok: false,
            code: 'PAYLOAD_TOO_LARGE',
            message: 'Corpo da requisição excede o limite permitido.'
        });
    }

    const isSyntax = (err instanceof SyntaxError && err.status === 400 && 'body' in err)
        || err.type === 'entity.parse.failed';
    if (isSyntax) {
        return res.status(400).json({
            ok: false,
            code: 'INVALID_JSON',
            message: 'Corpo JSON malformado.'
        });
    }

    return next(err);
}

module.exports = {
    validateBody,
    validateQuery,
    validateParams,
    jsonSyntaxErrorHandler,
    formatZodIssues
};
