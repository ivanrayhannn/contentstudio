// Riwayat undo/redo berbasis snapshot: setiap perubahan menyimpan salinan timeline SEBELUM diubah.
// Perubahan beruntun dengan label sama (mis. mengetik teks) digabung bila jaraknya < coalesceMs.
export class History {
  constructor({ limit = 120, coalesceMs = 900 } = {}) { this.limit = limit; this.coalesceMs = coalesceMs; this.listeners = []; this.clear(); }
  clear() { this.undoStack = []; this.redoStack = []; this._last = null; this._emit(); }
  onChange(fn) { this.listeners.push(fn); }
  _emit() { this.listeners.forEach((f) => f(this)); }
  get canUndo() { return this.undoStack.length > 0; }
  get canRedo() { return this.redoStack.length > 0; }
  get undoLabel() { return this.undoStack.at(-1)?.label || ''; }
  get redoLabel() { return this.redoStack.at(-1)?.label || ''; }

  /** Panggil SEBELUM mengubah state. `snap` = salinan state saat ini. `coalesce` menggabungkan aksi beruntun dengan label sama. */
  record(label, snap, { coalesce = false } = {}) {
    const now = Date.now();
    if (coalesce && this._last && this._last.label === label && now - this._last.time < this.coalesceMs) { this._last.time = now; return; }
    this.undoStack.push({ label, snap, time: now }); this._last = this.undoStack.at(-1);
    if (this.undoStack.length > this.limit) this.undoStack.shift();
    this.redoStack.length = 0; this._emit();
  }
  /** Mengembalikan snapshot yang harus dipulihkan; `current` = state saat ini (disimpan untuk redo). */
  undo(current) {
    const e = this.undoStack.pop(); if (!e) return null;
    this.redoStack.push({ label: e.label, snap: current, time: Date.now() }); this._last = null; this._emit(); return e;
  }
  redo(current) {
    const e = this.redoStack.pop(); if (!e) return null;
    this.undoStack.push({ label: e.label, snap: current, time: Date.now() }); this._last = null; this._emit(); return e;
  }
}
