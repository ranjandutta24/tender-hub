import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { TenderService } from './tender.service';
import { ClosingWindow, SortKey, SourceInfo, Tender } from './tender.model';

const PAGE = 40;
const DAY = 864e5;

@Component({
  selector: 'app-root',
  imports: [DatePipe],
  templateUrl: './app.html',
})
export class App {
  protected svc = inject(TenderService);

  protected query = signal('');
  protected activeSources = signal<Set<string>>(new Set()); // empty = all
  protected windowDays = signal<ClosingWindow>('all');
  protected sort = signal<SortKey>('closing');
  protected savedOnly = signal(false);
  protected limit = signal(PAGE);
  protected copied = signal<string | null>(null);
  protected now = signal(Date.now());

  protected sourceMap = computed(() => new Map(this.svc.sources().map((s) => [s.id, s])));

  /** Tenders still open (closing in the future or unknown). */
  private open = computed(() => {
    const now = this.now();
    return this.svc.tenders().filter((t) => !t.closingAt || Date.parse(t.closingAt) > now);
  });

  protected filtered = computed(() => {
    const q = this.query().trim().toLowerCase();
    const words = q ? q.split(/\s+/) : [];
    const srcs = this.activeSources();
    const win = this.windowDays();
    const saved = this.svc.saved();
    const now = this.now();
    const limitMs = win === 'all' ? Infinity : +win * DAY;
    const list = this.open().filter((t) => {
      if (srcs.size && !srcs.has(t.source)) return false;
      if (this.savedOnly() && !saved.has(t.uid)) return false;
      if (limitMs !== Infinity && (!t.closingAt || Date.parse(t.closingAt) - now > limitMs)) return false;
      if (words.length) {
        const hay = `${t.title} ${t.org} ${t.refNo} ${t.tenderId} ${t.category ?? ''}`.toLowerCase();
        return words.every((w) => hay.includes(w));
      }
      return true;
    });
    const key = this.sort();
    const ts = (s: string | null, dflt: number) => (s ? Date.parse(s) : dflt);
    return list.sort((a, b) =>
      key === 'closing'
        ? ts(a.closingAt, Infinity) - ts(b.closingAt, Infinity)
        : key === 'published'
          ? ts(b.publishedAt, 0) - ts(a.publishedAt, 0)
          : a.title.localeCompare(b.title),
    );
  });

  protected visible = computed(() => this.filtered().slice(0, this.limit()));

  protected stats = computed(() => {
    const now = this.now();
    const open = this.open();
    const today = new Date(now).toDateString();
    return {
      total: open.length,
      closing48: open.filter((t) => t.closingAt && Date.parse(t.closingAt) - now < 2 * DAY).length,
      publishedToday: open.filter((t) => t.publishedAt && new Date(t.publishedAt).toDateString() === today).length,
      liveSources: this.svc.sources().filter((s) => s.status === 'live' || s.status === 'demo').length,
    };
  });

  protected openCount = computed(() => {
    const m = new Map<string, number>();
    for (const t of this.open()) m.set(t.source, (m.get(t.source) ?? 0) + 1);
    return m;
  });

  constructor() {
    this.svc.load();
    const tick = setInterval(() => this.now.set(Date.now()), 30_000);
    inject(DestroyRef).onDestroy(() => clearInterval(tick));
  }

  protected toggleSource(id: string) {
    const s = new Set(this.activeSources());
    s.has(id) ? s.delete(id) : s.add(id);
    this.activeSources.set(s);
    this.limit.set(PAGE);
  }

  protected resetFilters() {
    this.query.set('');
    this.activeSources.set(new Set());
    this.windowDays.set('all');
    this.savedOnly.set(false);
    this.limit.set(PAGE);
  }

  protected setQuery(v: string) { this.query.set(v); this.limit.set(PAGE); }
  protected setWindow(v: string) { this.windowDays.set(v as ClosingWindow); this.limit.set(PAGE); }
  protected setSort(v: string) { this.sort.set(v as SortKey); }

  protected src(t: Tender): SourceInfo | undefined { return this.sourceMap().get(t.source); }

  protected timeLeft(t: Tender): { label: string; level: 'urgent' | 'soon' | 'ok' | 'none' } {
    if (!t.closingAt) return { label: 'No closing date', level: 'none' };
    const ms = Date.parse(t.closingAt) - this.now();
    const d = Math.floor(ms / DAY);
    const h = Math.floor((ms % DAY) / 36e5);
    const m = Math.floor((ms % 36e5) / 6e4);
    const label = d > 0 ? `${d}d ${h}h left` : h > 0 ? `${h}h ${m}m left` : `${m}m left`;
    return { label, level: ms < DAY ? 'urgent' : ms < 3 * DAY ? 'soon' : 'ok' };
  }

  protected link(t: Tender): string { return t.url || t.searchUrl || this.src(t)?.home || '#'; }

  protected async copy(text: string) {
    try { await navigator.clipboard.writeText(text); } catch { /* ignore */ }
    this.copied.set(text);
    setTimeout(() => this.copied() === text && this.copied.set(null), 1500);
  }

  protected statusLabel(s: SourceInfo) {
    return s.status === 'live' ? 'Live' : s.status === 'demo' ? 'Sample' : s.status === 'link-only' ? 'Portal only' : 'Unavailable';
  }
}
