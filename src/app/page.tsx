import ChatWindow from '@/components/ChatWindow';
import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Qknow — Where Knowledge Begins',
  description: 'Ask anything and get live verified, cited answers with Qknow.',
};

const Home = () => {
  return <ChatWindow />;
};

export default Home;
