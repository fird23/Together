/**
 * Слои для украшений темы. Сами картинки и анимации рисует CSS (src/app/globals.css) в зависимости от data-theme и data-decor.
 * theme-decor-top: верхняя панель (виден по умолчанию), theme-decor-back и theme-decor: весь экран (режим «на всём экране»).
 * Слои не принимают нажатия; у обычных тем они остаются невидимыми.
 */
export function ThemeDecor() {
  return (
    <>
      <div className="theme-decor-top" aria-hidden="true">
        <i className="tt-a" /><i className="tt-b" /><i className="tt-c" />
      </div>
      <div className="theme-decor-back" aria-hidden="true">
        <i className="tb-1" /><i className="tb-2" /><i className="tb-3" />
      </div>
      <div className="theme-decor" aria-hidden="true">
        <i className="tf-fall-a" /><i className="tf-fall-b" /><i className="tf-float-a" /><i className="tf-float-b" /><i className="tf-bottom" />
      </div>
    </>
  );
}
