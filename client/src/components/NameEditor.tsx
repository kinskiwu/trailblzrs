import { useState, type FormEvent } from 'react';
import { useUpdateName } from '../queries/auth';
import styles from './AccountSheet.module.css';

const NAME_FAILED = "Couldn't save the name. Try again.";
// Match MAX_USER_NAME_LENGTH in server/src/auth.ts.
const NAME_MAX_LENGTH = 60;

const NameEditor = ({ name }: { name: string }) => {
  const updateName = useUpdateName();
  const [draft, setDraft] = useState<string | null>(null);

  if (draft === null)
    return (
      <div className={styles.nameRow}>
        <p className={styles.name}>{name}</p>
        <button
          type='button'
          className={styles.link}
          onClick={() => {
            updateName.reset();
            setDraft(name);
          }}
        >
          Edit
        </button>
      </div>
    );

  const save = (event: FormEvent) => {
    event.preventDefault();
    updateName.mutate(draft.trim(), { onSuccess: () => setDraft(null) });
  };

  return (
    <form
      className={styles.form}
      onSubmit={save}
    >
      <label className={styles.field}>
        Name
        <input
          type='text'
          name='name'
          autoComplete='name'
          required
          maxLength={NAME_MAX_LENGTH}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
        />
      </label>
      {updateName.isError && (
        <p
          role='alert'
          className={styles.error}
        >
          {NAME_FAILED}
        </p>
      )}
      <div className={styles.buttons}>
        <button
          type='button'
          className={styles.secondary}
          onClick={() => setDraft(null)}
        >
          Cancel
        </button>
        <button
          type='submit'
          className={styles.primary}
          disabled={updateName.isPending || !draft.trim()}
        >
          Save
        </button>
      </div>
    </form>
  );
};

export default NameEditor;
