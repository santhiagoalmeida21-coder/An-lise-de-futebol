import { User, AnalysisRecord } from '../types';

const USERS_KEY = 'ssa_users';
const HISTORY_KEY = 'ssa_history';
const DEVICE_ID_KEY = 'ssa_device_id';
const CURRENT_USER_KEY = 'ssa_current_user';

// Initialize Device ID
export const getDeviceId = (): string => {
  let deviceId = localStorage.getItem(DEVICE_ID_KEY);
  if (!deviceId) {
    deviceId = crypto.randomUUID();
    localStorage.setItem(DEVICE_ID_KEY, deviceId);
  }
  return deviceId;
};

// Initialize default data
const initStorage = () => {
  if (!localStorage.getItem(USERS_KEY)) {
    localStorage.setItem(USERS_KEY, JSON.stringify([]));
  }
  if (!localStorage.getItem(HISTORY_KEY)) {
    localStorage.setItem(HISTORY_KEY, JSON.stringify([]));
  }
};

initStorage();

export const getUsers = (): User[] => {
  const stored = localStorage.getItem(USERS_KEY);
  return stored ? JSON.parse(stored) : [];
};

export const saveUser = (user: User): void => {
  const users = getUsers();
  users.push(user);
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
};

export const updateUser = (updatedUser: User): void => {
  const users = getUsers();
  const index = users.findIndex(u => u.username === updatedUser.username);
  if (index !== -1) {
    users[index] = updatedUser;
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
    
    // Update session if it's the current user
    const session = getCurrentUserSession();
    if (session && session.username === updatedUser.username) {
      localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(updatedUser));
    }
  }
};

export const checkDailyReset = (user: User): User => {
  const today = new Date().toISOString().split('T')[0];
  if (user.lastReset !== today) {
    const updated = { ...user, dailyCount: 0, lastReset: today };
    updateUser(updated);
    return updated;
  }
  return user;
};

export const getCurrentUserSession = (): User | null => {
  const stored = localStorage.getItem(CURRENT_USER_KEY);
  if (!stored) return null;
  const user = JSON.parse(stored);
  // Always refresh from "DB" to get latest counts
  const freshUser = getUsers().find(u => u.username === user.username);
  return freshUser ? checkDailyReset(freshUser) : null;
};

export const loginUserSession = (user: User) => {
  const userWithReset = checkDailyReset(user);
  localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(userWithReset));
  return userWithReset;
};

export const logoutUserSession = () => {
  localStorage.removeItem(CURRENT_USER_KEY);
};

export const saveAnalysis = (record: AnalysisRecord) => {
  const stored = localStorage.getItem(HISTORY_KEY);
  const history: AnalysisRecord[] = stored ? JSON.parse(stored) : [];
  history.unshift(record); // Add to top
  localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
};

export const getHistory = (username: string): AnalysisRecord[] => {
  const stored = localStorage.getItem(HISTORY_KEY);
  const history: AnalysisRecord[] = stored ? JSON.parse(stored) : [];
  return history.filter(h => h.username === username);
};
