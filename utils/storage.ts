import { browser } from 'wxt/browser';
import { v4 as uuidv4 } from 'uuid';

export interface Chat {
    id: string;
    title: string;
}

export interface Folder {
    id: string;
    name: string;
    chats: Chat[];
}

const STORAGE_KEY = 'sync:folders';
const SETTINGS_KEY = 'sync:settings';

export interface Settings {
    language: 'zh-TW' | 'en';
}

export const getSettings = async (): Promise<Settings> => {
    const res = await browser.storage.sync.get(SETTINGS_KEY);
    return res[SETTINGS_KEY] || { language: 'zh-TW' };
};

export const saveSettings = async (settings: Settings): Promise<void> => {
    await browser.storage.sync.set({ [SETTINGS_KEY]: settings });
};

export const getFolders = async (): Promise<Folder[]> => {
    const res = await browser.storage.sync.get(STORAGE_KEY);
    const stored = res[STORAGE_KEY] || [];
    // Migration: If stored has chatIds (string[]), convert to chats (Chat[])
    // This handles the transition from old to new data structure
    return stored.map((f: any) => {
        if (f.chatIds) {
            return {
                ...f,
                chats: f.chatIds.map((id: string) => ({ id, title: id })), // Temporary title fallback
                chatIds: undefined
            };
        }
        return f;
    }) as Folder[];
};

export const createFolder = async (name: string): Promise<Folder[]> => {
    const folders = await getFolders();
    const newFolder: Folder = { id: uuidv4(), name, chats: [] };
    const updated = [...folders, newFolder];
    await browser.storage.sync.set({ [STORAGE_KEY]: updated });
    return updated;
};

export const deleteFolder = async (id: string): Promise<Folder[]> => {
    const folders = await getFolders();
    const updated = folders.filter(f => f.id !== id);
    await browser.storage.sync.set({ [STORAGE_KEY]: updated });
    return updated;
};

export const addChatToFolder = async (folderId: string, chat: Chat): Promise<Folder[]> => {
    const folders = await getFolders();
    const updated = folders.map(f => {
        if (f.id === folderId) {
            // Check for duplicate by ID
            if (f.chats.some(c => c.id === chat.id)) return f;
            return { ...f, chats: [...f.chats, chat] };
        }
        return f;
    });
    await browser.storage.sync.set({ [STORAGE_KEY]: updated });
    return updated;
};

export const removeChatFromFolder = async (folderId: string, chatId: string): Promise<Folder[]> => {
    const folders = await getFolders();
    const updated = folders.map(f => {
        if (f.id === folderId) {
            return { ...f, chats: f.chats.filter(c => c.id !== chatId) };
        }
        return f;
    });
    await browser.storage.sync.set({ [STORAGE_KEY]: updated });
    return updated;
};

