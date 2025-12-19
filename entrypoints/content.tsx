import { defineContentScript } from 'wxt/utils/define-content-script';
import ReactDOM from 'react-dom/client';
import App from '../components/App';

export default defineContentScript({
  matches: ['https://gemini.google.com/*'],
  cssInjectionMode: 'manifest',
  async main(ctx) {
    // console.log('Gemini Chat Folders: Content script loaded');

    const findSidebar = (): HTMLElement | null => {
      const possibleSelectors = [
        'nav',
        '[role="navigation"]',
        '.gmat-nav',
      ];

      for (const selector of possibleSelectors) {
        const el = document.querySelector(selector);
        if (el) return el as HTMLElement;
      }
      return null;
    };

    const mountUI = (sidebar: HTMLElement) => {
      // Manual mounting avoiding createShadowRootUi for now to fix build
      const existing = document.getElementById('gemini-chat-folders-container');
      if (existing) return;

      const container = document.createElement('div');
      container.id = 'gemini-chat-folders-container';

      try {
        // Priority 1: Insert before .desktop-controls (Settings button area)
        // We search for it globally or under sidebar to be safe, but we must use its DIRECT parent
        const desktopControls = sidebar.querySelector('.desktop-controls');

        if (desktopControls && desktopControls.parentNode) {
          // console.log('Gemini Chat Folders: Injecting before desktop-controls');
          desktopControls.parentNode.insertBefore(container, desktopControls);
        } else {
          // Priority 2: Append to .sidenav-with-history-container
          const historyContainer = sidebar.querySelector('.sidenav-with-history-container');
          if (historyContainer) {
            // console.log('Gemini Chat Folders: Appending to history container');
            historyContainer.appendChild(container);
          } else {
            // Fallback: Append to sidebar root
            // console.log('Gemini Chat Folders: Appending to sidebar root');
            sidebar.appendChild(container);
          }
        }
      } catch (err) {
        console.error('Gemini Chat Folders: Injection failed, falling back to append', err);
        // Ultimate fallback
        sidebar.appendChild(container);
      }

      const root = ReactDOM.createRoot(container);
      root.render(<App />);

      // Cleanup on invalidation
      ctx.onInvalidated(() => {
        root.unmount();
        container.remove();
      });
    };

    const observer = new MutationObserver((mutations, obs) => {
      const sidebar = findSidebar();
      if (sidebar) {
        // Double check if history container is ready
        if (sidebar.querySelector('.sidenav-with-history-container')) {
          // console.log('Gemini Chat Folders: Sidebar and History Container found', sidebar);
          mountUI(sidebar);
          obs.disconnect();
        }
      }
    });

    observer.observe(document.body, { childList: true, subtree: true });

    // Initial check
    setTimeout(() => {
      const initialSidebar = findSidebar();
      if (initialSidebar && initialSidebar.querySelector('.sidenav-with-history-container')) {
        mountUI(initialSidebar);
      }
    }, 1000); // Small delay to allow Angular to settle if fast load
  },
});
