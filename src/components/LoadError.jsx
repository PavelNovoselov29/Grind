// Data se nenačetla. Jiný stav než „nic tu není": dřív výpadek sítě ukázal
// „No workouts yet" a člověk si myslel, že o historii přišel.
export default function LoadError({ what = 'your workouts', onRetry }) {
  return (
    <section role="alert">
      <h2 className="sec-title">Couldn't load {what}</h2>
      <p className="mt-1 text-base text-ink2">
        Nothing is lost. Check your connection and try again.
      </p>
      <button type="button" onClick={onRetry} className="btn-secondary mt-4 w-full">
        Try again
      </button>
    </section>
  )
}
