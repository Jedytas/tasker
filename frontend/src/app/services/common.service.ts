import { Injectable, signal } from '@angular/core';
import { Task } from '../models/interface';

@Injectable({
  providedIn: 'root'
})
export class CommonService {

  private readonly predictionAccuracyKey = 'feature.showPredictionAccuracy';

  userName= signal('');
  userAvatar = signal<string | null>(null);
  tasks= signal<Task[]>([]);
  showPredictionAccuracy = signal<boolean>(this.loadPredictionAccuracyFlag());
  smartPlanRefreshVersion = signal(0);

  totalTasks = signal(0);
  completedTasks = signal(0);
  pendingTasks = signal(0);

  private loadPredictionAccuracyFlag(): boolean {
    try {
      const raw = localStorage.getItem(this.predictionAccuracyKey);
      if (raw === null) return false;
      return raw === '1';
    } catch {
      return false;
    }
  }

  setShowPredictionAccuracy(value: boolean): void {
    this.showPredictionAccuracy.set(value);
    try {
      localStorage.setItem(this.predictionAccuracyKey, value ? '1' : '0');
    } catch {}
  }

  requestSmartPlanRefresh(): void {
    this.smartPlanRefreshVersion.update((v) => v + 1);
  }
}
