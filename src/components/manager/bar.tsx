/** A magnitude bar. Always sits beside its printed value, so it is hidden from readers. */
export function Bar({ share }: { share: number }) {
  return (
    <span aria-hidden="true" className="block h-2.5 w-full">
      <span
        className="block h-full min-w-px rounded-r-sm bg-action"
        style={{ width: `${share * 100}%` }}
      />
    </span>
  );
}
