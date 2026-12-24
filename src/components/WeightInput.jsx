// Políčko váhy série. Série drží kila, políčko ukazuje jednotku uživatele.
// Rozepsaný text („137.") drží samo, jinak by ho převod tam a zpátky přepsal.
import { useState } from 'react'
import { fmtWeight, kgToText, textToKg } from '../lib/units'

export default function WeightInput({ value, prev, onChange, ...rest }) {
  const [text, setText] = useState(() => kgToText(value))
  // Váha se změnila zvenku (návrh, minulý výkon) → přepiš i text.
  if (textToKg(text) !== String(value ?? '')) {
    const next = kgToText(value)
    if (next !== text) setText(next)
  }
  return (
    <input
      className="set-input"
      // Text, ne number: česká klávesnice na iPhonu dává „82,5" a type=number
      // takovou hodnotu vrátí prázdnou — série by se uložila s 0 kg.
      type="text"
      inputMode="decimal"
      placeholder={prev != null ? fmtWeight(prev) : '0'}
      value={text}
      onChange={(e) => {
        const t = e.target.value.replace(',', '.').replace(/[^\d.-]/g, '')
        setText(t)
        onChange(textToKg(t))
      }}
      {...rest}
    />
  )
}
