// Zod must parse without building code from strings before any schema is made: the entry's
// first import reaches this file.
import "@upstream-dispatch/zod-jitless";
