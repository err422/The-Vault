/**
 * @fileoverview Lazy proxy for WidgetGallerySheet so the 24kB gallery UI is
 * only downloaded when the user opens Edit Widgets.
 * @module os/ui/widgetGalleryLoader
 */

let _sheet = null;
let _loading = null;

function loadSheet() {
  if (_sheet) return Promise.resolve(_sheet);
  if (!_loading) {
    _loading = import('./WidgetGallerySheet.js').then((m) => {
      _sheet = m.default;
      return _sheet;
    });
  }
  return _loading;
}

const widgetGallerySheet = {
  isOpen() {
    return Boolean(_sheet?.isOpen());
  },
  open(opts) {
    loadSheet().then((s) => s.open(opts));
  },
  close() {
    _sheet?.close();
  },
  refreshCounts() {
    _sheet?.refreshCounts();
  },
  getBoundingRect() {
    return _sheet ? _sheet.getBoundingRect() : null;
  },
};

export default widgetGallerySheet;
