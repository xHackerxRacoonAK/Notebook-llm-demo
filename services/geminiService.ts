
import { GoogleGenAI } from "@google/genai";
import { Notebook, ChatMessage } from "../types";

export class GeminiService {
  private ai: GoogleGenAI;
  
  constructor() {
    this.ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
  }

  async chatWithNotebook(
    notebook: Notebook, 
    history: ChatMessage[], 
    userMessage: string
  ) {
    // Construct context from all notes and sources
    const notesContext = notebook.notes
      .map(n => `Note [${n.title}]: ${n.content}`)
      .join('\n\n');
    
    const sourcesContext = notebook.sources
      .map(s => `Source [${s.name}]: ${s.extractedText}`)
      .join('\n\n');

    const systemInstruction = `
      You are an expert AI assistant specialized in analyzing a user's personal notebook titled "${notebook.name}".
      
      Here is the content of the notebook:
      --- NOTES ---
      ${notesContext}
      
      --- SOURCE DOCUMENTS ---
      ${sourcesContext}
      
      Your goal is to answer questions based strictly on the provided content. 
      If the information isn't in the notes or sources, you may use your general knowledge, but clearly state that the information was not found in the notebook.
      Be concise, helpful, and use markdown for formatting.
    `;

    try {
      const response = await this.ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: [
          { role: 'user', parts: [{ text: userMessage }] }
        ],
        config: {
          systemInstruction,
          temperature: 0.7,
        }
      });

      return response.text || "I'm sorry, I couldn't generate a response.";
    } catch (error) {
      console.error("Gemini API Error:", error);
      throw error;
    }
  }

  async summarizeContent(text: string) {
    try {
      const response = await this.ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `Summarize the following text briefly and extract 3 key takeaways: \n\n${text}`,
      });
      return response.text;
    } catch (error) {
      console.error("Summarization Error:", error);
      return "Failed to summarize.";
    }
  }
}

export const gemini = new GeminiService();
