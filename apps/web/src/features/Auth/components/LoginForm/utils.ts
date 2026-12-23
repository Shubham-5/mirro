/** Only paths inside this app, so a crafted link cannot send people elsewhere after login. */
export const safePath = (path: string | null) => (path && /^\/(?![/\\])/.test(path) ? path : '/');
