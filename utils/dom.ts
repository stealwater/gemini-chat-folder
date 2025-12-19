export const findSidebar = (): HTMLElement | null => {
    // 1. Try finding by ARIA role
    // 2. Try common class names if ARIA fails
    // 3. Fallback to 'nav' tag

    const nav = document.querySelector('nav') || document.querySelector('[role="navigation"]');
    if (nav) return nav as HTMLElement;

    return null;
};

// Extracts 32-char hex ID from jslog or similar attributes
const extractId = (el: HTMLElement): string | null => {
    // 1. Try href (if it was a link) - kept for fallback
    const href = el.getAttribute('href');
    if (href) {
        const segments = href.split('/');
        const last = segments[segments.length - 1];
        if (last && last !== 'app') return last.split('?')[0];
    }

    // 2. Try jslog (most reliable for buttons)
    // format: "...;track:generic_click;BardVeMetadataKey:[...,["c_0494fcc0a6a4575e",...]]..."
    const jslog = el.getAttribute('jslog');
    if (jslog) {
        // Regex to find "c_<hex>"
        // valid hex: 0-9, a-f. Gemini IDs seem to be 16 chars.
        // Try to match specifically the c_ID pattern
        const match = jslog.match(/c_([a-fA-F0-9]{16})/);
        if (match && match[1]) {
            return match[1];
        } else {
            // console.log('[Gemini Chat Folders] Failed to extract ID from jslog:', jslog);
        }
    }

    // 3. Fallback: Check for data-id if we add it manually or if it exists
    const dataId = el.getAttribute('data-id');
    if (dataId) return dataId;

    // 4. Fallback: use title/text if no ID found (for temporary drag feedback at least)
    return null;
};

export const findChatElement = (chatId: string): HTMLElement | null => {
    const sidebar = findSidebar();
    if (!sidebar) return null;

    // Search for elements that might contain this ID
    // 1. Check jslog
    const buttons = sidebar.querySelectorAll('[jslog*="' + chatId + '"]');
    for (const btn of buttons) {
        if (extractId(btn as HTMLElement) === chatId) {
            return btn as HTMLElement;
        }
    }

    // 2. Check href (if it exists)
    const links = sidebar.querySelectorAll(`a[href*="${chatId}"]`);
    if (links.length > 0) return links[0] as HTMLElement;

    return null;
};

export const makeChatsDraggable = (onDragStart: (chat: { id: string, title: string }, event: DragEvent) => void) => {
    const sidebar = findSidebar();
    if (!sidebar) return; // We know sidebar exists from previous logs

    // Debug: Check for buttons/list items since they aren't links
    const potentialItems = sidebar.querySelectorAll('div[role="button"], li, a');

    /* Debug logs removed */

    potentialItems.forEach(el => {
        const l = el as HTMLElement;

        if (l.getAttribute('data-draggable-processed') === 'true') return;

        // Only treat as chat item if it looks like one (has distinct classes or attributes)
        // For now, let's try to grab *anything* in the nav that looks like a button
        // We might capture the "New Chat" button too, but that's okay for debug

        l.setAttribute('draggable', 'true');
        l.setAttribute('data-draggable-processed', 'true');

        l.addEventListener('dragstart', (e) => {
            const id = extractId(l);
            // Ensure cleaner title extraction (remove newlines, trim)
            let title = l.getAttribute('aria-label') || l.textContent?.replace(/\s+/g, ' ').trim() || 'Untitled Chat';
            if (title.endsWith(' ...')) title = title.substring(0, title.length - 4);

            // If no detected ID, we cannot link to it, but we can still store it by title? 
            // Ideally we need the ID. If no ID, use title as ID (fallback) to prevent app crash
            const finalId = id || title;

            // console.log('[Gemini Chat Folders] Drag started for:', { id: finalId, title });

            if (finalId && e.dataTransfer) {
                const data = JSON.stringify({ id: finalId, title });
                e.dataTransfer.setData('application/json', data);
                e.dataTransfer.setData('text/plain', title);
                e.dataTransfer.effectAllowed = 'copyMove';
                onDragStart({ id: finalId, title }, e);
            }
        });
    });
};
