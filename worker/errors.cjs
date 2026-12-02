// Same public error contract as Firebase callable functions, without its server SDK.
class HttpsError extends Error {
    constructor(code, message) { super(message); this.code = code; }
}
module.exports = { HttpsError };
