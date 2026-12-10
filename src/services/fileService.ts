import { fileToBase64 } from "../lib/utils";

export class FileService {
  async convertPdfToText(file: File): Promise<string> {
    // Placeholder implementation - for prototype, we treat PDF as binary
    // In production, integrate pdfjs-dist for proper text extraction
    return `[PDF file: ${file.name}, size: ${file.size} bytes]`;
  }

  async convertAudioToBase64(file: File): Promise<string> {
    return fileToBase64(file);
  }

  getFileInfo(file: File): { name: string; type: string; size: number; } {
    return { name: file.name, type: file.type || "unknown", size: file.size };
  }
}

export const fileService = new FileService();