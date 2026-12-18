import { IconCheck, IconPlus } from './icons';
import styles from './AddButton.module.css';

interface AddButtonProps {
  name: string;
  selected: boolean;
  onClick: () => void;
  size?: 'lg' | 'sm' | 'pill';
  tone?: 'light' | 'solid' | 'glass';
  disabled?: boolean;
}

const AddButton = ({
  name,
  selected,
  onClick,
  size = 'lg',
  tone = 'light',
  disabled = false,
}: AddButtonProps) => (
  <button
    type='button'
    className={[styles.add, styles[size], styles[tone], selected && styles.on]
      .filter(Boolean)
      .join(' ')}
    aria-label={selected ? `Remove ${name} from trip` : `Add ${name} to trip`}
    aria-pressed={selected}
    disabled={disabled}
    onClick={onClick}
  >
    {selected ? <IconCheck /> : <IconPlus />}
    {size === 'pill' && <span>{selected ? 'In trip' : 'Add to trip'}</span>}
  </button>
);

export default AddButton;
