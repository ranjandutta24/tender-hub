import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { TenderResponse } from './tender.model';

const SAVED_KEY = 'tenderhub.saved';
const DEMO_KEY = 'tenderhub.demo';

@Injectable({ providedIn: 'root' })
export class TenderService {
  private http = inject(HttpClient);

  readonly data = signal<TenderResponse | null>(null);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly demo = signal(localStorage.getItem(DEMO_KEY) === '1');
  readonly saved = signal<Set<string>>(new Set(JSON.parse(localStorage.getItem(SAVED_KEY) || '[]')));

  readonly sources = computed(() => this.data()?.sources ?? []);
  readonly tenders = computed(() => this.data()?.tenders ?? []);

  async load(refresh = false) {
    this.loading.set(true);
    this.error.set(null);
    const q = new URLSearchParams();
    if (refresh) q.set('refresh', '1');
    if (this.demo()) q.set('demo', '1');
    try {
      this.data.set(await firstValueFrom(this.http.get<TenderResponse>(`/api/tenders?${q}`)));
    } catch (e: any) {
      this.error.set(
        e?.status === 0 || e?.status === 504 || e?.status === 502
          ? 'Cannot reach the Tender Hub API. Start it with "npm run api" (port 4400).'
          : e?.message || 'Failed to load tenders',
      );
    } finally {
      this.loading.set(false);
    }
  }

  setDemo(on: boolean) {
    this.demo.set(on);
    localStorage.setItem(DEMO_KEY, on ? '1' : '0');
    this.load();
  }

  toggleSaved(uid: string) {
    const s = new Set(this.saved());
    s.has(uid) ? s.delete(uid) : s.add(uid);
    this.saved.set(s);
    localStorage.setItem(SAVED_KEY, JSON.stringify([...s]));
  }
}
