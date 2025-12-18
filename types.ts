
export interface Note {
  id: string;
  title: string;
  content: string;
  updatedAt: number;
}

export interface Source {
  id: string;
  name: string;
  type: 'pdf' | 'txt';
  extractedText: string;
  uploadedAt: number;
}

export interface Notebook {
  id: string;
  name: string;
  notes: Note[];
  sources: Source[];
  createdAt: number;
}

export interface User {
  id: string;
  email: string;
  name: string;
  isGuest?: boolean;
}

export interface ChatMessage {
  role: 'user' | 'model';
  text: string;
  timestamp: number;
}
