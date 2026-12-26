// One button hides the panels that float on the 3D view, another brings them back, so they never block it. The choice stays in this browser.
const KEY = 'yardwright-panels-hidden:' + location.pathname; // each page remembers its own
const read = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };
export function hideable({root, hide, show, change = () => {}}) {
  const set = (off, by) => {
    root.toggleAttribute('data-bare', off);
    show.hidden = !off;
    try { localStorage.setItem(KEY, off ? '1' : '0'); } catch {}
    change(off);
    if (by) (off ? show : hide).focus({preventScroll: true}); // the button that was used is gone, so go to its partner
  };
  hide.onclick = () => set(true, true);
  show.onclick = () => set(false, true);
  set(read());
  return {get hidden() { return root.hasAttribute('data-bare'); }, open() { if (this.hidden) set(false); }};
}
