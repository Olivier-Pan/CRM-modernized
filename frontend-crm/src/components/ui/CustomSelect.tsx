import { useEffect, useRef, useState } from 'react';
import { IconCheck, IconChevronDown } from './Icons';
import styles from './CustomSelect.module.css';

export interface CustomSelectOption {
  value: string;
  label: string;
  sublabel?: string;
}

interface CustomSelectProps {
  value: string;
  options: CustomSelectOption[];
  placeholder?: string;
  disabled?: boolean;
  size?: 'sm' | 'md';
  variant?: 'default' | 'accent' | 'ghost';
  fullWidth?: boolean;
  ariaLabel?: string;
  onChange: (value: string) => void;
}

export default function CustomSelect({
  value,
  options,
  placeholder = 'Sélectionner…',
  disabled = false,
  size = 'md',
  variant = 'default',
  fullWidth = false,
  ariaLabel,
  onChange,
}: CustomSelectProps) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    minWidth: number;
    openUp: boolean;
  }>({
    top: 0,
    left: 0,
    minWidth: 180,
    openUp: false,
  });

  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    function handleOutside(e: MouseEvent) {
      const target = e.target as Node;
      if (!triggerRef.current?.contains(target) && !menuRef.current?.contains(target)) {
        setOpen(false);
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    function handleClose() {
      setOpen(false);
    }

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    window.addEventListener('scroll', handleClose, true);
    window.addEventListener('resize', handleClose);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
      window.removeEventListener('scroll', handleClose, true);
      window.removeEventListener('resize', handleClose);
    };
  }, [open]);

  function toggleMenu() {
    if (disabled) return;
    if (!open && triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      const openUp = window.innerHeight - rect.bottom < 240;
      const minWidth = Math.max(rect.width, 190);
      setCoords({
        top: openUp ? rect.top - 4 : rect.bottom + 4,
        left: Math.min(rect.left, Math.max(12, window.innerWidth - minWidth - 12)),
        minWidth,
        openUp,
      });
    }
    setOpen((v) => !v);
  }

  const selected = options.find((opt) => opt.value === value);

  const triggerClasses = [
    styles.trigger,
    size === 'sm' ? styles.sizeSm : styles.sizeMd,
    fullWidth ? styles.fullWidth : '',
    variant === 'accent' ? styles.variantAccent : '',
    variant === 'ghost' ? styles.variantGhost : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={toggleMenu}
        className={triggerClasses}
      >
        <span className={`${styles.triggerLabel} ${!selected ? styles.placeholder : ''}`}>
          {selected ? selected.label : placeholder}
        </span>
        <span className={`${styles.chevron} ${open ? styles.chevronOpen : ''}`}>
          <IconChevronDown size={12} />
        </span>
      </button>

      {open && (
        <div
          ref={menuRef}
          role="listbox"
          className={`${styles.menu} ${coords.openUp ? styles.menuUp : ''}`}
          style={{
            top: coords.top,
            left: coords.left,
            minWidth: coords.minWidth,
          }}
        >
          {options.map((opt) => {
            const active = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  setOpen(false);
                  onChange(opt.value);
                }}
                className={`${styles.option} ${active ? styles.optionActive : ''}`}
              >
                <span className={styles.optionText}>
                  <span className={styles.optionLabel}>{opt.label}</span>
                  {opt.sublabel && <span className={styles.optionSub}>{opt.sublabel}</span>}
                </span>
                {active && <IconCheck size={12} color="var(--accent-text)" />}
              </button>
            );
          })}
        </div>
      )}
    </>
  );
}
