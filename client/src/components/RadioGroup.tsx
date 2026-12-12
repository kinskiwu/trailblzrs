import { useId } from 'react';
import styles from './RadioGroup.module.css';

interface RadioOption<Value extends string> {
  value: Value;
  label: string;
}

interface RadioGroupProps<Value extends string> {
  label: string;
  options: readonly RadioOption<Value>[];
  value: Value;
  onChange: (value: Value) => void;
  className?: string;
}

const RadioGroup = <Value extends string>({
  label,
  options,
  value,
  onChange,
  className,
}: RadioGroupProps<Value>) => {
  const nameId = useId();

  return (
    <div
      role='radiogroup'
      aria-label={label}
      className={`${styles.group} ${className ?? ''}`}
    >
      {options.map((option) => (
        <label
          key={option.value}
          htmlFor={`${nameId}-${option.value}`}
          className={styles.option}
        >
          <input
            type='radio'
            id={`${nameId}-${option.value}`}
            name={nameId}
            value={option.value}
            className={styles.input}
            checked={option.value === value}
            onChange={() => onChange(option.value)}
          />
          {option.label}
        </label>
      ))}
    </div>
  );
};

export default RadioGroup;
