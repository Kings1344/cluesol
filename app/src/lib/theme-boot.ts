/** Runs before paint (inlined in <head>) so the page never flashes the wrong theme. Keep the key in sync with lib/theme.tsx. */
export const THEME_BOOT = `try{if(localStorage.getItem("cluesol-theme")==="dark")document.documentElement.dataset.theme="dark"}catch(e){}`;
