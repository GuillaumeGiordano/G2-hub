// Consumer theme store — light/dark mode only.
//
// The look (colors, shapes, shadows, fonts…) is static CSS: one palette file and one style file
// imported after tokens.css (ocean + default by default, through tokens.css). This store only
// toggles the `.dark` class and persists it.
//
// For live palette × style switching (ThemePicker), see ./themes/studio.svelte.ts — opt-in.

function createTheme() {
  let mode = $state<'light' | 'dark'>('light');
  const listeners = new Set<() => void>();

  function apply() {
    document.documentElement.classList.toggle('dark', mode === 'dark');
  }

  function init() {
    const storedMode = localStorage.getItem('theme') as 'light' | 'dark' | null;
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    mode = storedMode ?? (prefersDark ? 'dark' : 'light');
    apply();
  }

  function toggle() {
    mode = mode === 'light' ? 'dark' : 'light';
    localStorage.setItem('theme', mode);
    apply();
    listeners.forEach((fn) => fn());
  }

  return {
    get current() {
      return mode;
    },
    get isDark() {
      return mode === 'dark';
    },
    init,
    toggle,
    /** Subscribe to mode changes. */
    onChange(fn: () => void): () => void {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}

export const theme = createTheme();

/**
 * Anti-flash script for <head> in app.html (before %sveltekit.head%).
 * Applies the persisted light/dark mode before first paint. Colors need no
 * script — they come from the statically imported theme CSS file.
 *
 * Usage: <script>{@html THEME_INIT_SCRIPT}</script>
 */
export const THEME_INIT_SCRIPT = `(function(){var d=document.documentElement,dark;try{var m=localStorage.getItem('theme');if(m)dark=m==='dark';}catch(e){}if(dark==null)dark=matchMedia('(prefers-color-scheme: dark)').matches;if(dark)d.classList.add('dark');})();`;
