import React, { useState, useEffect } from 'react';
import { Folder, getFolders, createFolder, addChatToFolder, deleteFolder, removeChatFromFolder, getSettings, Settings } from '../utils/storage';
import { findChatElement, makeChatsDraggable } from '../utils/dom';
import './App.css';

const translations = {
    'zh-TW': {
        header: '資料夾',
        newFolderTitle: '建立新資料夾',
        placeholder: '資料夾名稱...',
        emptyState: '尚未建立資料夾',
        emptyFolder: '無對話',
        deleteConfirm: '確定要刪除此資料夾嗎？',
        removeTitle: '從資料夾移除',
        deleteTitle: '刪除資料夾'
    },
    'en': {
        header: 'Folders',
        newFolderTitle: 'New Folder',
        placeholder: 'Folder name...',
        emptyState: 'No folders created',
        emptyFolder: 'No chats',
        deleteConfirm: 'Delete this folder?',
        removeTitle: 'Remove from folder',
        deleteTitle: 'Delete Folder'
    }
};

const App: React.FC = () => {
    const [folders, setFolders] = useState<Folder[]>([]);
    const [settings, setSettings] = useState<Settings>({ language: 'zh-TW' });
    const [newFolderName, setNewFolderName] = useState('');
    const [isCreating, setIsCreating] = useState(false);
    const [dragOverFolderId, setDragOverFolderId] = useState<string | null>(null);

    useEffect(() => {
        // Initial load
        getFolders().then(setFolders);
        getSettings().then(setSettings);

        // Listen for storage changes (sync across tabs/popup)
        const handleStorageChange = (changes: { [key: string]: chrome.storage.StorageChange }, areaName: string) => {
            if (areaName === 'sync') {
                if (changes['sync:folders']) {
                    setFolders(changes['sync:folders'].newValue || []);
                }
                if (changes['sync:settings']) {
                    setSettings(changes['sync:settings'].newValue || { language: 'zh-TW' });
                }
            }
        };
        chrome.storage.onChanged.addListener(handleStorageChange);

        const interval = setInterval(() => {
            makeChatsDraggable((chatId, e) => {
                // This callback is mainly for us to know it happened
            });
        }, 1500);

        return () => {
            clearInterval(interval);
            chrome.storage.onChanged.removeListener(handleStorageChange);
        };
    }, []);

    const t = translations[settings.language] || translations['zh-TW'];

    const handleCreateFolder = async () => {
        if (!newFolderName.trim()) return;
        const updated = await createFolder(newFolderName);
        // setFolders(updated); // Storage listener updates state now
        setNewFolderName('');
        setIsCreating(false);
    };

    const [expandedFolderId, setExpandedFolderId] = useState<string | null>(null);

    const handleDrop = async (e: React.DragEvent, folderId: string) => {
        e.preventDefault();
        setDragOverFolderId(null);

        let chatData: { id: string, title: string } | null = null;

        try {
            const json = e.dataTransfer.getData('application/json');
            if (json) {
                chatData = JSON.parse(json);
            }
        } catch (err) {
            console.error('Failed to parse chat data', err);
        }

        // Fallback for simple ID
        if (!chatData) {
            const rawId = e.dataTransfer.getData('connection/chat-id') || e.dataTransfer.getData('text/plain');
            if (rawId) chatData = { id: rawId, title: rawId };
        }

        if (chatData) {
            await addChatToFolder(folderId, chatData);
            // setFolders updated via listener
        }
    };

    const handleDragOver = (e: React.DragEvent, folderId: string) => {
        e.preventDefault();
        e.stopPropagation();
        e.dataTransfer.dropEffect = 'copy';
        if (dragOverFolderId !== folderId) {
            setDragOverFolderId(folderId);
        }
    };

    const handleDragLeave = () => {
        setDragOverFolderId(null);
    };

    const toggleFolder = (id: string) => {
        setExpandedFolderId(expandedFolderId === id ? null : id);
    };

    const openChat = (id: string) => {
        const el = findChatElement(id);
        if (el) {
            el.click();
            return;
        }

        const isHash = /^[a-fA-F0-9]{16,}$/i.test(id);
        if (isHash) {
            window.location.href = `https://gemini.google.com/app/${id}`;
        } else {
            alert(`Cannot navigate to chat "${id}" without a valid ID.`);
        }
    };

    const handleDeleteFolder = async (e: React.MouseEvent, folderId: string) => {
        e.stopPropagation();
        if (confirm(t.deleteConfirm)) {
            await deleteFolder(folderId);
        }
    };

    const handleRemoveChat = async (e: React.MouseEvent, folderId: string, chatId: string) => {
        e.stopPropagation();
        await removeChatFromFolder(folderId, chatId);
    };

    const [isAppCollapsed, setIsAppCollapsed] = useState(false);
    const [isNarrow, setIsNarrow] = useState(false);
    const rootRef = React.useRef<HTMLDivElement>(null);

    useEffect(() => {
        const sidebar = document.querySelector('bard-sidenav') || document.querySelector('nav') || document.querySelector('[role="navigation"]');

        if (!sidebar) return;

        const ro = new ResizeObserver(entries => {
            for (let entry of entries) {
                const narrow = entry.contentRect.width < 200;
                setIsNarrow(narrow);
            }
        });
        ro.observe(sidebar);
        return () => ro.disconnect();
    }, []);

    // --- Resize Logic ---
    const [height, setHeight] = useState<number | null>(null);
    const [isResizing, setIsResizing] = useState(false);
    const startYRef = React.useRef(0);
    const startHeightRef = React.useRef(0);

    useEffect(() => {
        const saved = localStorage.getItem('gemini_folders_height');
        if (saved) setHeight(parseInt(saved, 10));
    }, []);

    const startResizing = (e: React.MouseEvent) => {
        e.preventDefault();
        setIsResizing(true);
        startYRef.current = e.clientY;
        startHeightRef.current = rootRef.current?.offsetHeight || 0;

        document.addEventListener('mousemove', handleMouseMove);
        document.addEventListener('mouseup', stopResizing);
        document.body.style.cursor = 'ns-resize';
        document.body.style.userSelect = 'none';
    };

    const handleMouseMove = (e: MouseEvent) => {
        const dy = startYRef.current - e.clientY;
        const newHeight = Math.max(100, startHeightRef.current + dy);
        setHeight(newHeight);
    };

    const stopResizing = () => {
        setIsResizing(false);
        document.removeEventListener('mousemove', handleMouseMove);
        document.removeEventListener('mouseup', stopResizing);
        document.body.style.cursor = '';
        document.body.style.userSelect = '';

        if (rootRef.current) {
            localStorage.setItem('gemini_folders_height', String(rootRef.current.offsetHeight));
        }
    };

    const rootStyle: React.CSSProperties = height && !isAppCollapsed ? { height: `${height}px` } : {};

    return (
        <div
            ref={rootRef}
            className={`gemini-chat-folders-root ${isAppCollapsed ? 'collapsed' : ''} ${isNarrow ? 'narrow-mode' : ''}`}
            style={rootStyle}
        >
            {!isAppCollapsed && (
                <div
                    className={`resize-handle ${isResizing ? 'resizing' : ''}`}
                    onMouseDown={startResizing}
                    title="Drag to resize"
                />
            )}

            <div className="folder-header-row" onClick={() => setIsAppCollapsed(!isAppCollapsed)}>
                <div className="header-left">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" className="header-main-icon">
                        <path d="M20 6h-8l-2-2H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm0 12H4V8h16v10z" />
                    </svg>
                    <span className="header-label">{t.header}</span>
                </div>

                <div className="header-right">
                    <button
                        className="add-folder-btn"
                        onClick={(e) => { e.stopPropagation(); setIsCreating(!isCreating); }}
                        title={t.newFolderTitle}
                    >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z" />
                        </svg>
                    </button>

                    <span className={`header-chevron ${isAppCollapsed ? 'collapsed' : ''}`}>
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M7.41 8.59L12 13.17l4.59-4.58L18 10l-6 6-6-6 1.41-1.41z" />
                        </svg>
                    </span>
                </div>
            </div>

            {!isAppCollapsed && (
                <>
                    {isCreating && (
                        <div className="new-folder-input">
                            <input
                                type="text"
                                value={newFolderName}
                                onChange={(e) => setNewFolderName(e.target.value)}
                                placeholder={t.placeholder}
                                onKeyDown={(e) => e.key === 'Enter' && handleCreateFolder()}
                                autoFocus
                                onBlur={() => !newFolderName && setIsCreating(false)}
                            />
                        </div>
                    )}

                    <div className="folder-list">
                        {folders.map(folder => (
                            <div key={folder.id} className="folder-container">
                                <div
                                    className="folder-item"
                                    data-drag-over={dragOverFolderId === folder.id}
                                    onDrop={(e) => handleDrop(e, folder.id)}
                                    onDragOver={(e) => handleDragOver(e, folder.id)}
                                    onDragLeave={handleDragLeave}
                                    onClick={() => toggleFolder(folder.id)}
                                >
                                    <div className="folder-name">
                                        <span className={`folder-arrow ${expandedFolderId === folder.id ? 'open' : ''}`}>
                                            <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                                                <path fillRule="evenodd" d="M6.22 3.22a.75.75 0 0 1 1.06 0l4.25 4.25a.75.75 0 0 1 0 1.06l-4.25 4.25a.75.75 0 0 1-1.06-1.06L9.94 8 6.22 4.28a.75.75 0 0 1 0-1.06z" />
                                            </svg>
                                        </span>
                                        {folder.name}
                                    </div>
                                    <div className="folder-actions">
                                        <span className="count">{folder.chats?.length || 0}</span>
                                        <button
                                            className="delete-btn"
                                            onClick={(e) => handleDeleteFolder(e, folder.id)}
                                            title={t.deleteTitle}
                                        >
                                            🗑
                                        </button>
                                    </div>
                                </div>

                                {expandedFolderId === folder.id && (
                                    <div className="folder-contents">
                                        {(!folder.chats || folder.chats.length === 0) ? (
                                            <div className="empty-folder">{t.emptyFolder}</div>
                                        ) : (
                                            folder.chats.map((chat) => (
                                                <div
                                                    key={chat.id}
                                                    className="folder-chat-item"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        openChat(chat.id);
                                                    }}
                                                    title={chat.title}
                                                >
                                                    <div className="chat-info">
                                                        <span className="chat-icon">💬</span>
                                                        <span className="chat-title">{chat.title}</span>
                                                    </div>
                                                    <button
                                                        className="remove-chat-btn"
                                                        onClick={(e) => handleRemoveChat(e, folder.id, chat.id)}
                                                        title={t.removeTitle}
                                                    >
                                                        ✕
                                                    </button>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                )}
                            </div>
                        ))}
                        {folders.length === 0 && !isCreating && (
                            <div className="empty-state">
                                {t.emptyState}
                            </div>
                        )}
                    </div>
                </>
            )}
        </div>
    );
};

export default App;
