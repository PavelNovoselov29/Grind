// Přepínač kg / lb (nastavení a uvítání).
export default function UnitToggle({ unit, onChange }) {
  return (
    <div className="grid grid-cols-2 gap-1 rounded-xl border border-line p-1" role="radiogroup" aria-label="Units">
      {[
        ['kg', 'Kilograms (kg)'],
        ['lb', 'Pounds (lb)'],
      ].map(([id, label]) => (
        <button
          key={id}
          type="button"
          role="radio"
          aria-checked={unit === id}
          onClick={() => onChange(id)}
          className={`min-h-[2.75rem] rounded-lg text-sm font-semibold transition ${unit === id ? 'bg-white/10 text-white' : 'text-gray-400'}`}
        >
          {label}
        </button>
      ))}
    </div>
  )
}
