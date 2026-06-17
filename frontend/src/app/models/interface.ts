export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
}
export interface LoginPayload {
  email: string;
  password: string;
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
}

export interface RegisterResponse {
  message: string;
  verificationDelivery?: 'email' | 'log';
}

export interface refreshTokenResponse {
  accessToken: string;
  refreshToken: string;
}


export interface UserProfile {
  _id: string;
  name: string;
  email: string;
  avatar?: string | null;
  createdAt: string;
  updatedAt?: string;
  isEmailVerified?: boolean;
  pendingEmail?: string | null;
  telegramId?: string | null;
  telegramUsername?: string | null;
  telegramFirstName?: string | null;
  telegramLinkedAt?: string | null;
}

export interface TelegramLinkResponse {
  message: string;
  botUsername: string;
  deepLink: string;
  expiresAt: string;
  linked: boolean;
}

export interface Task {
  _id: string;
  title: string;
  description?: string;
  category?: string;
  priority?: string;
  done: boolean;
  date: Date;
  user: string;
  deadline?: Date;
  completedDate?: Date;
  estimatedTime?: number | null;
  estimatedLowerBound?: number | null;
  estimatedUpperBound?: number | null;
  estimateConfidence?: number | null;
  estimateConfidenceLabel?: 'low' | 'medium' | 'high' | null;
  estimateOutOfDistribution?: boolean;
  estimateWarnings?: string[];
  estimateModelVersion?: string | null;
  actualTime?: number | null;
  startedAt?: Date | null;
  timeSpent?: number;
  smartScore?: number;
}

export interface TaskStatistics {
  total: number;
  done: number;
  pending: number;
}

export interface PredictionResult {
  estimated_minutes: number;
  confidence?: number | null;
  confidence_score?: number | null;
  confidence_label?: 'low' | 'medium' | 'high' | null;
  lower_bound_minutes?: number | null;
  upper_bound_minutes?: number | null;
  out_of_distribution?: boolean;
  mention_detected?: boolean;
  used_fallback?: boolean;
  warnings?: string[];
  model_version: string;
}

export interface PredictionAccuracy {
  count: number;
  mape: number | null;
  mae: number | null;
  within_range_pct?: number | null;
  avg_confidence_pct?: number | null;
  ood_pct?: number | null;
  with_bounds_count?: number;
  with_confidence_count?: number;
  ood_count?: number;
  confidence_breakdown?: {
    low: number;
    medium: number;
    high: number;
  };
}
