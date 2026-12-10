// DEV_MODE=true turns off Microsoft sign-in: every page and API route is open and
// the app acts as DEV_USER. For local development only. Never set it in production.
//
// next.config.js passes DEV_MODE through `env`, so this also works in the browser
// and in middleware. It is read at build/start time: restart `next dev` after changing it.

export const DEV_MODE = process.env.DEV_MODE === "true";

export const DEV_USER = Object.freeze({ firstName: "Dev", lastName: "User", email: "dev@localhost" });
