import { DestroyRef, inject, Injectable, signal } from '@angular/core';

// Each transient view owns one same-URL entry. A native Back has already
// consumed that entry when its dismiss callback runs.
@Injectable({ providedIn: 'root' })
export class BackStack {
  private readonly layers: { token: number; url: string; dismiss: () => boolean }[] = [];
  readonly context = signal(0);
  readonly sections = new Map<string, boolean>();
  private readonly drafts = new Map<() => void, string>();
  private releaseDrafts?: () => void;
  private serial = 0;
  private traversal?: Promise<void>;

  constructor() {
    const pop = () => {
      if (this.traversal) return;
      const layer = this.layers.at(-1);
      if (!layer) return;
      if (location.href !== layer.url) {
        this.layers.length = 0;
        return;
      }
      if (history.state?.pickup === layer.token) return;
      this.layers.pop();
      if (!layer.dismiss()) {
        this.layers.push(layer);
        history.pushState({ pickup: layer.token }, '');
      }
    };
    // Native dialogs and the account popover can also close via Escape or light dismissal.
    const native = new WeakMap<HTMLElement, () => void>();
    const toggle = (event: Event) => {
      const el = event.target;
      if (!(el instanceof HTMLElement) || !el.matches('#accountMenu,dialog[pfBack]')) return;
      if ((event as ToggleEvent).newState === 'open') {
        native.set(
          el,
          this.push(() => {
            if (el instanceof HTMLDialogElement) el.close();
            else el.hidePopover();
            return true;
          }),
        );
      } else {
        native.get(el)?.();
        native.delete(el);
      }
    };
    const link = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const a =
        event.target instanceof Element
          ? event.target.closest<HTMLAnchorElement>('a[href^="#"]')
          : null;
      if (!a || (!this.layers.length && !this.traversal)) return;
      event.preventDefault();
      void this.navigate(a.hash.slice(1));
    };
    const unload = (e: BeforeUnloadEvent) => {
      if (this.drafts.size) e.preventDefault();
    };
    window.addEventListener('beforeunload', unload);
    window.addEventListener('popstate', pop);
    document.addEventListener('beforetoggle', toggle, true);
    document.addEventListener('click', link);
    inject(DestroyRef).onDestroy(() => {
      window.removeEventListener('beforeunload', unload);
      window.removeEventListener('popstate', pop);
      document.removeEventListener('beforetoggle', toggle, true);
      document.removeEventListener('click', link);
    });
  }

  // Several inline forms may be edited on the same screen. They share one Back entry.
  watchDraft(discard: () => void, warning = 'Discard unsaved changes?') {
    this.drafts.set(discard, warning);
    this.releaseDrafts ??= this.push(() => this.discardDrafts());
    return () => {
      this.drafts.delete(discard);
      if (!this.drafts.size) {
        this.releaseDrafts?.();
        this.releaseDrafts = undefined;
      }
    };
  }
  discardDrafts() {
    if (!this.drafts.size) return true;
    if (!confirm([...new Set(this.drafts.values())].join('\n'))) return false;
    for (const discard of [...this.drafts.keys()]) discard();
    return true;
  }

  push(dismiss: () => boolean) {
    const layer = { token: ++this.serial, url: location.href, dismiss };
    this.layers.push(layer);
    const add = () => {
      if (this.layers.includes(layer) && location.href === layer.url)
        history.pushState({ pickup: layer.token }, '');
    };
    if (this.traversal) void this.traversal.then(add);
    else add();
    return () => {
      const index = this.layers.indexOf(layer);
      if (index < 0) return;
      const count = this.layers.length - index;
      this.layers.splice(index);
      if (history.state?.pickup && location.href === layer.url) this.rewind(count);
    };
  }

  // history.go is asynchronous. Wait for it before opening a sibling or changing the hash.
  private rewind(count: number) {
    const go = () =>
      new Promise<void>((resolve) => {
        window.addEventListener(
          'popstate',
          () => {
            resolve();
          },
          { once: true },
        );
        history.go(-count);
      });
    const pending = this.traversal ? this.traversal.then(go) : go();
    this.traversal = pending;
    void pending.then(() => {
      if (this.traversal === pending) this.traversal = undefined;
    });
  }
  async navigate(route: string) {
    if (this.traversal) await this.traversal;
    const count = this.layers.length;
    while (this.layers.length) {
      const layer = this.layers.pop()!;
      if (!layer.dismiss()) {
        this.layers.push(layer);
        break;
      }
    }
    if (count > this.layers.length) {
      this.rewind(count - this.layers.length);
      await this.traversal;
    }
    if (!this.layers.length) location.hash = route;
  }
  async settled() {
    if (this.traversal) await this.traversal;
  }
  reset() {
    const count = this.layers.length;
    if (count && history.state?.pickup === this.layers.at(-1)?.token) this.rewind(count);
    this.layers.length = 0;
    this.drafts.clear();
    this.releaseDrafts = undefined;
    this.sections.clear();
    this.context.update((v) => v + 1);
  }
}
