import { Component, inject } from '@angular/core';
import { AddTaskComponent } from '../add-task/add-task.component';
import { TaskListComponent } from '../task-list/task-list.component';
import { TaskCalendarComponent } from '../task-calendar/task-calendar.component';
import { SmartPlanComponent } from '../smart-plan/smart-plan.component';
import { CommonService } from '../../services/common.service';
import { LanguageService } from '../../services/language.service';
import { TitleCasePipe } from '@angular/common';

@Component({
  selector: 'app-dashboard',
  imports: [
    AddTaskComponent,
    TaskListComponent,
    TaskCalendarComponent,
    SmartPlanComponent,
    TitleCasePipe
  ],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss'
})
export class DashboardComponent {

  commonService = inject(CommonService);
  languageService = inject(LanguageService);

}
