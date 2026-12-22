import { Component } from 'react'

// Záchranná síť pro celou appku. Bez ní jediná chyba při vykreslování
// (třeba nečekaný tvar dat ze serveru) znamenala prázdnou bílou obrazovku,
// ze které se nedalo dostat jinak než appku zabít. Teď člověk vidí, co se
// stalo, a jedním ťuknutím je zpět — rozdělaný trénink je v telefonu
// uložený průběžně, takže se po načtení obnoví.
export default class ErrorBoundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error) {
    // Jen do konzole: žádná analytika, žádná data uživatele ven.
    console.error('Grind: render failed —', error?.message)
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-12">
        <h1 className="text-5xl uppercase text-ink">Something broke</h1>
        <p className="mt-3 text-base text-ink2">
          This screen could not be shown. Your saved workouts are not affected, and a workout in progress is kept on
          this phone.
        </p>
        <button
          className="btn-primary mt-6 w-full"
          onClick={() => {
            // Na úvod a načíst znovu: chyba často sedí v jedné obrazovce.
            window.location.hash = '#/'
            window.location.reload()
          }}
        >
          Reload the app
        </button>
      </div>
    )
  }
}
