/**
 * Compile-time platform switches. The `unibridge()` Vite plugin defines them; when a
 * flag is `false` the matching platform is removed from the final bundle. An
 * undefined flag means "enabled" (the all-in-one default).
 */
declare const __UNIBRIDGE_TELEGRAM__: boolean | undefined
declare const __UNIBRIDGE_VK__: boolean | undefined
declare const __UNIBRIDGE_OK__: boolean | undefined
declare const __UNIBRIDGE_MAX__: boolean | undefined
