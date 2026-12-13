const STYLE_ID = 'vault-bell-extension-styles';
export const WEEKDAYS = [
  { key: 1, short: 'Mon' },
  { key: 2, short: 'Tue' },
  { key: 3, short: 'Wed' },
  { key: 4, short: 'Thu' },
  { key: 5, short: 'Fri' }
];

function injectStyles() {
  /* Styles imported statically via CSS module */
}

export function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

