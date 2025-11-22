export type UserRole = 'ADMIN' | 'PREMIUM' | 'FREE';

export interface User {
  username: string;
  password?: string; // stored plainly for this demo as per requirements
  role: UserRole;
  dailyCount: number;
  lastReset: string; // YYYY-MM-DD
  deviceID?: string;
}

export interface AnalysisRecord {
  id: string;
  username: string;
  date: string; // ISO String
  result: string; // Markdown content
}

export type ViewState = 
  | 'SPLASH'
  | 'LOGIN_USER' 
  | 'LOGIN_PREMIUM' 
  | 'LOGIN_ADMIN'
  | 'REGISTER'
  | 'DASHBOARD'
  | 'ADMIN_PANEL'
  | 'ANALYSIS_SELECT'
  | 'ANALYSIS_PROCESS'
  | 'ANALYSIS_RESULT'
  | 'HISTORY'
  | 'LIMIT_REACHED';
