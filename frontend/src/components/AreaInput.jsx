import { useEffect, useState } from 'react';
import { VIJAYAWADA_AREAS } from '../utils/constants';

const CUSTOM_OPTION_VALUE = '__CUSTOM__';

const isPresetArea = (name) =>
  VIJAYAWADA_AREAS.some((a) => a.name.toLowerCase() === String(name || '').trim().toLowerCase());

const AreaInput = ({
  value,
  onChange,
  required = false,
  placeholder = 'Enter your own area / locality',
  className = '',
}) => {
  const [customMode, setCustomMode] = useState(() => Boolean(value) && !isPresetArea(value));

  useEffect(() => {
    if (value && !isPresetArea(value)) {
      setCustomMode(true);
    }
  }, [value]);

  const handleSelectChange = (selected) => {
    if (selected === CUSTOM_OPTION_VALUE) {
      setCustomMode(true);
      onChange('', null);
      return;
    }
    setCustomMode(false);
    const preset = VIJAYAWADA_AREAS.find((a) => a.name === selected) || null;
    onChange(selected, preset);
  };

  if (customMode) {
    return (
      <div className={`flex items-center gap-1.5 ${className}`}>
        <input
          type="text"
          required={required}
          value={value}
          onChange={(e) => {
            const val = e.target.value;
            const preset = VIJAYAWADA_AREAS.find(
              (a) => a.name.toLowerCase() === val.trim().toLowerCase()
            );
            onChange(val, preset || null);
          }}
          placeholder={placeholder}
          className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
        />
        <button
          type="button"
          onClick={() => {
            setCustomMode(false);
            if (!isPresetArea(value)) {
              const fallback = VIJAYAWADA_AREAS[0];
              onChange(fallback.name, fallback);
            }
          }}
          title="Switch to preset localities list"
          className="px-2.5 py-2.5 rounded-xl border border-gray-300 bg-gray-50 hover:bg-gray-100 text-xs font-semibold text-gray-700 shrink-0"
        >
          List
        </button>
      </div>
    );
  }

  return (
    <select
      required={required}
      value={isPresetArea(value) ? value : VIJAYAWADA_AREAS[0].name}
      onChange={(e) => handleSelectChange(e.target.value)}
      className={`w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm bg-white focus:ring-2 focus:ring-emerald-500 outline-none ${className}`}
    >
      {VIJAYAWADA_AREAS.map((a) => (
        <option key={a.name} value={a.name}>
          {a.name}
        </option>
      ))}
      <option value={CUSTOM_OPTION_VALUE}>+ Add Custom Area / Locality...</option>
    </select>
  );
};

export default AreaInput;
