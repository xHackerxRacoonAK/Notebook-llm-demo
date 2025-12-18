
import { Notebook, User } from '../types';

const STORAGE_KEY_NOTEBOOKS = 'notellm_notebooks';
const STORAGE_KEY_USER = 'notellm_user';
const STORAGE_KEY_THEME = 'notellm_theme';

export const storage = {
  getNotebooks: (): Notebook[] => {
    const data = localStorage.getItem(STORAGE_KEY_NOTEBOOKS);
    return data ? JSON.parse(data) : [];
  },
  
  saveNotebooks: (notebooks: Notebook[]) => {
    localStorage.setItem(STORAGE_KEY_NOTEBOOKS, JSON.stringify(notebooks));
  },

  getUser: (): User | null => {
    const data = localStorage.getItem(STORAGE_KEY_USER);
    return data ? JSON.parse(data) : null;
  },

  saveUser: (user: User | null) => {
    if (user) {
      localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(user));
    } else {
      localStorage.removeItem(STORAGE_KEY_USER);
    }
  },

  getTheme: (): 'light' | 'dark' => {
    return (localStorage.getItem(STORAGE_KEY_THEME) as 'light' | 'dark') || 'light';
  },

  setTheme: (theme: 'light' | 'dark') => {
    localStorage.setItem(STORAGE_KEY_THEME, theme);
  }
};
