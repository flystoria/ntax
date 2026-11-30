import { createRoot } from 'react-dom/client';
import { NtaxChatApp } from './components/agents/NtaxChatApp';

const main = document.querySelector('main');

if (main) {
  main.style.height = 'calc(100vh - 76px)';
  main.style.minHeight = '0';
  main.style.overflow = 'hidden';
  main.style.boxSizing = 'border-box';
  main.parentElement?.style.setProperty('min-height', '0');
  main.parentElement?.style.setProperty('overflow', 'hidden');
  main.innerHTML = '<div id="ntax-react-chat-root" class="h-full w-full"></div>';
  const root = document.getElementById('ntax-react-chat-root');
  if (root) createRoot(root).render(<NtaxChatApp />);
}
