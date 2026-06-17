import { Component, effect, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatChipsModule } from '@angular/material/chips';
import { MatDividerModule } from '@angular/material/divider';
import { TaskService } from '../../services/task.service';
import { CommonService } from '../../services/common.service';
import { LanguageService } from '../../services/language.service';
import { Task, PredictionAccuracy } from '../../models/interface';
import { LocalizedDatePipe } from '../../pipes/localized-date.pipe';

@Component({
  selector: 'app-smart-plan',
  imports: [CommonModule, MatCardModule, MatButtonModule, MatIconModule, MatProgressBarModule, MatChipsModule, MatDividerModule, LocalizedDatePipe],
  templateUrl: './smart-plan.component.html',
  styleUrl: './smart-plan.component.scss'
})
export class SmartPlanComponent implements OnInit {
  taskService = inject(TaskService);
  commonService = inject(CommonService);
  languageService = inject(LanguageService);

  plannedTasks: Task[] = [];
  isLoading = false;
  accuracy: PredictionAccuracy | null = null;
  isPlanExpanded = false;

  private readonly refreshOnTaskAdd = effect(() => {
    const refreshVersion = this.commonService.smartPlanRefreshVersion();
    if (refreshVersion <= 0) return;
    this.loadSmartPlan();
  });

  ngOnInit(): void {
    this.loadSmartPlan();
    this.loadAccuracy();
  }

  loadSmartPlan(): void {
    this.isLoading = true;
    this.taskService.getSmartPlan().subscribe({
      next: (tasks) => {
        this.plannedTasks = tasks;
        this.isLoading = false;
      },
      error: (error) => {
        console.error('Failed to load smart plan:', error);
        this.isLoading = false;
      }
    });
  }

  togglePlanExpanded(): void {
    this.isPlanExpanded = !this.isPlanExpanded;
  }

  private getPreviewThreshold(): number {
    return this.commonService.showPredictionAccuracy() ? 3 : 5;
  }

  shouldUseLimitedPreview(): boolean {
    return this.plannedTasks.length > this.getPreviewThreshold();
  }

  isPlanCollapsedView(): boolean {
    if (this.plannedTasks.length <= this.getPreviewThreshold()) {
      return true;
    }

    return this.shouldUseLimitedPreview() ? !this.isPlanExpanded : false;
  }

  shouldShowPlanToggle(): boolean {
    return this.shouldUseLimitedPreview();
  }

  loadAccuracy(): void {
    this.taskService.getPredictionAccuracy().subscribe({
      next: (data) => {
        this.accuracy = data;
      },
      error: (error) => {
        console.error('Failed to load accuracy:', error);
      }
    });
  }

  formatMinutes(minutes: number | null | undefined): string {
    if (!minutes) return '0 ' + this.languageService.t('addTask.minutes');
    if (minutes < 60) return `${minutes} ${this.languageService.t('addTask.minutes')}`;
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    if (m === 0) return `${h} ${this.languageService.t('addTask.hours')}`;
    return `${h} ${this.languageService.t('addTask.hours')} ${m} ${this.languageService.t('addTask.minutes')}`;
  }

  formatPercent(v: number | null | undefined): string {
    if (v === null || v === undefined) return '—';
    return `${v}${this.languageService.t('prediction.percent')}`;
  }

  getTotalEstimatedTime(): number {
    return this.plannedTasks.reduce((sum, t) => sum + (t.estimatedTime || 0), 0);
  }

  getPlannedTasksLabel(count: number): string {
    if (this.languageService.currentLanguage() === 'ru') {
      const mod10 = count % 10;
      const mod100 = count % 100;

      if (mod10 === 1 && mod100 !== 11) return `${count} задача`;
      if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${count} задачи`;
      return `${count} задач`;
    }

    return `${count} task${count === 1 ? '' : 's'}`;
  }

  getScoreColor(score: number): string {
    if (score >= 50) return 'text-danger';
    if (score >= 30) return 'text-warning';
    return 'text-primary';
  }

  getCategoryClass(category?: string): string {
    const categoryMap: { [key: string]: string } = {
      'work': 'bg-primary',
      'study': 'bg-info',
      'personal': 'bg-success',
      'shopping': 'bg-warning',
      'other': 'bg-secondary'
    };
    return categoryMap[category || 'other'] || 'bg-secondary';
  }

  getCategoryLabel(category?: string): string {
    return this.languageService.t(`category.${category || 'other'}`);
  }

  getPriorityLabel(priority?: string): string {
    return this.languageService.t(`priority.${priority || 'medium'}`);
  }

  isOverdue(deadline: Date | undefined): boolean {
    if (!deadline) return false;
    return new Date(deadline) < new Date();
  }
}
