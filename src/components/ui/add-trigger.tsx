import { Plus } from "lucide-react";

/**
 * Свёрнутая форма добавления. На телефоне это крупная кнопка, на компьютере тонкая строка, похожая на поле ввода.
 * Форма раскрывается по нажатию и сразу не занимает место на странице.
 */
export function AddTrigger({ label, hint, onClick }: { label: string; hint: string; onClick: () => void }) {
  return (
    <>
      <button type="button" className="add-fab" onClick={onClick}>
        <span className="add-fab-icon" aria-hidden><Plus className="size-4" /></span>
        {label}
      </button>
      <button type="button" className="add-bar" onClick={onClick} aria-label={label}>
        <Plus className="size-[18px]" aria-hidden />
        <span>{hint}</span>
      </button>
    </>
  );
}
