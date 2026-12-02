'use client';

import { useEffect, useRef } from 'react';
import MessageInput from './MessageInput';
import MessageBox from './MessageBox';
import { useChat } from '@/lib/hooks/useChat';

export default function Chat() {
  const { sections } = useChat();
  const latest = useRef<HTMLDivElement>(null);
  const first = sections[0]?.message.query;
  const lastId = sections.at(-1)?.message.messageId;

  useEffect(() => {
    if (first) document.title = first.slice(0, 60) + ' · Qknows';
  }, [first]);
  useEffect(() => {
    latest.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
  }, [lastId]);

  return (
    <div className="q-thread">
      <div className="q-conversation">
        {sections.map((section, index) => {
          const last = index === sections.length - 1;
          return (
            <div
              key={section.message.messageId}
              ref={last ? latest : undefined}
            >
              <MessageBox section={section} isLast={last} />
            </div>
          );
        })}
      </div>
      <div className="q-compose-dock">
        <MessageInput />
      </div>
    </div>
  );
}
