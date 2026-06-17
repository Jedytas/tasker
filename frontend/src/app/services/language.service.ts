import { Injectable, signal } from '@angular/core';

export type Language = 'en' | 'ru';

export interface Translations {
  [key: string]: {
    en: string;
    ru: string;
  };
}

@Injectable({
  providedIn: 'root'
})
export class LanguageService {
  currentLanguage = signal<Language>('ru');

  private apiMessageKeyMap: Record<string, string> = {
    'invalid credentials': 'common.invalidCredentials',
    'mail already exists': 'auth.mailAlreadyExists',
    'email already in use': 'auth.emailAlreadyInUse',
    'current password is incorrect': 'auth.currentPasswordIncorrect',
    'user not found': 'auth.userNotFound',
    'email is already verified': 'auth.emailAlreadyVerified',
    'verification token is required': 'auth.verificationTokenRequired',
    'verification link is invalid or expired': 'auth.verificationLinkInvalid',
    'email verified successfully': 'profile.verifySuccess',
    'if the account exists, a password reset email has been sent': 'password.resetSentGeneric',
    'token and new password are required': 'auth.resetTokenAndPasswordRequired',
    'reset link is invalid or expired': 'auth.resetLinkInvalid',
    'password reset successfully': 'password.resetSuccess',
    'password change code is invalid or expired': 'auth.passwordChangeCodeInvalid',
    'password change request not found': 'auth.passwordChangeRequestNotFound',
    'email change token is required': 'auth.emailChangeTokenRequired',
    'email change link is invalid or expired': 'auth.emailChangeLinkInvalid',
    'email change request cancelled': 'auth.emailChangeRequestCancelled',
    'email changed successfully. please verify your new email.': 'profile.emailChangeSuccess',
    'profile updated. confirm email change from your current email inbox.': 'profile.emailChangeRequested',
    'profile updated successfully': 'common.profileUpdated',
    'password changed successfully': 'common.passwordChanged',
    'verification email sent': 'profile.verifyResent',
    'telegram account linked successfully': 'profile.telegramLinkedSuccess',
    'telegram account unlinked': 'profile.telegramUnlinked',
    'telegram account is not linked': 'login.telegramUnavailable',
    'telegram account is already linked to another user': 'profile.telegramAlreadyLinked',
    'telegram link is invalid or expired': 'profile.telegramLinkExpired',
    'telegram link token and telegramid are required': 'profile.telegramLinkCreateFailed',
    'telegram bot username is not configured': 'profile.telegramLinkCreateFailed',
    'personalization reset successfully': 'profile.personalizationResetSuccess',
    'account deletion code sent': 'profile.deleteAccountCodeSent',
    'account deleted successfully': 'profile.deleteAccountSuccess',
    'email verification required': 'profile.deleteAccountVerificationRequired',
    'deletion code is required': 'profile.deleteAccountCodeRequired',
    'deletion code is invalid or expired': 'profile.deleteAccountFailed',
    'password is required': 'password.currentRequired',
    'invalid current password': 'profile.deleteAccountInvalidPassword',
    'telegram signature is invalid': 'login.telegramAuthInvalid',
    'telegram auth data is expired': 'login.telegramAuthExpired',
    'server error': 'auth.serverError',
  };

