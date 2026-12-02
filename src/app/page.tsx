import ChatWindow from '@/components/ChatWindow';
import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Qknows',
  description: 'Ask anything and get live verified, cited answers with Qknows.',
};

const Home = () => {
  return <ChatWindow />;
};

export default Home;
