// Klient pro připojení k Supabase (náš backend: databáze + přihlašování).
// Klíče se NEpíšou natvrdo do kódu — čtou se z .env souboru,
// aby se nedostaly na GitHub. Viz .env.example.
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseAnonKey) {
  // Srozumitelná chyba, kdyby chyběl .env (častý začátečnický problém).
  // Appka i tak naběhne (s náhradními hodnotami), ale přihlášení nepojede,
  // dokud nedoplníš .env podle .env.example.
  console.error(
    'Chybí Supabase klíče! Vytvoř soubor .env podle .env.example.'
  )
}

// Náhradní hodnoty zabrání pádu appky při startu, když ještě není .env.
export const supabase = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseAnonKey || 'placeholder-key'
)

