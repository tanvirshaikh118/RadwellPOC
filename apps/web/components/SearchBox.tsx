/** Plain GET form: works before (and without) JavaScript. */
export function SearchBox({ defaultValue, large = false }: { defaultValue?: string; large?: boolean }) {
  return (
    <form action="/search" method="get" role="search" className="flex w-full">
      <label htmlFor={large ? 'q-hero' : 'q'} className="sr-only">Search by part number, keyword or manufacturer</label>
      <input
        id={large ? 'q-hero' : 'q'}
        name="q"
        type="search"
        defaultValue={defaultValue}
        placeholder="Search part number, e.g. KD-A010-4"
        autoComplete="off"
        maxLength={100}
        className={`w-full rounded-l-lg border border-slate-300 bg-white px-4 text-slate-900 placeholder:text-slate-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100 ${large ? 'py-3.5 text-lg' : 'py-2'}`}
      />
      <button
        type="submit"
        className={`rounded-r-lg bg-accent-400 px-5 font-semibold text-brand-900 hover:bg-accent-500 ${large ? 'text-lg' : ''}`}
      >
        Search
      </button>
    </form>
  );
}
