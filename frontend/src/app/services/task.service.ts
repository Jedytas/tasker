import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { Task, TaskStatistics, PredictionResult, PredictionAccuracy } from '../models/interface';

@Injectable({
  providedIn: 'root'
})
export class TaskService {

  private baseUrl = '/api/task';

  http= inject(HttpClient);

  getTasks(): Observable<Task[]> {
    return this.http.get<Task[]>(`${this.baseUrl}/list`);
  }

  addTask(title: string, deadline?: Date, description?: string, category?: string, priority?: string): Observable<Task> {
    return this.http.post<Task>(`${this.baseUrl}/add`, { title, deadline, description, category, priority });
  }

  updateTaskStatus(taskId: string, done: boolean, actualTime?: number): Observable<{ message: string; task: Task }> {
    const payload: { done: boolean; actualTime?: number } = { done };
    if (actualTime !== undefined) {
      payload.actualTime = actualTime;
    }

    return this.http.patch<{ message: string; task: Task }>(`${this.baseUrl}/done/${taskId}`, payload);
  }

  updateTask(taskId: string, taskData: Partial<Task>): Observable<{ message: string; task: Task }> {
    return this.http.patch<{ message: string; task: Task }>(`${this.baseUrl}/update/${taskId}`, taskData);
  }

  deleteTask(taskId: string): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.baseUrl}/delete/${taskId}`);
  }

  getTaskStatistics(): Observable<TaskStatistics> {
    return this.http.get<TaskStatistics>(`${this.baseUrl}/stats`);
  }

  startTimer(taskId: string): Observable<{ message: string; task: Task }> {
    return this.http.patch<{ message: string; task: Task }>(`${this.baseUrl}/start-timer/${taskId}`, {});
  }

  stopTimer(taskId: string): Observable<{ message: string; elapsedMinutes: number; task: Task }> {
    return this.http.patch<{ message: string; elapsedMinutes: number; task: Task }>(`${this.baseUrl}/stop-timer/${taskId}`, {});
  }

  setActualTime(taskId: string, actualTime: number): Observable<{ message: string; task: Task }> {
    return this.http.patch<{ message: string; task: Task }>(`${this.baseUrl}/set-actual-time/${taskId}`, { actualTime });
  }

  predictTime(category: string, priority: string, title: string, description: string, deadline?: Date): Observable<PredictionResult> {
    return this.http.post<PredictionResult>(`${this.baseUrl}/predict`, {
      category,
      priority,
      title,
      description,
      deadline,
    });
  }

  getSmartPlan(): Observable<Task[]> {
    return this.http.get<Task[]>(`${this.baseUrl}/smart-plan`);
  }

  getPredictionAccuracy(): Observable<PredictionAccuracy> {
    return this.http.get<PredictionAccuracy>(`${this.baseUrl}/prediction-accuracy`);
  }
}
