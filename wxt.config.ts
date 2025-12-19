import { defineConfig } from 'wxt';

// See https://wxt.dev/api/config.html
export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  manifest: {
    permissions: ['storage'],
    host_permissions: ['https://gemini.google.com/*'],
    name: "Gemini Chat Folders",
    description: "Organize your Gemini chats into folders.",
  }
});
