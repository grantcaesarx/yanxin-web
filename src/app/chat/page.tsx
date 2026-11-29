import type { Metadata } from 'next';
import { ChatScreen } from '@/components/chat/chat-screen';

export const metadata: Metadata = {
  title: '聊聊你的本事',
};

export default function ChatPage() {
  return <ChatScreen />;
}