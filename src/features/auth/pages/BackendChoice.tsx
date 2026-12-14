import { useId, useState } from "react";
import { Button, Radio } from "antd";
import { getPreferredBackendPrefix, preselectedChoice, type RoutedBackend } from "@/shared/lib/backendTarget";
import styles from "./SsoLoginPage.module.css";

interface BackendChoiceProps {
  choices: RoutedBackend[];
  onChoose: (backend: RoutedBackend) => void;
  onCancel: () => void;
}

/**
 * Lab picker for a user who belongs to several departments (router mode). The lab chosen last is preselected;
 * the choice only decides where the user signs in, and that lab still checks the user's access itself.
 */
export default function BackendChoice({ choices, onChoose, onCancel }: BackendChoiceProps) {
  const titleId = useId();
  const [selected, setSelected] = useState<string | null>(
    () => preselectedChoice(choices, getPreferredBackendPrefix())?.prefix ?? null,
  );
  const chosen = choices.find((c) => c.prefix === selected) ?? null;

  return (
    <section className={styles.choice} aria-labelledby={titleId}>
      <h1 id={titleId} className={styles.choiceTitle}>
        Choose a lab
      </h1>
      <p className={styles.subtitle}>
        Your account belongs to more than one lab. Choose the lab to sign in to. You can switch later from
        your account menu.
      </p>
      <Radio.Group
        className={styles.choiceList}
        value={selected}
        onChange={(event) => setSelected(event.target.value as string)}
        aria-labelledby={titleId}
      >
        {choices.map((choice) => (
          <Radio key={choice.prefix} value={choice.prefix} className={styles.choiceOption}>
            <span className={styles.choiceName}>{choice.name || choice.backendId}</span>
            {choice.name && choice.backendId && choice.backendId !== choice.name ? (
              <span className={styles.choiceId}>{choice.backendId}</span>
            ) : null}
          </Radio>
        ))}
      </Radio.Group>
      <div className={styles.choiceActions}>
        <Button type="primary" size="large" block disabled={!chosen} onClick={() => chosen && onChoose(chosen)}>
          Continue
        </Button>
        <Button type="text" block onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </section>
  );
}
