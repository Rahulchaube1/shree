import type { AnswerFact } from '@/lib/answerEvidence';
import SourceReceipt from './SourceReceipt';
import styles from './SourceReceipt.module.css';

export default function AnswerEvidence({ facts }: { facts: AnswerFact[] }) {
  if (!facts.length) return null;
  return (
    <ul aria-label="Checked details" className={styles.facts}>
      {facts.map(({ statement, receipt }) => (
        <li key={statement + receipt.sources[0]?.url}>
          <p>{statement}</p>
          <SourceReceipt evidence={receipt} />
        </li>
      ))}
    </ul>
  );
}