  private translations: Translations = {
    
    'nav.taskTracker': { en: 'Task Tracker', ru: 'Трекер Задач' },
    'nav.tasks': { en: 'Tasks', ru: 'Задачи' },
    'nav.analytics': { en: 'Analytics', ru: 'Аналитика' },
    'nav.logout': { en: 'Logout', ru: 'Выйти' },
    'nav.editProfile': { en: 'Edit Profile', ru: 'Редактировать профиль' },
    'nav.changePassword': { en: 'Change Password', ru: 'Сменить пароль' },
    'nav.settings': { en: 'Settings', ru: 'Настройки' },
    'nav.changeTheme': { en: 'Change Theme', ru: 'Сменить тему' },
    'nav.chooseTheme': { en: 'Choose Theme', ru: 'Выберите тему' },
    'nav.changeLanguage': { en: 'Change Language', ru: 'Сменить язык' },

    
    'dashboard.hello': { en: 'Hello', ru: 'Привет' },
    'dashboard.greeting': { en: 'Get your task list here', ru: 'Управляйте своими задачами здесь' },
    'dashboard.myTasks': { en: 'My Tasks', ru: 'Мои задачи' },
    'dashboard.addNewTask': { en: 'Add New Task', ru: 'Добавить задачу' },
    'dashboard.taskStatistics': { en: 'Task Statistics', ru: 'Статистика задач' },
    'dashboard.productivityChart': { en: 'Productivity Chart', ru: 'График продуктивности' },
    'dashboard.calendar': { en: 'Calendar', ru: 'Календарь' },
    'dashboard.taskSummary': { en: 'Task Summary', ru: 'Сводка задач' },

    
    'tasks.activeTasks': { en: 'Active Tasks', ru: 'Активные задачи' },
    'tasks.completedTasks': { en: 'Completed Tasks', ru: 'Завершенные задачи' },
    'tasks.created': { en: 'Created', ru: 'Создано' },
    'tasks.completed': { en: 'Completed', ru: 'Завершено' },
    'tasks.deadline': { en: 'Deadline', ru: 'Дедлайн' },
    'tasks.daysLeft': { en: 'Days left', ru: 'Осталось' },
    'tasks.select': { en: 'Select', ru: 'Выбрать' },
    'tasks.cancel': { en: 'Cancel', ru: 'Отмена' },
    'tasks.deleteSelected': { en: 'Delete Selected', ru: 'Удалить выбранные' },
    'tasks.deleteAll': { en: 'Delete All', ru: 'Удалить все' },
    'tasks.editTask': { en: 'Edit Task', ru: 'Редактировать задачу' },
    'tasks.deleteTask': { en: 'Delete task', ru: 'Удалить задачу' },
    'tasks.noTasksYet': { en: 'No tasks added yet. Add your first task above!', ru: 'Задач пока нет. Добавьте свою первую задачу выше!' },
    'tasks.editTaskTooltip': { en: 'Edit task', ru: 'Редактировать задачу' },
    'tasks.deleteTaskTooltip': { en: 'Delete task', ru: 'Удалить задачу' },

    
    'addTask.title': { en: 'What do you need to do?', ru: 'Что нужно сделать?' },
    'addTask.placeholder': { en: 'Enter your task here', ru: 'Введите вашу задачу' },
    'addTask.deadline': { en: 'Deadline', ru: 'Дедлайн' },
    'addTask.description': { en: 'Description (optional)', ru: 'Описание (необязательно)' },
    'addTask.descriptionPlaceholder': { en: 'Add more details about your task', ru: 'Добавьте детали о задаче' },
    'addTask.category': { en: 'Category', ru: 'Категория' },
    'addTask.priority': { en: 'Priority', ru: 'Приоритет' },
    'addTask.addButton': { en: 'Add Task', ru: 'Добавить задачу' },
    'addTask.titleRequired': { en: 'Task title is required.', ru: 'Название задачи обязательно.' },
    'addTask.estimatedTime': { en: 'Estimated time', ru: 'Прогноз времени' },
    'addTask.aiSuggestion': { en: 'AI suggests this task will take about', ru: 'ИИ оценивает задачу примерно в' },
    'addTask.minutes': { en: 'min', ru: 'мин' },
    'addTask.hours': { en: 'hours', ru: 'ч.' },
    'addTask.confidence': { en: 'Confidence', ru: 'Достоверность' },

    
    'timer.start': { en: 'Start Timer', ru: 'Начать таймер' },
    'timer.stop': { en: 'Stop Timer', ru: 'Остановить' },
    'timer.running': { en: 'Timer running', ru: 'Таймер идёт' },
    'timer.elapsed': { en: 'Elapsed', ru: 'Прошло' },
    'timer.setActual': { en: 'Set actual time', ru: 'Указать фактическое время' },
    'timer.actualTime': { en: 'Actual time (min)', ru: 'Фактическое время (мин)' },
    'timer.actualTimeRequired': { en: 'Enter the actual completion time in minutes', ru: 'Укажите фактическое время выполнения в минутах' },
    'timer.completeTaskTitle': { en: 'Complete Task', ru: 'Завершение задачи' },
    'timer.completeTaskPrompt': { en: 'How long did it take to complete this task?', ru: 'За какое время вы выполнили эту задачу?' },
    'timer.completeTaskConfirm': { en: 'Complete task', ru: 'Завершить задачу' },
    'timer.saveActual': { en: 'Save', ru: 'Сохранить' },
    'timer.estimated': { en: 'Est.', ru: 'Прогн.' },
    'timer.actual': { en: 'Actual', ru: 'Факт' },

    
    'smartPlan.title': { en: 'Smart Plan', ru: 'Умный план' },
    'smartPlan.description': { en: 'AI-prioritized task order based on urgency, importance and estimated time', ru: 'Задачи, ранжированные ИИ по срочности, важности и прогнозному времени' },
    'smartPlan.score': { en: 'Priority score', ru: 'Оценка приоритета' },
    'smartPlan.estimatedTime': { en: 'Estimated', ru: 'Прогноз' },
    'smartPlan.noTasks': { en: 'No pending tasks to plan', ru: 'Нет задач для планирования' },
    'smartPlan.refresh': { en: 'Refresh Plan', ru: 'Обновить план' },
    'smartPlan.loading': { en: 'Building smart plan...', ru: 'Формируем умный план...' },
    'smartPlan.showMore': { en: 'Show full list', ru: 'Показать весь список' },
    'smartPlan.showLess': { en: 'Collapse list', ru: 'Свернуть список' },

    
    'prediction.title': { en: 'Prediction Accuracy', ru: 'Точность прогнозов' },
    'prediction.mape': { en: 'Average error', ru: 'Средняя ошибка' },
    'prediction.mae': { en: 'Mean absolute error (min)', ru: 'MAE (мин)' },
    'prediction.samples': { en: 'Tasks analyzed', ru: 'Задач проанализировано' },
    'prediction.noData': { en: 'Not enough data yet. Complete tasks with actual time to see accuracy.', ru: 'Пока недостаточно данных. Завершайте задачи с указанием времени для анализа точности.' },
    'prediction.percent': { en: '%', ru: '%' },
    'prediction.rangeCoverage': { en: 'Within predicted range', ru: 'Попадание в диапазон' },
    'prediction.avgConfidence': { en: 'Average confidence', ru: 'Средняя уверенность' },
    'prediction.oodRate': { en: 'Out-of-distribution', ru: 'Вне обучающего распределения' },
    'prediction.withBounds': { en: 'With range bounds', ru: 'С диапазоном' },
    'prediction.withConfidence': { en: 'With confidence score', ru: 'С оценкой уверенности' },
    'prediction.ood': { en: 'Unusual input', ru: 'Нестандартный ввод' },
    'prediction.warnings': { en: 'Note', ru: 'Примечание' },
    'prediction.unknown': { en: 'Unknown', ru: 'Неизвестно' },
    'prediction.confidence.low': { en: 'Low', ru: 'Низкая' },
    'prediction.confidence.medium': { en: 'Medium', ru: 'Средняя' },
    'prediction.confidence.high': { en: 'High', ru: 'Высокая' },
    'prediction.warning.unknown_category_mapped_to_other': { en: 'Unknown category mapped to Other', ru: 'Неизвестная категория заменена на Другое' },
    'prediction.warning.unknown_priority_mapped_to_medium': { en: 'Unknown priority mapped to Medium', ru: 'Неизвестный приоритет заменен на Средний' },
    'prediction.warning.empty_text': { en: 'Task text is too short for stable estimate', ru: 'Слишком короткий текст задачи для стабильной оценки' },
    'prediction.warning.long_text_input': { en: 'Task text is very long; estimate may be less stable', ru: 'Слишком длинный текст; оценка может быть менее стабильной' },
    'prediction.warning.out_of_distribution_input': { en: 'Input differs from training patterns; review estimate manually', ru: 'Формулировка отличается от обучающих примеров; лучше проверить оценку вручную' },
    
    'category.work': { en: 'Work', ru: 'Работа' },
    'category.study': { en: 'Study', ru: 'Учеба' },
    'category.personal': { en: 'Personal', ru: 'Личное' },
    'category.shopping': { en: 'Shopping', ru: 'Покупки' },
    'category.other': { en: 'Other', ru: 'Другое' },

    
    'priority.low': { en: 'Low', ru: 'Низкий' },
    'priority.medium': { en: 'Medium', ru: 'Средний' },
    'priority.high': { en: 'High', ru: 'Высокий' },

    
    'stats.totalTasks': { en: 'Total Tasks', ru: 'Всего задач' },
    'stats.completed': { en: 'Completed', ru: 'Завершено' },
    'stats.pending': { en: 'Pending', ru: 'В ожидании' },
    'stats.overallProgress': { en: 'Overall Progress', ru: 'Общий прогресс' },
    'stats.overdue': { en: 'Overdue', ru: 'Просрочено' },
    'stats.dueToday': { en: 'Due Today', ru: 'Сегодня' },
    'stats.tomorrow': { en: 'Tomorrow', ru: 'На завтра' },
    'stats.thisWeek': { en: 'This Week', ru: 'На этой неделе' },
    'stats.noDeadline': { en: 'No Deadline', ru: 'Без дедлайна' },
    'stats.today': { en: 'Today', ru: 'Сегодня' },
    'stats.hasDeadline': { en: 'Tasks with deadlines', ru: 'Задачи с дедлайном' },
    'stats.deadlineStatsHint': { en: 'Deadline statistics for active tasks', ru: 'Статистика по дедлайнам для активных задач' },
    'calendar.todayHint': { en: 'Current date', ru: 'Текущая дата' },
    'calendar.deadlineHint': { en: 'Number of tasks for the day', ru: 'Количество задач на день' },
    'analytics.activityHeatmap': { en: 'Activity Overview', ru: 'Активность за год' },
    'analytics.activitySummary': { en: 'activities in the last year', ru: 'активностей за последний год' },
    'analytics.activeDays': { en: 'active days', ru: 'активных дней' },
    'analytics.mostActiveDay': { en: 'Most Active Day', ru: 'Самый активный день' },
    'analytics.weekly': { en: 'Weekly', ru: 'Неделя' },
    'analytics.less': { en: 'Less', ru: 'Меньше' },
    'analytics.more': { en: 'More', ru: 'Больше' },

    
    'chart.week': { en: 'Week', ru: 'Неделя' },
    'chart.month': { en: 'Month', ru: 'Месяц' },
    'chart.noDataSelectedPeriod': { en: 'No data available for the selected period', ru: 'Нет данных за выбранный период' },

    
    'quickActions.title': { en: 'Quick Actions', ru: 'Быстрые действия' },
    'quickActions.todayTasks': { en: "Today's Tasks", ru: 'Задачи на сегодня' },
    'quickActions.dueToday': { en: 'Due today', ru: 'С дедлайном сегодня' },
    'quickActions.overdue': { en: 'Overdue', ru: 'Просроченные' },
    'quickActions.pastDeadline': { en: 'Past deadline', ru: 'С прошедшим дедлайном' },
    'quickActions.highPriority': { en: 'High Priority', ru: 'Высокий приоритет' },
    'quickActions.importantTasks': { en: 'Important tasks', ru: 'Важные задачи' },

    
    'taskSummary.calculate': { en: 'Calculate Summary', ru: 'Рассчитать сводку' },

    
    'settings.title': { en: 'Settings', ru: 'Настройки' },
    'settings.appearance': { en: 'Appearance', ru: 'Внешний вид интерфейса' },
    'settings.language': { en: 'Language', ru: 'Язык' },
    'settings.features': { en: 'Features', ru: 'Функции' },
    'settings.timeEstimation': { en: 'Time Estimation', ru: 'Оценка времени' },
    'settings.timeEstimationResetHint': { en: 'Resets accumulated time estimation personalization', ru: 'Обнулит накопленную персонализацию расчета времени' },
    'settings.featurePredictionAccuracy': { en: 'Show prediction accuracy block', ru: 'Показывать блок точности прогноза' },
    'settings.featurePredictionAccuracyHint': { en: 'Displays model quality metrics in Smart Plan', ru: 'Показывает метрики качества модели в Умном плане' },
    'settings.about': { en: 'About', ru: 'О приложении' },
    'settings.version': { en: 'Task Tracker v1.0.0', ru: 'Трекер Задач v1.0.0' },
    'settings.description': { en: 'Your personal task management solution', ru: 'Ваше персональное решение для управления задачами' },
    'settings.themeGreen': { en: 'Light Green Theme', ru: 'Светло-зеленая тема' },
    'settings.themeBlue': { en: 'Light Blue Theme', ru: 'Светло-синяя тема' },
    'settings.themeDark': { en: 'Dark Theme', ru: 'Темная тема' },
    'settings.langEnglish': { en: 'English', ru: 'Английский' },
    'settings.close': { en: 'Close', ru: 'Закрыть' },

    
    'profile.editProfile': { en: 'Edit Profile', ru: 'Редактировать профиль' },
    'profile.pageTitle': { en: 'My Profile', ru: 'Мой профиль' },
    'profile.pageDescription': { en: 'View and update your account information', ru: 'Просматривайте и редактируйте информацию своего аккаунта' },
    'profile.name': { en: 'Name', ru: 'Имя' },
    'profile.email': { en: 'Email', ru: 'Email' },
    'profile.memberSince': { en: 'Member Since', ru: 'С нами с' },
    'profile.loading': { en: 'Loading profile...', ru: 'Загрузка профиля...' },
    'profile.quickActions': { en: 'Quick Actions', ru: 'Быстрые действия' },
    'profile.accountInfo': { en: 'Account Information', ru: 'Информация об аккаунте' },
    'profile.userId': { en: 'User ID', ru: 'ID пользователя' },
    'profile.emailStatus': { en: 'Email Status', ru: 'Статус email' },
    'profile.emailVerified': { en: 'Verified', ru: 'Подтвержден' },
    'profile.emailNotVerified': { en: 'Not verified', ru: 'Не подтвержден' },
    'profile.verifyBanner': { en: 'Please verify your email to keep your account information up to date and secure.', ru: 'Подтвердите ваш email, чтобы изменения аккаунта и восстановление доступа работали корректно.' },
    'profile.pendingEmail': { en: 'Pending Email', ru: 'Новый email в ожидании' },
    'profile.resendVerification': { en: 'Resend Verification Email', ru: 'Отправить письмо повторно' },
    'profile.resendVerificationSending': { en: 'Sending email...', ru: 'Отправка письма...' },
    'profile.resendVerificationCooldown': { en: 'Resend available in', ru: 'Повторная отправка через' },
    'profile.verifyResent': { en: 'Verification email sent', ru: 'Письмо для подтверждения отправлено' },
    'profile.verifyResentDev': { en: 'Verification link logged on server', ru: 'Ссылка подтверждения выведена в лог сервера' },
    'profile.verifyResendFailed': { en: 'Failed to resend verification email', ru: 'Не удалось отправить письмо повторно' },
    'profile.emailChangeRequested': { en: 'Email change requested. Confirm it from your current inbox.', ru: 'Запрос на смену email отправлен. Подтвердите его через вашу текущую почту.' },
    'profile.verifyTitle': { en: 'Email Verification', ru: 'Подтверждение email' },
    'profile.verifyLoading': { en: 'Verifying your email...', ru: 'Подтверждаем ваш email...' },
    'profile.verifySuccess': { en: 'Email verified successfully', ru: 'Email успешно подтвержден' },
    'profile.verifyFailed': { en: 'Failed to verify email', ru: 'Не удалось подтвердить email' },
    'profile.verifyMissingToken': { en: 'Verification token is missing', ru: 'Отсутствует токен подтверждения' },
    'profile.emailChangeTitle': { en: 'Confirm Email Change', ru: 'Подтверждение смены email' },
    'profile.emailChangeLoading': { en: 'Confirming email change...', ru: 'Подтверждаем смену email...' },
    'profile.emailChangeSuccess': { en: 'Email changed successfully. Please verify your new email.', ru: 'Email успешно изменен. Теперь подтвердите новый адрес.' },
    'profile.emailChangeFailed': { en: 'Failed to confirm email change', ru: 'Не удалось подтвердить смену email' },
    'profile.emailChangeCancelled': { en: 'Email change request cancelled', ru: 'Запрос на смену email отменен' },
    'profile.cancelEmailChange': { en: 'Cancel', ru: 'Отмена' },
    'profile.emailChangeMissingToken': { en: 'Email change token is missing', ru: 'Отсутствует токен смены email' },
    'profile.refresh': { en: 'Reload Data', ru: 'Обновить данные' },
    'profile.saving': { en: 'Saving...', ru: 'Сохранение...' },
    'profile.save': { en: 'Save', ru: 'Сохранить' },
    'profile.cancel': { en: 'Cancel', ru: 'Отмена' },
    'profile.nameRequired': { en: 'Name is required', ru: 'Имя обязательно' },
    'profile.emailRequired': { en: 'Email is required', ru: 'Email обязателен' },
    'profile.emailInvalid': { en: 'Invalid email format', ru: 'Некорректный формат email' },
    'profile.avatar': { en: 'Avatar', ru: 'Аватар' },
    'profile.uploadAvatar': { en: 'Upload Avatar', ru: 'Загрузить аватар' },
    'profile.removeAvatar': { en: 'Remove Avatar', ru: 'Удалить аватар' },
    'profile.avatarButton': { en: 'Edit', ru: 'Фото' },
    'profile.uploadPhotoMenu': { en: 'Upload...', ru: 'Загрузить...' },
    'profile.removePhotoMenu': { en: 'Remove', ru: 'Удалить' },
    'profile.avatarInvalidType': { en: 'Please choose an image file', ru: 'Выберите файл изображения' },
    'profile.avatarTooLarge': { en: 'Avatar must be smaller than 5 MB', ru: 'Аватар должен быть меньше 5 МБ' },
    'profile.avatarProcessFailed': { en: 'Failed to process avatar image', ru: 'Не удалось обработать изображение аватара' },
    'profile.avatarUpdated': { en: 'Avatar updated successfully', ru: 'Аватар успешно обновлен' },
    'profile.avatarUpdateFailed': { en: 'Failed to update avatar', ru: 'Не удалось обновить аватар' },
    'profile.telegramStatus': { en: 'Telegram', ru: 'Telegram' },
    'profile.telegramLinked': { en: 'Linked', ru: 'Привязан' },
    'profile.telegramNotLinked': { en: 'Not linked', ru: 'Не привязан' },
    'profile.telegramLink': { en: 'Link Telegram', ru: 'Привязать Telegram' },
    'profile.telegramUnlink': { en: 'Unlink Telegram', ru: 'Отвязать Telegram' },
    'profile.telegramOpenBot': { en: 'Open bot to confirm linking', ru: 'Открыть бота для подтверждения' },
    'profile.telegramLinkedAt': { en: 'Linked at', ru: 'Привязан' },
    'profile.telegramLinkCreated': { en: 'Telegram linking link created', ru: 'Ссылка для привязки Telegram создана' },
    'profile.telegramLinkCreateFailed': { en: 'Failed to create Telegram linking link', ru: 'Не удалось создать ссылку привязки Telegram' },
    'profile.telegramLinkedSuccess': { en: 'Telegram account linked successfully', ru: 'Telegram-аккаунт успешно привязан' },
    'profile.telegramUnlinked': { en: 'Telegram account unlinked', ru: 'Telegram-аккаунт отвязан' },
    'profile.telegramUnlinkFailed': { en: 'Failed to unlink Telegram account', ru: 'Не удалось отвязать Telegram-аккаунт' },
    'profile.telegramAlreadyLinked': { en: 'This Telegram account is already linked to another user', ru: 'Этот Telegram-аккаунт уже привязан к другому пользователю' },
    'profile.telegramLinkExpired': { en: 'Telegram linking link is invalid or expired', ru: 'Ссылка привязки Telegram недействительна или устарела' },
    'profile.personalizationReset': { en: 'Reset personalization', ru: 'Сбросить персонализацию' },
    'profile.personalizationResetConfirm': { en: 'Reset personalization data and start learning from scratch?', ru: 'Сбросить данные персонализации и начать обучение заново?' },
    'profile.personalizationResetSuccess': { en: 'Personalization reset successfully', ru: 'Персонализация успешно сброшена' },
    'profile.personalizationResetFailed': { en: 'Failed to reset personalization', ru: 'Не удалось сбросить персонализацию' },
    'profile.deleteAccountTitle': { en: 'Delete Account', ru: 'Удаление аккаунта' },
    'profile.deleteAccountDescription': { en: 'Request a confirmation code by email and enter it to permanently delete your account.', ru: 'Запросите код подтверждения по email и введите его, чтобы безвозвратно удалить аккаунт.' },
    'profile.deleteAccountDescriptionNoEmail': { en: 'Enter your current password to permanently delete your account.', ru: 'Введите текущий пароль, чтобы безвозвратно удалить аккаунт.' },
    'profile.deleteAccountVerificationRequired': { en: 'Email verification is required to delete the account', ru: 'Для удаления аккаунта нужно подтвердить email' },
    'profile.deleteAccountCodeLabel': { en: 'Deletion code', ru: 'Код удаления' },
    'profile.deleteAccountCodeRequired': { en: 'Deletion code is required', ru: 'Код удаления обязателен' },
    'profile.deleteAccountSendCode': { en: 'Send deletion code', ru: 'Отправить код удаления' },
    'profile.deleteAccountCodeSending': { en: 'Sending deletion code...', ru: 'Отправка кода удаления...' },
    'profile.deleteAccountAction': { en: 'Delete account', ru: 'Удалить аккаунт' },
    'profile.deleteAccountActionSoft': { en: 'Delete my account', ru: 'Удалить мой аккаунт' },
    'profile.deleteAccountCooldown': { en: 'Retry in', ru: 'Повторить через' },
    'profile.deleteAccountCodeSent': { en: 'Account deletion code sent to your email', ru: 'Код удаления аккаунта отправлен на ваш email' },
    'profile.deleteAccountCodeSentDev': { en: 'Account deletion code logged on server', ru: 'Код удаления аккаунта выведен в логи сервера' },
    'profile.deleteAccountConfirm': { en: 'Delete your account permanently?', ru: 'Удалить аккаунт без возможности восстановления?' },
    'profile.deleteAccountSuccess': { en: 'Account deleted successfully', ru: 'Аккаунт успешно удален' },
    'profile.deleteAccountFailed': { en: 'Failed to delete account', ru: 'Не удалось удалить аккаунт' },
    'profile.deleteAccountInvalidPassword': { en: 'Invalid current password', ru: 'Неверный текущий пароль' },
    'profile.deleteAccountIrreversible': { en: 'This action cannot be undone', ru: 'Действие необратимо' },

    
    'password.title': { en: 'Change Password', ru: 'Сменить пароль' },
    'password.current': { en: 'Current Password', ru: 'Текущий пароль' },
    'password.new': { en: 'New Password', ru: 'Новый пароль' },
    'password.confirm': { en: 'Confirm Password', ru: 'Подтвердите пароль' },
    'password.change': { en: 'Change Password', ru: 'Сменить пароль' },
    'password.changing': { en: 'Changing...', ru: 'Смена пароля...' },
    'password.codeSending': { en: 'Sending code...', ru: 'Отправка кода...' },
    'password.changeDisabledTitle': { en: 'Verify your email first', ru: 'Сначала подтвердите email' },
    'password.changeDisabledText': { en: 'Password changes are available only for accounts with a verified email.', ru: 'Смена пароля доступна только для аккаунтов с подтвержденной почтой.' },
    'password.codeLabel': { en: 'Confirmation Code', ru: 'Код подтверждения' },
    'password.codeHint': { en: 'We will send a 6-digit code to your verified email.', ru: 'Мы отправим 6-значный код на вашу подтвержденную почту.' },
    'password.codeSent': { en: 'Confirmation code sent', ru: 'Код подтверждения отправлен' },
    'password.codeSentDev': { en: 'Confirmation code logged on server', ru: 'Код подтверждения выведен в лог сервера' },
    'password.codeRequired': { en: 'Confirmation code is required', ru: 'Код подтверждения обязателен' },
    'password.sendCode': { en: 'Send Code', ru: 'Отправить код' },
    'password.confirmChange': { en: 'Confirm Password Change', ru: 'Подтвердить смену пароля' },
    'password.codeDeliveryCooldown': { en: 'Resend code in', ru: 'Повторная отправка кода через' },
    'password.resetTitle': { en: 'Reset Password', ru: 'Сброс пароля' },
    'password.resetDescription': { en: 'Create a new password for your account.', ru: 'Создайте новый пароль для своего аккаунта.' },
    'password.resetAction': { en: 'Reset Password', ru: 'Сбросить пароль' },
    'password.sendResetLink': { en: 'Send Reset Link', ru: 'Отправить ссылку' },
    'password.sendResetLinkCooldown': { en: 'Send again in', ru: 'Повторная отправка через' },
    'password.resetSent': { en: 'Password reset email sent', ru: 'Письмо для сброса пароля отправлено' },
    'password.resetSentGeneric': { en: 'If the account exists, a password reset email has been sent', ru: 'Если аккаунт существует, письмо для сброса пароля уже отправлено' },
    'password.resetSentDev': { en: 'Password reset link logged on server', ru: 'Ссылка для сброса пароля выведена в лог сервера' },
    'password.resetSuccess': { en: 'Password reset successfully', ru: 'Пароль успешно сброшен' },
    'password.resetFailed': { en: 'Failed to reset password', ru: 'Не удалось сбросить пароль' },
    'password.resetMissingToken': { en: 'Reset token is missing', ru: 'Отсутствует токен сброса пароля' },
    'password.currentRequired': { en: 'Current password is required', ru: 'Текущий пароль обязателен' },
    'password.newRequired': { en: 'New password is required', ru: 'Новый пароль обязателен' },
    'password.confirmRequired': { en: 'Please confirm your password', ru: 'Подтвердите пароль' },

    
    'login.welcome': { en: 'Welcome to Task Tracker', ru: 'Добро пожаловать в Трекер\u00A0Задач' },
    'login.description': { en: 'A modern, intuitive task management solution designed to boost your productivity and help you stay organized.', ru: 'Современное и интуитивное решение для управления задачами, разработанное для повышения вашей продуктивности и организованности.' },
    'login.easyManagement': { en: 'Easy Task Management', ru: 'Простой контроль' },
    'login.easyManagementDesc': { en: 'Add, complete, and track tasks with a simple interface', ru: 'Управляйте задачами в пару кликов' },
    'login.customThemes': { en: 'Customizable Themes', ru: 'Настраиваемые темы' },
    'login.customThemesDesc': { en: 'Choose from beautiful themes to match your style', ru: 'Выбирайте из красивых тем под ваш стиль' },
    'login.progressTracking': { en: 'Progress Tracking', ru: 'Отслеживание прогресса' },
    'login.progressTrackingDesc': { en: 'Visual statistics to monitor your productivity', ru: 'Визуальная статистика для мониторинга продуктивности' },
    'login.loginTitle': { en: 'Login to Get Started', ru: 'Войдите, чтобы начать' },
    'login.email': { en: 'Email', ru: 'Email' },
    'login.password': { en: 'Password', ru: 'Пароль' },
    'login.loginButton': { en: 'Login', ru: 'Войти' },
    'login.forgotPassword': { en: 'Forgot password?', ru: 'Забыли пароль?' },
    'login.noAccount': { en: "Don't have an account?", ru: 'Нет аккаунта?' },
    'login.createAccount': { en: 'Create one now', ru: 'Создать сейчас' },
    'login.haveAccount': { en: 'Already have an account?', ru: 'Уже есть аккаунт?' },
    'login.loginInstead': { en: 'Login instead', ru: 'Войти' },
    'login.register': { en: 'Create Account', ru: 'Создать аккаунт' },
    'login.fullName': { en: 'Full Name', ru: 'Полное имя' },
    'login.confirmPassword': { en: 'Confirm Password', ru: 'Подтвердите пароль' },
    'login.telegramAuthInProgress': { en: 'Signing in with Telegram...', ru: 'Выполняем вход через Telegram...' },
    'login.telegramUnavailable': { en: 'This Telegram account is not linked to Taskly yet', ru: 'Этот Telegram-аккаунт пока не привязан к Taskly' },
    'login.telegramAuthInvalid': { en: 'Telegram authorization data is invalid', ru: 'Данные авторизации Telegram недействительны' },
    'login.telegramAuthExpired': { en: 'Telegram authorization data has expired. Reopen the mini app.', ru: 'Данные авторизации Telegram устарели. Откройте мини-приложение заново.' },

    
    'common.save': { en: 'Save', ru: 'Сохранить' },
    'common.cancel': { en: 'Cancel', ru: 'Отмена' },
    'common.close': { en: 'Close', ru: 'Закрыть' },
    'common.delete': { en: 'Delete', ru: 'Удалить' },
    'common.edit': { en: 'Edit', ru: 'Редактировать' },
    'common.loggedOut': { en: 'You have been logged out.', ru: 'Вы вышли из системы.' },
    'common.taskAdded': { en: 'Task added successfully!', ru: 'Задача успешно добавлена!' },
    'common.taskAddFailed': { en: 'Failed to add task. Please try again later.', ru: 'Не удалось добавить задачу. Пожалуйста, попробуйте позже.' },
    'common.profileLoadFailed': { en: 'Failed to load profile data', ru: 'Не удалось загрузить данные профиля' },
    'common.profileUpdated': { en: 'Profile updated successfully', ru: 'Профиль успешно обновлен' },
    'common.profileUpdateFailed': { en: 'Failed to update profile', ru: 'Не удалось обновить профиль' },
    'common.passwordsNotMatch': { en: 'Passwords do not match', ru: 'Пароли не совпадают' },
    'common.passwordChanged': { en: 'Password changed successfully', ru: 'Пароль успешно изменен' },
    'common.passwordChangeFailed': { en: 'Failed to change password', ru: 'Не удалось изменить пароль' },
    'common.taskLoadFailed': { en: 'Failed to load tasks. Please try again later.', ru: 'Не удалось загрузить задачи. Пожалуйста, попробуйте позже.' },
    'common.taskStatusUpdated': { en: 'Task status updated successfully', ru: 'Статус задачи успешно обновлен' },
    'common.taskStatusUpdateFailed': { en: 'Failed to update task status. Please try again later.', ru: 'Не удалось обновить статус задачи. Пожалуйста, попробуйте позже.' },
    'common.confirmDeleteTask': { en: 'Are you sure you want to delete this task?', ru: 'Вы уверены, что хотите удалить эту задачу?' },
    'common.taskDeleted': { en: 'Task deleted successfully', ru: 'Задача успешно удалена' },
    'common.taskDeleteFailed': { en: 'Failed to delete task. Please try again later.', ru: 'Не удалось удалить задачу. Пожалуйста, попробуйте позже.' },
    'common.taskUpdated': { en: 'Task updated successfully!', ru: 'Задача успешно обновлена!' },
    'common.taskUpdateFailed': { en: 'Failed to update task. Please try again later.', ru: 'Не удалось обновить задачу. Пожалуйста, попробуйте позже.' },
    'common.loginSuccess': { en: 'Login successful!', ru: 'Вход выполнен успешно!' },
    'common.invalidCredentials': { en: 'Invalid credentials', ru: 'Неверные учетные данные' },
    'common.nameRequired': { en: 'Name is required, must be at least 2 characters long and contain only letters and spaces.', ru: 'Имя обязательно, должно быть не менее 2 символов и содержать только буквы и пробелы.' },
    'common.allFieldsRequired': { en: 'All fields are required.', ru: 'Все поля обязательны для заполнения.' },
    'common.validEmailRequired': { en: 'Please enter a valid email address.', ru: 'Пожалуйста, введите корректный email адрес.' },
    'common.passwordMinLength': { en: 'Password must be at least 6 characters.', ru: 'Пароль должен содержать не менее 6 символов.' },
    'common.registrationSuccess': { en: 'Registration successful!', ru: 'Регистрация прошла успешно!' },
    'common.registrationFailed': { en: 'Registration failed!', ru: 'Регистрация не удалась!' },
    'common.pageNotFound': { en: 'Page not found', ru: 'Страница не найдена' },

    
    'auth.mailAlreadyExists': { en: 'An account with this email already exists', ru: 'Аккаунт с таким email уже существует' },
    'auth.emailAlreadyInUse': { en: 'This email is already in use', ru: 'Этот email уже используется' },
    'auth.currentPasswordIncorrect': { en: 'Current password is incorrect', ru: 'Текущий пароль введён неверно' },
    'auth.userNotFound': { en: 'User not found', ru: 'Пользователь не найден' },
    'auth.emailNotVerified': { en: 'Email is not verified', ru: 'Email не подтвержден' },
    'auth.emailAlreadyVerified': { en: 'Email is already verified', ru: 'Email уже подтверждён' },
    'auth.verificationTokenRequired': { en: 'Verification token is required', ru: 'Необходим токен подтверждения' },
    'auth.verificationLinkInvalid': { en: 'Verification link is invalid or expired', ru: 'Ссылка подтверждения недействительна или устарела' },
    'auth.resetTokenAndPasswordRequired': { en: 'Token and new password are required', ru: 'Нужны токен и новый пароль' },
    'auth.resetLinkInvalid': { en: 'Reset link is invalid or expired', ru: 'Ссылка для сброса недействительна или устарела' },
    'auth.passwordChangeCodeInvalid': { en: 'Password change code is invalid or expired', ru: 'Код смены пароля неверен или истек' },
    'auth.passwordChangeRequestNotFound': { en: 'Password change request not found', ru: 'Запрос на смену пароля не найден' },
    'auth.emailChangeTokenRequired': { en: 'Email change token is required', ru: 'Необходим токен смены email' },
    'auth.emailChangeLinkInvalid': { en: 'Email change link is invalid or expired', ru: 'Ссылка смены email недействительна или устарела' },
    'auth.emailChangeRequestCancelled': { en: 'Email change request cancelled', ru: 'Запрос на смену email отменен' },
    'auth.serverError': { en: 'Server error. Please try again later.', ru: 'Ошибка сервера. Попробуйте позже.' },

    
    'analytics.description': { en: 'Detailed insights into your task management', ru: 'Подробная информация о вашем управлении задачами' },
    'analytics.comingSoon': { en: 'Analytics content coming soon', ru: 'Содержимое аналитики скоро появится' },
  };

  constructor() {
    this.loadLanguage();
  }

  loadLanguage() {
    const savedLang = localStorage.getItem('language') as Language;
    if (savedLang) {
      this.currentLanguage.set(savedLang);
    }
  }

  setLanguage(lang: Language) {
    this.currentLanguage.set(lang);
    localStorage.setItem('language', lang);
  }

  translate(key: string): string {
    const translation = this.translations[key];
    if (!translation) {
      console.warn(`Translation missing for key: ${key}`);
      return key;
    }
    return translation[this.currentLanguage()];
  }

  t(key: string): string {
    return this.translate(key);
  }

  tApi(message?: string | null, fallbackKey = 'auth.serverError'): string {
    if (!message) {
      return this.t(fallbackKey);
    }

    const normalized = message.trim().toLowerCase();
    const mappedKey = this.apiMessageKeyMap[normalized];
    return mappedKey ? this.t(mappedKey) : message;
  }
}
