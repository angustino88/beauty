import React from 'react';
import { FileText } from 'lucide-react';
import { replyBlocks, type ReplyBlock } from '../replyBlocks';
import styles from '../ChatWidget.module.css';

function renderBlock(block: ReplyBlock) {
  switch (block.kind) {
    case 'facts':
      return (
        <dl className={styles.replyFacts}>
          {block.items.map(({ label, value }, i) => (
            <React.Fragment key={i}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </React.Fragment>
          ))}
        </dl>
      );
    case 'list':
      return <ul className={styles.replyList}>{block.items.map((item, i) => <li key={i}>{item}</li>)}</ul>;
    case 'source':
      return (
        <p className={styles.replySource}>
          <FileText size={14} aria-hidden="true" />
          <span>{block.text}</span>
        </p>
      );
    default:
      return <p className={styles.replyText}>{block.text}</p>;
  }
}

/** An assistant reply, with its lists, booking details and source set apart from the text. */
export const ChatReply: React.FC<{ text: string }> = ({ text }) => (
  <div className={styles.reply}>
    {replyBlocks(text).map((block, i) => <React.Fragment key={i}>{renderBlock(block)}</React.Fragment>)}
  </div>
);
