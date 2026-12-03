// VideoHub for Mac: stop early on any other system. Imported first by the hub; the installer calls the check itself.
export const MAC_ONLY_MESSAGE = 'VideoHub for Mac runs on macOS only. It does not run on Windows or Linux.';
export const isSupported = (os = process.platform) => os === 'darwin';
export function requireMac(os = process.platform) { if (!isSupported(os)) throw new Error(MAC_ONLY_MESSAGE); }
if (!isSupported()) { console.error(MAC_ONLY_MESSAGE); process.exit(1); }
